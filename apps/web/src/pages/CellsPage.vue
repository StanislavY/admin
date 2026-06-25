<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import type {
  CellListItem,
  CellStatus,
  CellsResponse,
  DoorState,
  LoadingAcceptanceStatus,
  LockersResponse,
  ProductListItem,
  ProductsResponse,
} from "@postamat/api-client";
import { adminApi } from "@/app/admin-api";
import { useSession } from "@/app/session";
import AppShell from "@/components/AppShell.vue";
import CellMatrixCard from "@/components/CellMatrixCard.vue";
import EmptyState from "@/components/EmptyState.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { formatDateTime } from "@/lib/format";
import { cellStatusLabel, doorStateLabel, loadingAcceptanceStatusLabel } from "@/lib/labels";
import { cellStatusTone, doorStateTone, loadingAcceptanceStatusTone } from "@/lib/status";
import cellsPageHelpRaw from "../../../../docs/HELP/pages/CELLS_PAGE.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

const { state } = useSession();
const filters = reactive({
  locker_ref: "",
  status: "",
  door_state: "",
  loading_acceptance_status: "",
  search: "",
});

const cellsState = useAsyncState<CellsResponse>();
const lockersState = useAsyncState<LockersResponse>();
const productsState = useAsyncState<ProductsResponse>();
const assignmentDrafts = reactive<Record<string, string>>({});
const loadingAcceptanceDrafts = reactive<Record<string, LoadingAcceptanceStatus>>({});
const assignmentSavingCellId = ref<string | null>(null);
const loadingAcceptanceSavingCellId = ref<string | null>(null);
const actionError = ref("");
const actionSuccess = ref("");
const isHelpDialogOpen = ref(false);

async function loadLockers(): Promise<void> {
  await lockersState.run(() => adminApi.listLockers());
}

async function loadProducts(): Promise<void> {
  await productsState.run(() => adminApi.listProducts({ is_active: true }));
}

function syncAssignmentDrafts(): void {
  const items = cellsState.data.value?.items ?? [];
  const visibleCellIds = new Set<string>();

  for (const item of items) {
    visibleCellIds.add(item.cell_id);
    assignmentDrafts[item.cell_id] = item.expected_product?.product_id ?? "";
    loadingAcceptanceDrafts[item.cell_id] = item.loading_acceptance_status;
  }

  for (const existingCellId of Object.keys(assignmentDrafts)) {
    if (!visibleCellIds.has(existingCellId)) {
      delete assignmentDrafts[existingCellId];
    }
  }

  for (const existingCellId of Object.keys(loadingAcceptanceDrafts)) {
    if (!visibleCellIds.has(existingCellId)) {
      delete loadingAcceptanceDrafts[existingCellId];
    }
  }
}

async function loadCells(): Promise<void> {
  await cellsState.run(() =>
    adminApi.listCells({
      locker_ref: filters.locker_ref || undefined,
      status: (filters.status || undefined) as CellStatus | undefined,
      door_state: (filters.door_state || undefined) as DoorState | undefined,
      loading_acceptance_status: (filters.loading_acceptance_status || undefined) as LoadingAcceptanceStatus | undefined,
      search: filters.search || undefined,
    }),
  );
  syncAssignmentDrafts();
}

function hasAssignmentChanges(cell: CellListItem): boolean {
  const currentProductId = cell.expected_product?.product_id ?? "";
  const draftProductId = assignmentDrafts[cell.cell_id] ?? "";
  return currentProductId !== draftProductId;
}

function hasLoadingAcceptanceChanges(cell: CellListItem): boolean {
  const draftStatus = loadingAcceptanceDrafts[cell.cell_id] ?? "no";
  return draftStatus !== cell.loading_acceptance_status;
}

async function saveCellAssignment(cell: CellListItem): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  actionError.value = "";
  actionSuccess.value = "";
  assignmentSavingCellId.value = cell.cell_id;

  try {
    const draftProductId = (assignmentDrafts[cell.cell_id] ?? "").trim();
    await adminApi.updateCellExpectedProduct(cell.cell_id, {
      product_id: draftProductId.length > 0 ? draftProductId : null,
    });
    await loadCells();

    if (draftProductId.length > 0) {
      const productName =
        activeProducts.value.find((item) => item.product_id === draftProductId)?.name ??
        draftProductId;
      actionSuccess.value = `Ячейка #${cell.cell_number}: назначен товар «${productName}».`;
    } else {
      actionSuccess.value = `Ячейка #${cell.cell_number}: назначение товара очищено.`;
    }
  } catch (error) {
    actionError.value =
      error instanceof Error ? error.message : "Не удалось сохранить назначение товара для ячейки.";
  } finally {
    assignmentSavingCellId.value = null;
  }
}

async function saveCellLoadingAcceptance(cell: CellListItem): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  actionError.value = "";
  actionSuccess.value = "";
  loadingAcceptanceSavingCellId.value = cell.cell_id;

  try {
    const nextStatus = loadingAcceptanceDrafts[cell.cell_id] ?? "no";
    await adminApi.updateCellLoadingAcceptance(cell.cell_id, {
      loading_acceptance_status: nextStatus,
    });
    await loadCells();
    actionSuccess.value = `Ячейка #${cell.cell_number}: статус «Загрузка принята» обновлен (${loadingAcceptanceStatusLabel(nextStatus)}).`;
  } catch (error) {
    actionError.value =
      error instanceof Error ? error.message : "Не удалось сохранить статус приемки загрузки для ячейки.";
  } finally {
    loadingAcceptanceSavingCellId.value = null;
  }
}

function resetFilters(): void {
  const hadFilters = Boolean(
    filters.locker_ref || filters.status || filters.door_state || filters.loading_acceptance_status || filters.search,
  );
  filters.locker_ref = "";
  filters.status = "";
  filters.door_state = "";
  filters.loading_acceptance_status = "";
  filters.search = "";

  if (!hadFilters) {
    void loadCells();
  }
}

onMounted(async () => {
  await loadLockers();
  await loadProducts();
  await loadCells();
});

useGlobalRefresh(async () => {
  await loadLockers();
  await loadProducts();
  await loadCells();
});

watch(
  () => [filters.locker_ref, filters.status, filters.door_state, filters.loading_acceptance_status, filters.search],
  () => {
    void loadCells();
  },
);

const selectedLockerRef = computed(() => {
  if (filters.locker_ref) {
    return filters.locker_ref;
  }

  return lockersState.data.value?.items[0]?.locker_ref ?? "";
});

const matrixCells = computed(() => {
  const selected = selectedLockerRef.value;

  if (!selected) {
    return [];
  }

  return (cellsState.data.value?.items ?? [])
    .filter((item) => item.locker_ref === selected)
    .sort((a, b) => a.cell_number - b.cell_number);
});

const activeProducts = computed(() =>
  [...(productsState.data.value?.items ?? [])].sort((left, right) => left.name.localeCompare(right.name, "ru")),
);

const productLabelById = computed(() => {
  const labels = new Map<string, string>();

  for (const product of activeProducts.value) {
    labels.set(product.product_id, `${product.name} · ${product.sku}`);
  }

  return labels;
});

const helpSections = computed(() => parseHelpSections(cellsPageHelpRaw));

function ignoreCellCardSelect(): void {
  // In AD-03 matrix click no longer opens legacy entity pages.
}

function openPageHelpDialog(): void {
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
}

function sanitizeHelpInline(value: string): string {
  return value.replace(/`/g, "").replace(/\*\*/g, "").trim();
}

function truncateText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, Math.max(1, maxLength - 1))}…`;
}

function formatProductOptionLabel(product: ProductListItem): string {
  const name = truncateText(product.name, 34);
  const sku = truncateText(product.sku, 20);
  return `${name} · ${sku}`;
}

function getAssignmentFieldTitle(cell: CellListItem): string {
  const selectedProductId = (assignmentDrafts[cell.cell_id] ?? "").trim();

  if (selectedProductId.length === 0) {
    return "Не назначен";
  }

  return productLabelById.value.get(selectedProductId) ?? selectedProductId;
}

function getLoadingAcceptanceFieldTitle(cell: CellListItem): string {
  const selectedStatus = loadingAcceptanceDrafts[cell.cell_id] ?? cell.loading_acceptance_status;
  return loadingAcceptanceStatusLabel(selectedStatus);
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
      title="AD-03 · Ячейки и матрица"
      subtitle="Фильтрация по атомарным колонкам, контроль состояния дверцы и расхождений"
    >
      <template #actions>
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
          @click="resetFilters"
        >
          Сбросить фильтры
        </button>
      </template>
    </PageHeader>

    <ErrorBanner v-if="cellsState.error.value" :message="cellsState.error.value" />
    <ErrorBanner v-if="actionError" :message="actionError" />

    <section
      v-if="actionSuccess"
      class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
      role="status"
      aria-live="polite"
    >
      {{ actionSuccess }}
    </section>

    <section class="glass-panel mb-4 p-4">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Поиск</span>
          <input
            v-model="filters.search"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="Постамат, ячейка, товар"
          />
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
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус ячейки</span>
          <select
            v-model="filters.status"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="ready">{{ cellStatusLabel("ready") }}</option>
            <option value="reserved">{{ cellStatusLabel("reserved") }}</option>
            <option value="mismatch">{{ cellStatusLabel("mismatch") }}</option>
            <option value="blocked">{{ cellStatusLabel("blocked") }}</option>
            <option value="dispensed">{{ cellStatusLabel("dispensed") }}</option>
            <option value="empty">{{ cellStatusLabel("empty") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Состояние дверцы</span>
          <select
            v-model="filters.door_state"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="open">{{ doorStateLabel("open") }}</option>
            <option value="closed">{{ doorStateLabel("closed") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Загрузка принята</span>
          <select
            v-model="filters.loading_acceptance_status"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="no">{{ loadingAcceptanceStatusLabel("no") }}</option>
            <option value="yes">{{ loadingAcceptanceStatusLabel("yes") }}</option>
            <option value="on_check">{{ loadingAcceptanceStatusLabel("on_check") }}</option>
          </select>
        </label>
      </div>
    </section>

    <LoadingBlock v-if="cellsState.loading.value && !cellsState.data.value" />

    <template v-else>
      <section class="glass-panel overflow-hidden">
        <div class="border-b border-slate-200 px-4 py-3">
          <h2 class="text-sm font-semibold text-slate-800">Таблица ячеек · {{ cellsState.data.value?.total ?? 0 }}</h2>
        </div>

        <div class="hidden overflow-x-auto lg:block">
          <table class="min-w-[78rem] border-collapse text-sm xl:min-w-full">
            <thead class="bg-slate-100/80 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th class="w-36 px-4 py-3">Постамат</th>
                <th class="w-24 px-4 py-3">Ячейка</th>
                <th class="w-36 px-4 py-3">Статус</th>
                <th class="w-32 px-4 py-3">Дверца</th>
                <th class="w-56 px-4 py-3">Загрузка принята</th>
                <th class="w-48 px-4 py-3">Ожидалось</th>
                <th class="w-56 px-4 py-3">Назначение</th>
                <th class="w-48 px-4 py-3">Факт</th>
                <th class="w-40 px-4 py-3">Обновлено</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="cell in cellsState.data.value?.items ?? []"
                :key="cell.cell_id"
                class="border-b border-slate-100 transition hover:bg-slate-50"
              >
                <td class="px-4 py-3">
                  <span class="font-semibold text-teal-700">
                    {{ cell.locker_ref }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <span class="font-semibold text-slate-800">
                    #{{ cell.cell_number }}
                  </span>
                </td>
                <td class="px-4 py-3"><StatusBadge :label="cellStatusLabel(cell.status)" :tone="cellStatusTone(cell.status)" /></td>
                <td class="px-4 py-3"><StatusBadge :label="doorStateLabel(cell.door_state)" :tone="doorStateTone(cell.door_state)" /></td>
                <td class="px-4 py-3">
                  <div class="space-y-1.5">
                    <StatusBadge
                      :label="loadingAcceptanceStatusLabel(cell.loading_acceptance_status)"
                      :tone="loadingAcceptanceStatusTone(cell.loading_acceptance_status)"
                    />
                    <div
                      v-if="state.role === 'admin'"
                      class="flex min-w-0 max-w-[14rem] gap-1.5 xl:max-w-none xl:items-center"
                    >
                      <select
                        v-model="loadingAcceptanceDrafts[cell.cell_id]"
                        class="min-w-0 w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none ring-teal-200 transition focus:ring-2"
                        :disabled="loadingAcceptanceSavingCellId === cell.cell_id"
                        :title="getLoadingAcceptanceFieldTitle(cell)"
                      >
                        <option value="no">{{ loadingAcceptanceStatusLabel("no") }}</option>
                        <option value="yes">{{ loadingAcceptanceStatusLabel("yes") }}</option>
                        <option value="on_check">{{ loadingAcceptanceStatusLabel("on_check") }}</option>
                      </select>
                      <button
                        type="button"
                        class="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                        :disabled="loadingAcceptanceSavingCellId === cell.cell_id || !hasLoadingAcceptanceChanges(cell)"
                        @click="saveCellLoadingAcceptance(cell)"
                      >
                        {{ loadingAcceptanceSavingCellId === cell.cell_id ? "..." : "Сохранить" }}
                      </button>
                    </div>
                  </div>
                </td>
                <td class="px-4 py-3 text-slate-600">
                  <span class="block max-w-[11rem] truncate" :title="cell.expected_product?.name ?? '—'">
                    {{ cell.expected_product?.name ?? "—" }}
                  </span>
                </td>
                <td class="px-4 py-3 text-slate-600">
                  <div v-if="state.role === 'admin'" class="flex min-w-0 max-w-[16rem] flex-col gap-1.5 xl:max-w-none xl:flex-row xl:items-center">
                    <select
                      v-model="assignmentDrafts[cell.cell_id]"
                      class="min-w-0 w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none ring-teal-200 transition focus:ring-2"
                      :disabled="assignmentSavingCellId === cell.cell_id || productsState.loading.value"
                      :title="getAssignmentFieldTitle(cell)"
                    >
                      <option value="">Не назначен</option>
                      <option
                        v-for="product in activeProducts"
                        :key="`${cell.cell_id}-${product.product_id}`"
                        :value="product.product_id"
                      >
                        {{ formatProductOptionLabel(product) }}
                      </option>
                    </select>
                    <button
                      type="button"
                      class="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                      :disabled="assignmentSavingCellId === cell.cell_id || !hasAssignmentChanges(cell)"
                      @click="saveCellAssignment(cell)"
                    >
                      {{ assignmentSavingCellId === cell.cell_id ? "..." : "Сохранить" }}
                    </button>
                  </div>
                  <span v-else class="text-xs text-slate-500">Только роль admin</span>
                </td>
                <td class="px-4 py-3 text-slate-600">
                  <span class="block max-w-[11rem] truncate" :title="cell.actual_product?.name ?? '—'">
                    {{ cell.actual_product?.name ?? "—" }}
                  </span>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{{ formatDateTime(cell.updated_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="space-y-3 p-3 lg:hidden">
          <article
            v-for="cell in cellsState.data.value?.items ?? []"
            :key="cell.cell_id"
            class="rounded-xl border border-slate-200 bg-white p-3"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-sm font-semibold text-slate-900">{{ cell.locker_ref }} · #{{ cell.cell_number }}</p>
              <StatusBadge :label="cellStatusLabel(cell.status)" :tone="cellStatusTone(cell.status)" />
            </div>
            <p class="mt-1 text-xs text-slate-600">дверца: {{ doorStateLabel(cell.door_state) }} · {{ formatDateTime(cell.updated_at) }}</p>
            <p class="text-xs text-slate-500">
              загрузка принята:
              {{ loadingAcceptanceStatusLabel(cell.loading_acceptance_status) }}
            </p>
            <p class="mt-1 text-xs text-slate-500">ожидалось: {{ cell.expected_product?.name ?? "—" }}</p>
            <p class="text-xs text-slate-500">факт: {{ cell.actual_product?.name ?? "—" }}</p>
            <div v-if="state.role === 'admin'" class="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
              <label class="block">
                <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Назначение</span>
                <select
                  v-model="assignmentDrafts[cell.cell_id]"
                  class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none ring-teal-200 transition focus:ring-2"
                  :disabled="assignmentSavingCellId === cell.cell_id || productsState.loading.value"
                >
                  <option value="">Не назначен</option>
                  <option
                    v-for="product in activeProducts"
                    :key="`mobile-${cell.cell_id}-${product.product_id}`"
                    :value="product.product_id"
                  >
                    {{ formatProductOptionLabel(product) }}
                  </option>
                </select>
              </label>
              <button
                type="button"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="assignmentSavingCellId === cell.cell_id || !hasAssignmentChanges(cell)"
                @click="saveCellAssignment(cell)"
              >
                {{ assignmentSavingCellId === cell.cell_id ? "Сохранение..." : "Сохранить назначение" }}
              </button>

              <label class="block">
                <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Загрузка принята</span>
                <select
                  v-model="loadingAcceptanceDrafts[cell.cell_id]"
                  class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none ring-teal-200 transition focus:ring-2"
                  :disabled="loadingAcceptanceSavingCellId === cell.cell_id"
                >
                  <option value="no">{{ loadingAcceptanceStatusLabel("no") }}</option>
                  <option value="yes">{{ loadingAcceptanceStatusLabel("yes") }}</option>
                  <option value="on_check">{{ loadingAcceptanceStatusLabel("on_check") }}</option>
                </select>
              </label>
              <button
                type="button"
                class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="loadingAcceptanceSavingCellId === cell.cell_id || !hasLoadingAcceptanceChanges(cell)"
                @click="saveCellLoadingAcceptance(cell)"
              >
                {{ loadingAcceptanceSavingCellId === cell.cell_id ? "Сохранение..." : "Сохранить статус загрузки" }}
              </button>
            </div>
          </article>
        </div>
      </section>

      <section class="glass-panel mt-4 p-4">
        <h2 class="text-sm font-semibold text-slate-800">Матрица ячеек · {{ selectedLockerRef || "—" }}</h2>
        <p class="mt-1 text-xs text-slate-500">Цвет показывает состояние ячейки, рамка — состояние дверцы.</p>

        <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <CellMatrixCard
            v-for="cell in matrixCells"
            :key="cell.cell_id"
            :cell="cell"
            interaction-mode="emit"
            @select="ignoreCellCardSelect"
          />
        </div>

        <EmptyState
          v-if="matrixCells.length === 0"
          title="Нет данных для матрицы"
          description="Выберите постамат или ослабьте фильтры."
        />
      </section>
    </template>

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
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">Справка по странице Ячейки и матрица</h3>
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
            :key="`help-section-${index}`"
            class="rounded-xl border border-slate-200 bg-white p-4"
          >
            <h4 class="text-sm font-bold text-slate-900">{{ section.title }}</h4>

            <p
              v-for="(paragraph, paragraphIndex) in section.paragraphs"
              :key="`help-paragraph-${index}-${paragraphIndex}`"
              class="mt-2 text-sm leading-relaxed text-slate-700"
            >
              {{ paragraph }}
            </p>

            <ol v-if="section.steps.length > 0" class="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              <li v-for="(step, stepIndex) in section.steps" :key="`help-step-${index}-${stepIndex}`">
                {{ step }}
              </li>
            </ol>

            <ul v-if="section.bullets.length > 0" class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li v-for="(bullet, bulletIndex) in section.bullets" :key="`help-bullet-${index}-${bulletIndex}`">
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
