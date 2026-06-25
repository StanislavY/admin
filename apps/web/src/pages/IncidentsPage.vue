<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import type {
  IncidentSeverity,
  IncidentStatus,
  IncidentsResponse,
  LockersResponse,
  SyncQueuesResponse,
} from "@postamat/api-client";
import { useRoute } from "vue-router";
import { adminApi } from "@/app/admin-api";
import { useSession } from "@/app/session";
import AppShell from "@/components/AppShell.vue";
import EmptyState from "@/components/EmptyState.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { formatDateTime, formatSlaDelta } from "@/lib/format";
import { incidentSeverityTone, incidentStatusTone } from "@/lib/status";
import { incidentSeverityLabel, incidentStatusLabel, syncRiskLabel } from "@/lib/labels";
import incidentsPageHelpRaw from "../../../../docs/HELP/pages/INCIDENTS_PAGE.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

const { state } = useSession();
const route = useRoute();

const emptyFilters = {
  severity: "",
  status: "",
  locker_ref: "",
  source_service: "",
  source_component: "",
  request_id: "",
  operation_id: "",
  search: "",
};

type FilterKey = keyof typeof emptyFilters;

type IncidentFilterPreset = {
  key: string;
  label: string;
  values: Partial<Record<FilterKey, string>>;
};

const incidentFilterPresets: IncidentFilterPreset[] = [
  { key: "service-monitoring", label: "Мониторинг сервисов", values: { source_service: "core-service-health" } },
  { key: "edge-ui", label: "Сбои edge-ui", values: { source_service: "edge-ui" } },
  { key: "edge-agent", label: "Сбои edge-agent", values: { source_service: "edge-agent" } },
  { key: "admin-web", label: "Ошибки admin-web", values: { source_service: "admin-web" } },
  { key: "storefront-web", label: "Ошибки storefront-web", values: { source_service: "storefront-web" } },
  { key: "critical", label: "Критичные", values: { severity: "critical" } },
  { key: "new", label: "Новые", values: { status: "new" } },
];

const filters = reactive({ ...emptyFilters });
const filterKeys = Object.keys(emptyFilters) as FilterKey[];

const incidentsState = useAsyncState<IncidentsResponse>();
const syncState = useAsyncState<SyncQueuesResponse>();
const lockersState = useAsyncState<LockersResponse>();
const actionError = ref("");
const actionPendingId = ref<string | null>(null);
const isHelpDialogOpen = ref(false);

async function loadLockers(): Promise<void> {
  await lockersState.run(() => adminApi.listLockers());
}

async function loadIncidents(): Promise<void> {
  await incidentsState.run(() =>
    adminApi.listIncidents({
      severity: (filters.severity || undefined) as IncidentSeverity | undefined,
      status: (filters.status || undefined) as IncidentStatus | undefined,
      locker_ref: filters.locker_ref || undefined,
      source_service: filters.source_service || undefined,
      source_component: filters.source_component || undefined,
      request_id: filters.request_id || undefined,
      operation_id: filters.operation_id || undefined,
      search: filters.search || undefined,
    }),
  );
}

async function loadSyncQueues(): Promise<void> {
  await syncState.run(() => adminApi.listSyncQueues());
}

onMounted(async () => {
  syncFiltersFromRoute();
  await loadLockers();
  await Promise.all([loadIncidents(), loadSyncQueues()]);
});

useGlobalRefresh(async () => {
  await loadLockers();
  await Promise.all([loadIncidents(), loadSyncQueues()]);
});

watch(
  () => route.query,
  () => {
    syncFiltersFromRoute();
  },
);

watch(
  () => [
    filters.severity,
    filters.status,
    filters.locker_ref,
    filters.source_service,
    filters.source_component,
    filters.request_id,
    filters.operation_id,
    filters.search,
  ],
  () => {
    void loadIncidents();
  },
);

function openPageHelpDialog(): void {
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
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

function applyPreset(preset: IncidentFilterPreset): void {
  Object.assign(filters, filterSnapshot(preset.values));
}

function resetFilters(): void {
  Object.assign(filters, filterSnapshot());
}

function isPresetActive(preset: IncidentFilterPreset): boolean {
  const snapshot = filterSnapshot(preset.values);
  return (Object.keys(emptyFilters) as FilterKey[]).every((key) => filters[key] === snapshot[key]);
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

async function acknowledgeIncident(incidentId: string): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  const note = window.prompt("Комментарий к подтверждению инцидента", "Проверено, взято в работу");

  if (!note || note.trim().length === 0) {
    return;
  }

  actionPendingId.value = incidentId;
  actionError.value = "";

  try {
    await adminApi.ackIncident(incidentId, note.trim());
    await loadIncidents();
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : "Не удалось подтвердить инцидент";
  } finally {
    actionPendingId.value = null;
  }
}

const hasIncidents = computed(() => (incidentsState.data.value?.items.length ?? 0) > 0);
const helpSections = computed(() => parseHelpSections(incidentsPageHelpRaw));
</script>

<template>
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader
      title="AD-05 · Инциденты и очереди синхронизации"
      subtitle="SLA, причины отказов и операционные действия поддержки"
    />

    <ErrorBanner v-if="incidentsState.error.value" :message="incidentsState.error.value" />
    <ErrorBanner v-if="actionError" :message="actionError" />

    <section class="glass-panel mb-4 p-4">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-8">
        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Поиск</span>
          <input
            v-model="filters.search"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="Заголовок, причина, сообщение, следующее действие"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Критичность</span>
          <select
            v-model="filters.severity"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="critical">{{ incidentSeverityLabel("critical") }}</option>
            <option value="high">{{ incidentSeverityLabel("high") }}</option>
            <option value="medium">{{ incidentSeverityLabel("medium") }}</option>
            <option value="low">{{ incidentSeverityLabel("low") }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус</span>
          <select
            v-model="filters.status"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="new">{{ incidentStatusLabel("new") }}</option>
            <option value="acknowledged">{{ incidentStatusLabel("acknowledged") }}</option>
            <option value="in_progress">{{ incidentStatusLabel("in_progress") }}</option>
            <option value="resolved">{{ incidentStatusLabel("resolved") }}</option>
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
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Источник сервиса</span>
          <input
            v-model="filters.source_service"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="edge-ui, edge-agent, core-*"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Компонент</span>
          <input
            v-model="filters.source_component"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="heartbeat-pusher, connectivity-probe"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Request ID</span>
          <input
            v-model="filters.request_id"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="req-*"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Operation ID</span>
          <input
            v-model="filters.operation_id"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="op-*"
          />
        </label>
      </div>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="preset in incidentFilterPresets"
          :key="preset.key"
          type="button"
          class="rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
          :class="
            isPresetActive(preset)
              ? 'border-teal-300 bg-teal-50 text-teal-700'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          "
          @click="applyPreset(preset)"
        >
          {{ preset.label }}
        </button>

        <button
          type="button"
          class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          @click="resetFilters"
        >
          Сбросить фильтры
        </button>
      </div>

      <p class="mt-2 text-xs text-slate-500">
        Быстрые фильтры применяют типовые сценарии разбора инцидентов и не отключают автообновление.
      </p>
    </section>

    <LoadingBlock v-if="(incidentsState.loading.value && !incidentsState.data.value) || (syncState.loading.value && !syncState.data.value)" />

    <template v-else>
      <section class="glass-panel mb-4 p-4">
        <h2 class="text-sm font-semibold text-slate-800">Очереди синхронизации</h2>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article
            v-for="queue in syncState.data.value?.items ?? []"
            :key="queue.locker_id"
            class="rounded-xl border p-3"
            :class="{
              'border-emerald-200 bg-emerald-50': queue.risk_level === 'ok',
              'border-amber-200 bg-amber-50': queue.risk_level === 'warning',
              'border-rose-200 bg-rose-50': queue.risk_level === 'critical',
            }"
          >
            <p class="text-sm font-semibold">{{ queue.locker_ref }}</p>
            <p class="mt-1 text-xs">в очереди: {{ queue.pending_events }}</p>
            <p class="text-xs">уровень риска: {{ syncRiskLabel(queue.risk_level) }}</p>
            <p class="text-xs">{{ queue.oldest_pending_at ? formatDateTime(queue.oldest_pending_at) : "без очереди" }}</p>
          </article>
        </div>
      </section>

      <section class="glass-panel p-4">
        <h2 class="text-sm font-semibold text-slate-800">Инциденты · {{ incidentsState.data.value?.total ?? 0 }}</h2>

        <div class="mt-3 space-y-3">
          <article
            v-for="incident in incidentsState.data.value?.items ?? []"
            :key="incident.incident_id"
            class="rounded-xl border border-slate-200 bg-white p-4"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <StatusBadge :label="incidentSeverityLabel(incident.severity)" :tone="incidentSeverityTone(incident.severity)" />
                <StatusBadge :label="incidentStatusLabel(incident.status)" :tone="incidentStatusTone(incident.status)" />
                <span class="text-xs font-semibold text-slate-500">{{ incident.locker_ref }}</span>
              </div>

              <div class="flex flex-wrap items-center gap-3">
                <RouterLink
                  :to="{
                    name: 'purchases',
                    query: {
                      locker_ref: incident.locker_ref || undefined,
                      request_id: incident.request_id || undefined,
                      operation_id: incident.operation_id || undefined,
                    },
                  }"
                  class="text-xs font-semibold text-teal-700 hover:text-teal-900"
                >
                  AD-04A по постамату
                </RouterLink>
                <RouterLink
                  :to="{
                    name: 'purchases',
                    query: {
                      locker_ref: incident.locker_ref || undefined,
                      purchase_status: 'failed',
                      request_id: incident.request_id || undefined,
                      operation_id: incident.operation_id || undefined,
                    },
                  }"
                  class="text-xs font-semibold text-rose-700 hover:text-rose-900"
                >
                  Ошибки оплаты
                </RouterLink>
                <RouterLink
                  :to="{ name: 'entity', params: { entityType: 'incident', entityId: incident.incident_id } }"
                  class="text-xs font-semibold text-slate-700 hover:text-slate-900"
                >
                  Открыть карточку
                </RouterLink>
              </div>
            </div>

            <h3 class="mt-2 text-base font-bold text-slate-900">{{ incident.title }}</h3>
            <p class="mt-1 text-xs text-slate-600">
              {{ incident.reason_code }} · {{ incident.source_service || "unknown" }} · {{ formatSlaDelta(incident.sla_due_at) }}
            </p>
            <p v-if="incident.request_id || incident.operation_id" class="mt-1 text-xs text-slate-500">
              request_id: {{ incident.request_id || "—" }} · operation_id: {{ incident.operation_id || "—" }}
            </p>
            <p v-if="incident.message" class="mt-1 text-xs text-slate-600">{{ incident.message }}</p>
            <p class="mt-1 text-sm text-slate-600">{{ incident.next_action }}</p>
            <p class="mt-2 text-xs text-slate-500">Открыт: {{ formatDateTime(incident.opened_at) }}</p>

            <button
              v-if="state.role === 'admin'"
              type="button"
              class="mt-3 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 disabled:opacity-40"
              :disabled="actionPendingId === incident.incident_id || incident.status === 'resolved'"
              @click="acknowledgeIncident(incident.incident_id)"
            >
              {{ actionPendingId === incident.incident_id ? "Сохраняю..." : "Подтвердить + комментарий" }}
            </button>
          </article>

          <EmptyState
            v-if="!hasIncidents"
            title="Инциденты не найдены"
            description="По текущим фильтрам активных инцидентов нет."
          />
        </div>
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
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Справка по странице Инциденты и очереди синхронизации
          </h3>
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
