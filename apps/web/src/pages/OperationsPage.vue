<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import type { LockersResponse, OperationStatus, OperationType, OperationsResponse } from "@postamat/api-client";
import { adminApi } from "@/app/admin-api";
import AppShell from "@/components/AppShell.vue";
import EmptyState from "@/components/EmptyState.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { formatDateTime } from "@/lib/format";
import { operationStatusTone, operationTypeTone, type BadgeTone } from "@/lib/status";
import { operationStatusLabel, operationTypeLabel } from "@/lib/labels";
import operationsPageHelpRaw from "../../../../docs/HELP/pages/OPERATIONS_PAGE.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

const filters = reactive({
  operation_type: "",
  operation_status: "",
  event_type: "",
  locker_ref: "",
  request_id: "",
  operation_id: "",
});

const operationEventOptions = [
  { value: "", label: "Все события" },
  { value: "loading_mode_enabled", label: "Вход в режим пополнения" },
  { value: "loading_mode_disabled", label: "Выход из режима пополнения" },
  { value: "loading_confirmed", label: "Товар размещен" },
  { value: "loading_cell_opened", label: "Ячейка открыта для пополнения" },
  { value: "scanner_rejected_summary", label: "Повторные ошибки сканера" },
  { value: "courier_session_started", label: "Сессия курьера начата" },
  { value: "courier_session_ended", label: "Сессия курьера завершена" },
  { value: "pending_events_sync_failed", label: "Ошибка синхронизации edge" },
];

const operationsState = useAsyncState<OperationsResponse>();
const lockersState = useAsyncState<LockersResponse>();
const isHelpDialogOpen = ref(false);

async function loadLockers(): Promise<void> {
  await lockersState.run(() => adminApi.listLockers());
}

async function loadOperations(): Promise<void> {
  await operationsState.run(() =>
    adminApi.listOperations({
      operation_type: (filters.operation_type || undefined) as OperationType | undefined,
      operation_status: (filters.operation_status || undefined) as OperationStatus | undefined,
      event_type: filters.event_type || undefined,
      locker_ref: filters.locker_ref || undefined,
      request_id: filters.request_id || undefined,
      operation_id: filters.operation_id || undefined,
    }),
  );
}

onMounted(async () => {
  await loadLockers();
  await loadOperations();
});

useGlobalRefresh(async () => {
  await loadLockers();
  await loadOperations();
});

watch(
  () => [filters.operation_type, filters.operation_status, filters.event_type, filters.locker_ref, filters.request_id, filters.operation_id],
  () => {
    void loadOperations();
  },
);

const hasItems = computed(() => (operationsState.data.value?.items.length ?? 0) > 0);
const helpSections = computed(() => parseHelpSections(operationsPageHelpRaw));

function openPageHelpDialog(): void {
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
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

function clearFilters(): void {
  const hadFilters = Boolean(
    filters.operation_type || filters.operation_status || filters.event_type || filters.locker_ref || filters.request_id || filters.operation_id,
  );

  filters.operation_type = "";
  filters.operation_status = "";
  filters.event_type = "";
  filters.locker_ref = "";
  filters.request_id = "";
  filters.operation_id = "";

  if (!hadFilters) {
    void loadOperations();
  }
}

function eventTypeLabel(value?: string): string {
  if (!value) {
    return "—";
  }

  const option = operationEventOptions.find((item) => item.value === value);
  if (option) {
    return option.label;
  }

  return value.replaceAll("_", " ");
}

function eventTypeTone(value?: string): BadgeTone {
  if (!value) {
    return "neutral";
  }
  if (value === "scanner_rejected_summary") {
    return "critical";
  }
  if (value.includes("failed") || value.includes("mismatch") || value.includes("blocked") || value.includes("rollback")) {
    return "critical";
  }
  if (value.includes("enabled") || value.includes("opened")) {
    return "warning";
  }
  if (value.includes("confirmed")) {
    return "ok";
  }
  return "info";
}

function eventTypeTextClass(value?: string): string {
  switch (eventTypeTone(value)) {
    case "ok":
      return "text-emerald-700";
    case "warning":
      return "text-amber-700";
    case "critical":
      return "text-rose-700";
    case "info":
      return "text-cyan-700";
    default:
      return "text-slate-600";
  }
}
</script>

<template>
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader
      title="AD-04 · Лента операций"
      subtitle="Единый поток выдачи/загрузки/синхронизации с трассировкой по request_id и operation_id"
    >
      <template #actions>
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
          @click="clearFilters"
        >
          Сбросить
        </button>
      </template>
    </PageHeader>

    <ErrorBanner v-if="operationsState.error.value" :message="operationsState.error.value" />

    <section class="glass-panel mb-4 p-4">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Тип</span>
          <select
            v-model="filters.operation_type"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="dispense">{{ operationTypeLabel("dispense") }}</option>
            <option value="loading">{{ operationTypeLabel("loading") }}</option>
            <option value="sync">{{ operationTypeLabel("sync") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус</span>
          <select
            v-model="filters.operation_status"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="in_progress">{{ operationStatusLabel("in_progress") }}</option>
            <option value="confirmed">{{ operationStatusLabel("confirmed") }}</option>
            <option value="failed">{{ operationStatusLabel("failed") }}</option>
            <option value="rejected">{{ operationStatusLabel("rejected") }}</option>
            <option value="offline_pending_sync">{{ operationStatusLabel("offline_pending_sync") }}</option>
            <option value="syncing">{{ operationStatusLabel("syncing") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Событие</span>
          <select
            v-model="filters.event_type"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option
              v-for="option in operationEventOptions"
              :key="option.value || 'all-events'"
              :value="option.value"
            >
              {{ option.label }}
            </option>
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
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">request_id</span>
          <input
            v-model="filters.request_id"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="req-..."
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">operation_id</span>
          <input
            v-model="filters.operation_id"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="op-..."
          />
        </label>
      </div>
    </section>

    <LoadingBlock v-if="operationsState.loading.value && !operationsState.data.value" />

    <section v-else class="glass-panel overflow-hidden">
      <div class="border-b border-slate-200 px-4 py-3">
        <p class="text-sm font-semibold text-slate-800">Найдено операций: {{ operationsState.data.value?.total ?? 0 }}</p>
      </div>

      <div class="hidden overflow-x-auto md:block">
        <table class="min-w-full border-collapse text-sm">
          <thead class="bg-slate-100/80 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="px-4 py-3">Тип</th>
              <th class="px-4 py-3">Статус</th>
              <th class="px-4 py-3">Событие</th>
              <th class="px-4 py-3">Постамат</th>
              <th class="px-4 py-3">Ячейка</th>
              <th class="px-4 py-3">Детали</th>
              <th class="px-4 py-3 mono">request_id</th>
              <th class="px-4 py-3 mono">purchase_id</th>
              <th class="px-4 py-3">Старт</th>
              <th class="px-4 py-3">Завершение</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="operation in operationsState.data.value?.items ?? []"
              :key="operation.operation_id"
              class="border-b border-slate-100 transition hover:bg-slate-50"
            >
              <td class="px-4 py-3"><StatusBadge :label="operationTypeLabel(operation.operation_type)" :tone="operationTypeTone(operation.operation_type)" /></td>
              <td class="px-4 py-3"><StatusBadge :label="operationStatusLabel(operation.operation_status)" :tone="operationStatusTone(operation.operation_status)" /></td>
              <td class="px-4 py-3">
                <span
                  class="block max-w-40 text-sm font-semibold leading-5 text-balance"
                  :class="eventTypeTextClass(operation.event_type)"
                >
                  {{ eventTypeLabel(operation.event_type) }}
                </span>
              </td>
              <td class="px-4 py-3 text-slate-700">{{ operation.locker_ref }}</td>
              <td class="px-4 py-3 text-slate-700">{{ operation.cell_number ?? "—" }}</td>
              <td class="px-4 py-3 text-xs text-slate-600">{{ operation.details ?? "—" }}</td>
              <td class="px-4 py-3">
                <RouterLink
                  :to="{ name: 'entity', params: { entityType: 'operation', entityId: operation.operation_id } }"
                  class="mono text-xs font-semibold text-teal-700 hover:text-teal-900"
                >
                  {{ operation.request_id }}
                </RouterLink>
              </td>
              <td class="px-4 py-3 text-xs">
                <RouterLink
                  v-if="operation.purchase_id"
                  :to="{ name: 'purchases', query: { purchase_id: operation.purchase_id } }"
                  class="mono font-semibold text-indigo-700 hover:text-indigo-900"
                >
                  {{ operation.purchase_id }}
                </RouterLink>
                <span v-else class="text-slate-400">—</span>
              </td>
              <td class="px-4 py-3 text-xs text-slate-500">{{ formatDateTime(operation.started_at) }}</td>
              <td class="px-4 py-3 text-xs text-slate-500">{{ operation.completed_at ? formatDateTime(operation.completed_at) : "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="space-y-3 p-3 md:hidden">
        <article
          v-for="operation in operationsState.data.value?.items ?? []"
          :key="operation.operation_id"
          class="rounded-xl border border-slate-200 bg-white p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <StatusBadge :label="operationTypeLabel(operation.operation_type)" :tone="operationTypeTone(operation.operation_type)" />
            <StatusBadge :label="operationStatusLabel(operation.operation_status)" :tone="operationStatusTone(operation.operation_status)" />
          </div>
          <div class="mt-2">
            <span
              class="block text-sm font-semibold leading-5 text-balance"
              :class="eventTypeTextClass(operation.event_type)"
            >
              {{ eventTypeLabel(operation.event_type) }}
            </span>
          </div>
          <p class="mt-2 text-sm font-semibold text-slate-900">{{ operation.locker_ref }} · {{ operation.cell_number ?? "—" }}</p>
          <p class="mt-1 text-xs text-slate-600">{{ operation.details ?? "Без дополнительных деталей" }}</p>
          <p class="mt-1 text-xs text-slate-600 mono">{{ operation.request_id }}</p>
          <RouterLink
            v-if="operation.purchase_id"
            class="mt-1 inline-flex rounded-lg bg-indigo-100 px-2 py-1 text-xs font-semibold text-indigo-700"
            :to="{ name: 'purchases', query: { purchase_id: operation.purchase_id } }"
          >
            Покупка: {{ operation.purchase_id }}
          </RouterLink>
          <p class="mt-1 text-xs text-slate-500">Старт: {{ formatDateTime(operation.started_at) }}</p>
          <p class="text-xs text-slate-500">Завершение: {{ operation.completed_at ? formatDateTime(operation.completed_at) : "—" }}</p>
          <RouterLink
            class="mt-2 inline-flex rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700"
            :to="{ name: 'entity', params: { entityType: 'operation', entityId: operation.operation_id } }"
          >
            Детали операции
          </RouterLink>
        </article>
      </div>

      <div v-if="!hasItems" class="p-4">
        <EmptyState
          title="Операции не найдены"
          description="Измените фильтры и повторите поиск."
        />
      </div>
    </section>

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
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">Справка по странице Лента операций</h3>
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
