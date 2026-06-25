<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import type { EntityCardResponse, LockersResponse, PickupState, PurchaseStatus, PurchasesResponse } from "@postamat/api-client";
import { useRoute, useRouter } from "vue-router";
import { adminApi } from "@/app/admin-api";
import AppShell from "@/components/AppShell.vue";
import EntityTimeline from "@/components/EntityTimeline.vue";
import EmptyState from "@/components/EmptyState.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import ValidationIssuesDialog from "@/components/ValidationIssuesDialog.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { useValidationDialog, type ValidationDialogIssue } from "@/composables/useValidationDialog";
import { formatDateTime } from "@/lib/format";
import { entityFieldLabel, localizedScalarLabel } from "@/lib/labels";
import { purchaseStatusTone } from "@/lib/status";
import purchasesPageHelpRaw from "../../../../docs/HELP/pages/PURCHASES_PAGE.md?raw";
import purchaseCardDialogHelpRaw from "../../../../docs/HELP/dialogs/PURCHASE_CARD_DIALOG.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

type DialogValidationField = "purchase_comment";

type DialogValidationIssue = ValidationDialogIssue<DialogValidationField>;

const route = useRoute();
const router = useRouter();
const purchaseDialogQueryKey = "purchase_id";

const emptyFilters = {
  purchase_status: "",
  locker_ref: "",
  pickup_state: "",
  request_id: "",
  operation_id: "",
  search: "",
};

type FilterKey = keyof typeof emptyFilters;

type PurchaseFilterPreset = {
  key: string;
  label: string;
  values: Partial<Record<FilterKey, string>>;
};

const purchaseFilterPresets: PurchaseFilterPreset[] = [
  { key: "paid", label: "Оплаченные", values: { purchase_status: "paid" } },
  { key: "pending", label: "Ожидают оплаты", values: { purchase_status: "pending" } },
  { key: "pickup-issued", label: "К выдаче", values: { pickup_state: "issued" } },
  { key: "problems", label: "Проблемные", values: { purchase_status: "failed" } },
];

const filters = reactive({ ...emptyFilters });
const filterKeys = Object.keys(emptyFilters) as FilterKey[];

const purchasesState = useAsyncState<PurchasesResponse>();
const lockersState = useAsyncState<LockersResponse>();
const purchaseCardState = useAsyncState<EntityCardResponse>();
const selectedPurchaseId = ref("");
const isPurchaseCardDialogOpen = ref(false);
const purchaseTimelineMode = ref<"preview" | "all">("preview");
const purchaseTimelineLoadingAll = ref(false);
const purchaseCommentText = ref("");
const savingPurchaseComment = ref(false);
const purchaseActionError = ref("");
const isHelpDialogOpen = ref(false);
const helpDialogScope = ref<"page" | "purchase_dialog">("page");
const dialogValidation = useValidationDialog<DialogValidationField>();
const isDialogValidationOpen = dialogValidation.isOpen;
const dialogValidationTitle = dialogValidation.title;
const dialogValidationIntro = dialogValidation.intro;
const dialogValidationMessages = dialogValidation.messages;
const purchaseCommentInputRef = ref<HTMLTextAreaElement | null>(null);

async function loadLockers(): Promise<void> {
  await lockersState.run(() => adminApi.listLockers());
}

async function loadPurchases(): Promise<void> {
  await purchasesState.run(() =>
    adminApi.listPurchases({
      purchase_status: (filters.purchase_status || undefined) as PurchaseStatus | undefined,
      locker_ref: filters.locker_ref || undefined,
      pickup_state: (filters.pickup_state || undefined) as PickupState | undefined,
      request_id: filters.request_id || undefined,
      operation_id: filters.operation_id || undefined,
      search: filters.search || undefined,
    }),
  );
}

onMounted(async () => {
  syncFiltersFromRoute();
  await loadLockers();
  await loadPurchases();
  await syncPurchaseDialogFromRoute();
});

useGlobalRefresh(async () => {
  await loadLockers();
  await loadPurchases();
  if (isPurchaseCardDialogOpen.value && selectedPurchaseId.value.length > 0) {
    await loadPurchaseCard(selectedPurchaseId.value);
  }
});

watch(
  () => route.query,
  () => {
    syncFiltersFromRoute();
    void syncPurchaseDialogFromRoute();
  },
);

watch(
  () => [filters.purchase_status, filters.locker_ref, filters.pickup_state, filters.request_id, filters.operation_id, filters.search],
  () => {
    void loadPurchases();
  },
);

const hasItems = computed(() => (purchasesState.data.value?.items.length ?? 0) > 0);
const selectedPurchase = computed(() =>
  (purchasesState.data.value?.items ?? []).find((purchase) => purchase.purchase_id === selectedPurchaseId.value) ?? null,
);
const purchaseCard = computed(() => purchaseCardState.data.value?.card ?? null);
const purchaseCardFieldEntries = computed(() => {
  if (!purchaseCard.value) {
    return [];
  }

  return Object.entries(purchaseCard.value.fields).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  }));
});
const purchasePublicStatusUrl = computed(() => {
  const rawValue = purchaseCard.value?.fields.public_status_url;
  return typeof rawValue === "string" && rawValue !== "—" ? rawValue : "";
});
const purchaseRecoveryRequestUrl = computed(() => {
  if (!purchasePublicStatusUrl.value) {
    return "";
  }
  try {
    const parsed = new URL(purchasePublicStatusUrl.value);
    parsed.pathname = "/recovery/request";
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "";
  }
});
const purchaseTimeline = computed(() => purchaseCard.value?.timeline ?? []);
const helpDialogTitle = computed(() =>
  helpDialogScope.value === "page" ? "Справка по странице Покупки" : "Справка по диалогу Карточка покупки",
);
const helpRaw = computed(() => (helpDialogScope.value === "page" ? purchasesPageHelpRaw : purchaseCardDialogHelpRaw));
const helpSections = computed(() => parseHelpSections(helpRaw.value));

function resetPurchaseTimelineState(): void {
  purchaseTimelineMode.value = "preview";
  purchaseTimelineLoadingAll.value = false;
}

async function loadPurchaseCard(purchaseId: string, timelineMode: "preview" | "all" = purchaseTimelineMode.value): Promise<void> {
  purchaseTimelineMode.value = timelineMode;
  await purchaseCardState.run(() => adminApi.getEntityCard("purchase", purchaseId, { timeline_mode: timelineMode }));
}

async function showAllPurchaseTimeline(): Promise<void> {
  if (selectedPurchaseId.value.length === 0 || purchaseTimelineMode.value === "all" || purchaseTimelineLoadingAll.value) {
    return;
  }

  purchaseTimelineLoadingAll.value = true;
  try {
    await loadPurchaseCard(selectedPurchaseId.value, "all");
  } finally {
    purchaseTimelineLoadingAll.value = false;
  }
}

function openPageHelpDialog(): void {
  helpDialogScope.value = "page";
  isHelpDialogOpen.value = true;
}

function openPurchaseDialogHelpDialog(): void {
  helpDialogScope.value = "purchase_dialog";
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
}

async function openPurchaseCardDialog(purchaseId: string): Promise<void> {
  const activePurchaseId = queryToFilterValue(route.query[purchaseDialogQueryKey]);

  if (activePurchaseId === purchaseId) {
    if (!isPurchaseCardDialogOpen.value) {
      await syncPurchaseDialogFromRoute();
    }
    return;
  }

  await router.replace({
    query: {
      ...route.query,
      [purchaseDialogQueryKey]: purchaseId,
    },
  });
}

function closePurchaseCardDialog(): void {
  const activePurchaseId = queryToFilterValue(route.query[purchaseDialogQueryKey]);
  if (activePurchaseId.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[purchaseDialogQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }

  clearPurchaseDialogState();
}

function clearPurchaseDialogState(): void {
  isPurchaseCardDialogOpen.value = false;
  selectedPurchaseId.value = "";
  resetPurchaseTimelineState();
  resetDialogValidationState();
  purchaseCommentText.value = "";
  purchaseActionError.value = "";
  purchaseCardState.data.value = null;
  purchaseCardState.error.value = null;
}

function resetDialogValidationState(): void {
  dialogValidation.reset();
}

function openDialogValidation(
  issues: DialogValidationIssue[],
  options?: {
    title?: string;
    intro?: string;
  },
): void {
  dialogValidation.open(issues, options);
}

async function closeDialogValidation(): Promise<void> {
  const targetByField: Record<DialogValidationField, HTMLTextAreaElement | null> = {
    purchase_comment: purchaseCommentInputRef.value,
  };
  await dialogValidation.close((field) => targetByField[field]);
}

async function syncPurchaseDialogFromRoute(): Promise<void> {
  const routePurchaseId = queryToFilterValue(route.query[purchaseDialogQueryKey]);

  if (routePurchaseId.length === 0) {
    clearPurchaseDialogState();
    return;
  }

  if (isPurchaseCardDialogOpen.value && selectedPurchaseId.value === routePurchaseId) {
    return;
  }

  selectedPurchaseId.value = routePurchaseId;
  resetPurchaseTimelineState();
  purchaseActionError.value = "";
  purchaseCommentText.value = "";
  isPurchaseCardDialogOpen.value = true;
  await loadPurchaseCard(routePurchaseId);
}

function filterSnapshot(values: Partial<Record<FilterKey, string>> = {}): Record<FilterKey, string> {
  return { ...emptyFilters, ...values };
}

function queryToFilterValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : "";
  }
  return "";
}

function syncFiltersFromRoute(): void {
  const routeFilters = filterKeys.reduce(
    (acc, key) => {
      acc[key] = queryToFilterValue(route.query[key]);
      return acc;
    },
    {} as Record<FilterKey, string>,
  );
  Object.assign(filters, filterSnapshot(routeFilters));
}

function applyPreset(preset: PurchaseFilterPreset): void {
  Object.assign(filters, filterSnapshot(preset.values));
}

function resetFilters(): void {
  Object.assign(filters, filterSnapshot());
}

function isPresetActive(preset: PurchaseFilterPreset): boolean {
  const snapshot = filterSnapshot(preset.values);
  return (Object.keys(emptyFilters) as FilterKey[]).every((key) => filters[key] === snapshot[key]);
}

function pickupStateTone(value: string | undefined): "neutral" | "ok" | "warning" | "critical" | "info" {
  if (value === "used") {
    return "ok";
  }
  if (value === "issued") {
    return "warning";
  }
  if (value === "expired" || value === "revoked") {
    return "critical";
  }
  return "neutral";
}

function formatAmountMinor(amountMinor: number, currencyCode: string): string {
  const amount = amountMinor / 100;
  try {
    return new Intl.NumberFormat("ru-RU", { style: "currency", currency: currencyCode }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currencyCode}`;
  }
}

function openExternalUrl(url: string): void {
  if (!url) {
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

async function submitPurchaseComment(): Promise<void> {
  if (selectedPurchaseId.value.length === 0) {
    return;
  }

  const commentText = purchaseCommentText.value.trim();
  if (commentText.length === 0) {
    openDialogValidation(
      [{ field: "purchase_comment", message: "Поле «Комментарий оператора» обязательно для сохранения комментария." }],
      {
        title: "Не удалось сохранить комментарий по покупке",
        intro: "Заполните обязательное поле перед сохранением комментария:",
      },
    );
    return;
  }

  savingPurchaseComment.value = true;
  purchaseActionError.value = "";

  try {
    await adminApi.addComment({
      entity_type: "purchase",
      entity_id: selectedPurchaseId.value,
      comment_text: commentText,
    });
    purchaseCommentText.value = "";
    await loadPurchaseCard(selectedPurchaseId.value);
  } catch (error) {
    purchaseActionError.value = error instanceof Error ? error.message : "Не удалось сохранить комментарий";
  } finally {
    savingPurchaseComment.value = false;
  }
}

function sanitizeHelpInline(value: string): string {
  return value.replace(/`/g, "").replace(/\*\*/g, "").trim();
}

function parseHelpSections(raw: string): HelpSection[] {
  const lines = raw.split("\n").map((line) => line.trim());
  const sections: HelpSection[] = [];
  let current: HelpSection | null = null;

  for (const line of lines) {
    if (line.length === 0) {
      continue;
    }

    if (
      line.startsWith("Дата:") ||
      line.startsWith("Статус:") ||
      line.startsWith("Фаза:") ||
      line.startsWith("Связанные документы:") ||
      line.startsWith("## Сноски") ||
      line.startsWith("Разделы ") ||
      line.startsWith("[^")
    ) {
      continue;
    }

    if (line.startsWith("# ")) {
      continue;
    }

    if (line.startsWith("## ")) {
      if (current) {
        sections.push(current);
      }
      current = {
        title: sanitizeHelpInline(line.replace(/^##\s+/, "")),
        paragraphs: [],
        bullets: [],
        steps: [],
      };
      continue;
    }

    if (!current) {
      current = {
        title: "Общее",
        paragraphs: [],
        bullets: [],
        steps: [],
      };
    }

    if (/^\d+\.\s+/.test(line)) {
      current.steps.push(sanitizeHelpInline(line.replace(/^\d+\.\s+/, "")));
      continue;
    }

    if (line.startsWith("- ")) {
      current.bullets.push(sanitizeHelpInline(line.replace(/^- /, "")));
      continue;
    }

    current.paragraphs.push(sanitizeHelpInline(line));
  }

  if (current) {
    sections.push(current);
  }

  return sections;
}
</script>

<template>
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader
      title="AD-04A · Покупки"
      subtitle="Список покупок с фильтрами по оплате и правам выдачи"
    />

    <ErrorBanner v-if="purchasesState.error.value" :message="purchasesState.error.value" />

    <section class="glass-panel mb-4 p-4">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус покупки</span>
          <select
            v-model="filters.purchase_status"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="pending">{{ localizedScalarLabel("pending") }}</option>
            <option value="paid">{{ localizedScalarLabel("paid") }}</option>
            <option value="failed">{{ localizedScalarLabel("failed") }}</option>
            <option value="cancelled">{{ localizedScalarLabel("cancelled") }}</option>
            <option value="expired">{{ localizedScalarLabel("expired") }}</option>
            <option value="refunded">{{ localizedScalarLabel("refunded") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Постамат</span>
          <select
            v-model="filters.locker_ref"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option
              v-for="locker in lockersState.data.value?.items ?? []"
              :key="locker.locker_id"
              :value="locker.locker_ref"
            >
              {{ locker.locker_ref }}
            </option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус права выдачи</span>
          <select
            v-model="filters.pickup_state"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="issued">{{ localizedScalarLabel("issued") }}</option>
            <option value="used">{{ localizedScalarLabel("used") }}</option>
            <option value="expired">{{ localizedScalarLabel("expired") }}</option>
            <option value="revoked">{{ localizedScalarLabel("revoked") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Request ID</span>
          <input
            v-model="filters.request_id"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="request_id"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Operation ID</span>
          <input
            v-model="filters.operation_id"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="operation_id"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Поиск</span>
          <input
            v-model="filters.search"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="purchase_id / order_ref / email / checkout / req/op"
          />
        </label>
      </div>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="preset in purchaseFilterPresets"
          :key="preset.key"
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-semibold transition"
          :class="isPresetActive(preset) ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-800'"
          @click="applyPreset(preset)"
        >
          {{ preset.label }}
        </button>

        <button
          type="button"
          class="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-800"
          @click="resetFilters"
        >
          Сбросить фильтры
        </button>
      </div>
    </section>

    <LoadingBlock v-if="purchasesState.loading.value && !purchasesState.data.value" />

    <section v-else class="glass-panel overflow-hidden">
      <div class="border-b border-slate-200 px-4 py-3">
        <p class="text-sm font-semibold text-slate-800">Найдено покупок: {{ purchasesState.data.value?.total ?? 0 }}</p>
      </div>

      <div class="hidden overflow-x-auto md:block">
        <table class="w-full table-fixed border-collapse text-sm">
          <thead class="bg-slate-100/80 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="w-[18%] px-4 py-3">Заказ</th>
              <th class="w-[11%] px-4 py-3">Статус</th>
              <th class="w-[15%] px-4 py-3">Постамат / ячейка</th>
              <th class="w-[11%] px-4 py-3">Сумма</th>
              <th class="w-[21%] px-4 py-3">Покупатель</th>
              <th class="w-[15%] px-4 py-3">Право выдачи</th>
              <th class="w-[9%] px-4 py-3">Резерв до</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="purchase in purchasesState.data.value?.items ?? []"
              :key="purchase.purchase_id"
              class="border-b border-slate-100 transition hover:bg-slate-50"
            >
              <td class="px-4 py-3">
                <button
                  type="button"
                  class="block w-full text-left text-xs font-semibold text-teal-700 transition hover:text-teal-900 hover:underline"
                  @click="openPurchaseCardDialog(purchase.purchase_id)"
                >
                  <span class="block truncate" :title="purchase.order_ref">{{ purchase.order_ref }}</span>
                </button>
                <p class="mono mt-1 truncate text-[11px] text-slate-500" :title="purchase.purchase_id">{{ purchase.purchase_id }}</p>
              </td>
              <td class="px-4 py-3 align-top">
                <StatusBadge :label="localizedScalarLabel(purchase.purchase_status)" :tone="purchaseStatusTone(purchase.purchase_status)" />
              </td>
              <td class="px-4 py-3 align-top text-slate-700">
                <p class="truncate">{{ purchase.locker_ref }} · C{{ String(purchase.cell_number).padStart(2, "0") }}</p>
              </td>
              <td class="px-4 py-3 align-top text-slate-700">
                <p class="truncate">{{ formatAmountMinor(purchase.amount_minor, purchase.currency_code) }}</p>
              </td>
              <td class="px-4 py-3 align-top text-slate-700">
                <p class="truncate" :title="purchase.customer_email">{{ purchase.customer_email }}</p>
                <p class="mono truncate text-[11px] text-slate-500" :title="purchase.checkout_session_id">{{ purchase.checkout_session_id }}</p>
              </td>
              <td class="px-4 py-3 align-top">
                <StatusBadge :label="localizedScalarLabel(purchase.pickup_state ?? 'unknown')" :tone="pickupStateTone(purchase.pickup_state)" />
                <p v-if="purchase.pickup_code_last4" class="mono mt-1 truncate text-[11px] text-slate-500">****{{ purchase.pickup_code_last4 }}</p>
                <p
                  v-if="purchase.pickup_expires_at"
                  class="mt-1 truncate text-[11px] text-slate-500"
                  :title="formatDateTime(purchase.pickup_expires_at)"
                >
                  до {{ formatDateTime(purchase.pickup_expires_at) }}
                </p>
              </td>
              <td class="px-4 py-3 align-top text-xs text-slate-500">
                <p class="truncate" :title="formatDateTime(purchase.reserved_until)">
                  {{ formatDateTime(purchase.reserved_until) }}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="space-y-3 p-3 md:hidden">
        <article
          v-for="purchase in purchasesState.data.value?.items ?? []"
          :key="purchase.purchase_id"
          class="rounded-xl border border-slate-200 bg-white p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              class="text-left text-sm font-bold text-teal-700"
              @click="openPurchaseCardDialog(purchase.purchase_id)"
            >
              {{ purchase.order_ref }}
            </button>
            <StatusBadge :label="localizedScalarLabel(purchase.purchase_status)" :tone="purchaseStatusTone(purchase.purchase_status)" />
          </div>
          <p class="mono mt-1 text-[11px] text-slate-500">{{ purchase.purchase_id }}</p>
          <p class="mt-2 text-sm text-slate-700">{{ purchase.locker_ref }} · C{{ String(purchase.cell_number).padStart(2, "0") }}</p>
          <p class="mt-1 text-sm text-slate-700">{{ formatAmountMinor(purchase.amount_minor, purchase.currency_code) }}</p>
          <p class="mt-1 text-xs text-slate-600">{{ purchase.customer_email }}</p>
          <p class="mono mt-1 text-[11px] text-slate-500">{{ purchase.checkout_session_id }}</p>
          <p class="mt-1 text-xs text-slate-500">Резерв до: {{ formatDateTime(purchase.reserved_until) }}</p>
        </article>
      </div>

      <div v-if="!hasItems" class="p-4">
        <EmptyState
          title="Покупки не найдены"
          description="Измените фильтры и повторите поиск."
        />
      </div>
    </section>

    <div
      v-if="isPurchaseCardDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[85] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-card-dialog-title"
      @click.self="closePurchaseCardDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-3xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 id="purchase-card-dialog-title" class="truncate text-base font-extrabold text-slate-900 sm:text-lg">
              Карточка покупки · {{ selectedPurchase?.order_ref ?? selectedPurchaseId }}
            </h3>
            <p class="mono mt-0.5 truncate text-xs text-slate-600 sm:text-sm">{{ selectedPurchaseId }}</p>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              @click="openPurchaseDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Закрыть карточку покупки"
              @click="closePurchaseCardDialog"
            >
              ×
            </button>
          </div>
        </div>

        <ErrorBanner v-if="purchaseCardState.error.value" class="mt-3" :message="purchaseCardState.error.value" />
        <ErrorBanner v-if="purchaseActionError" class="mt-3" :message="purchaseActionError" />

        <LoadingBlock v-if="purchaseCardState.loading.value && !purchaseCard" class="mt-3" />

        <div v-else-if="purchaseCard" class="mt-3 space-y-3">
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Параметры покупки</h4>
            <div
              v-if="purchasePublicStatusUrl || purchaseRecoveryRequestUrl"
              class="mt-2 flex flex-wrap gap-2"
            >
              <button
                v-if="purchasePublicStatusUrl"
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="openExternalUrl(purchasePublicStatusUrl)"
              >
                Открыть buyer-safe статус
              </button>
              <button
                v-if="purchaseRecoveryRequestUrl"
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="openExternalUrl(purchaseRecoveryRequestUrl)"
              >
                Открыть helper восстановления
              </button>
            </div>
            <dl class="mt-2 grid gap-2 sm:grid-cols-2">
              <div
                v-for="entry in purchaseCardFieldEntries"
                :key="entry.key"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <dt class="text-[11px] uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
                <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
              </div>
            </dl>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <EntityTimeline
              title="Журнал событий"
              :events="purchaseTimeline"
              :total="purchaseCard?.timeline_total ?? purchaseTimeline.length"
              :loading-more="purchaseTimelineLoadingAll"
              @show-all="showAllPurchaseTimeline"
            />
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Комментарий оператора <span class="text-rose-600">*</span></h4>
            <p class="mt-1 text-xs text-slate-600">Для сохранения комментария поле обязательно.</p>
            <div class="mt-2 flex flex-col gap-2 sm:flex-row">
              <textarea
                ref="purchaseCommentInputRef"
                v-model="purchaseCommentText"
                rows="3"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
                placeholder="Добавьте комментарий к покупке"
              />
              <button
                type="button"
                class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                :disabled="savingPurchaseComment"
                @click="submitPurchaseComment"
              >
                {{ savingPurchaseComment ? "Сохраняю..." : "Сохранить" }}
              </button>
            </div>
          </section>
        </div>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
            @click="closePurchaseCardDialog"
          >
            Закрыть
          </button>
        </div>
      </section>
    </div>

    <ValidationIssuesDialog
      :open="isDialogValidationOpen"
      :title="dialogValidationTitle"
      :intro="dialogValidationIntro"
      :issues="dialogValidationMessages"
      confirm-text="К полю"
      @close="closeDialogValidation"
    />

    <div
      v-if="isHelpDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[90] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="presentation"
      @click.self="closeHelpDialog"
    >
      <section
        class="mx-auto my-0 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:my-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-dialog-title"
      >
        <header class="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">{{ helpDialogTitle }}</h3>
          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-lg text-slate-700 transition hover:bg-slate-100"
            aria-label="Закрыть"
            @click="closeHelpDialog"
          >
            ×
          </button>
        </header>

        <div class="space-y-5 px-4 py-4 sm:px-5">
          <article
            v-for="(section, index) in helpSections"
            :key="`help-section-${helpDialogScope}-${index}`"
            class="rounded-xl border border-slate-200 bg-white p-4"
          >
            <h4 class="text-sm font-bold text-slate-900">{{ section.title }}</h4>

            <p
              v-for="(paragraph, paragraphIndex) in section.paragraphs"
              :key="`help-paragraph-${helpDialogScope}-${index}-${paragraphIndex}`"
              class="mt-2 text-sm leading-relaxed text-slate-700"
            >
              {{ paragraph }}
            </p>

            <ol v-if="section.steps.length > 0" class="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              <li v-for="(step, stepIndex) in section.steps" :key="`help-step-${helpDialogScope}-${index}-${stepIndex}`">
                {{ step }}
              </li>
            </ol>

            <ul v-if="section.bullets.length > 0" class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li v-for="(bullet, bulletIndex) in section.bullets" :key="`help-bullet-${helpDialogScope}-${index}-${bulletIndex}`">
                {{ bullet }}
              </li>
            </ul>
          </article>
        </div>

        <footer class="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            @click="closeHelpDialog"
          >
            Закрыть
          </button>
        </footer>
      </section>
    </div>
  </AppShell>
</template>
