<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { IncidentListItem, IncidentsResponse } from "@postamat/api-client";
import { useRoute, useRouter } from "vue-router";
import { adminApi } from "@/app/admin-api";
import { appConfig } from "@/app/config";
import { useSession } from "@/app/session";
import StatusBadge from "@/components/StatusBadge.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { triggerGlobalRefresh } from "@/composables/useGlobalRefresh";
import { formatDateTime } from "@/lib/format";
import { incidentSeverityLabel, incidentStatusLabel } from "@/lib/labels";
import { incidentSeverityTone, incidentStatusTone } from "@/lib/status";

type NavIconName =
  | "dashboard"
  | "lockers"
  | "cells"
  | "operations"
  | "purchases"
  | "incidents"
  | "incidents_journal"
  | "products"
  | "couriers";

const INCIDENT_NOTIFICATIONS_STORAGE_KEY = "postamat.admin-web.incident-notifications.v1";
const DISMISSED_INCIDENT_IDS_STORAGE_KEY = "postamat.admin-web.incident-dismissed-ids.v1";
const MAX_CACHED_INCIDENT_NOTIFICATIONS = 150;
const MAX_DISMISSED_INCIDENT_IDS = 1200;

const route = useRoute();
const router = useRouter();
const { state, logout } = useSession();
const incidentsState = useAsyncState<IncidentsResponse>();
const incidentNotifications = ref<IncidentListItem[]>([]);
const dismissedIncidentIds = ref<string[]>([]);
const eventsOpen = ref(false);
const countdownSeconds = ref(appConfig.autoRefreshSeconds);
const globalRefreshing = ref(false);
let autoRefreshTimer: ReturnType<typeof setInterval> | null = null;
const emit = defineEmits<{
  (event: "open-help"): void;
}>();

const navItems = [
  { to: "/dashboard", label: "Сводка", shortLabel: "Сводка", tinyLabel: "Свод.", icon: "dashboard" as const },
  { to: "/lockers", label: "Постаматы", shortLabel: "Точки", tinyLabel: "Точки", icon: "lockers" as const },
  { to: "/cells", label: "Ячейки", shortLabel: "Ячейки", tinyLabel: "Яч.", icon: "cells" as const },
  { to: "/operations", label: "Операции", shortLabel: "Операции", tinyLabel: "Опер.", icon: "operations" as const },
  { to: "/purchases", label: "Покупки", shortLabel: "Покупки", tinyLabel: "Пок.", icon: "purchases" as const },
  { to: "/incidents", label: "Инциденты", shortLabel: "Инциденты", tinyLabel: "Инц.", icon: "incidents" as const },
  { to: "/incidents/journal", label: "Журнал", shortLabel: "Журнал", tinyLabel: "Жур.", icon: "incidents_journal" as const },
  { to: "/products", label: "Товары", shortLabel: "Товары", tinyLabel: "Тов.", icon: "products" as const },
  { to: "/couriers", label: "Курьеры", shortLabel: "Курьеры", tinyLabel: "Кур.", icon: "couriers" as const },
] as const;

const navIconPaths: Record<NavIconName, readonly string[]> = {
  dashboard: ["M4 4.75h6.5v6.5H4z", "M13.5 4.75H20v4.5h-6.5z", "M13.5 11.25H20V19h-6.5z", "M4 13.25h6.5V19H4z"],
  lockers: ["M5 4.5h14v15H5z", "M9 4.5v15", "M15 4.5v15", "M7 8.5h2", "M13 8.5h2", "M7 12h2", "M13 12h2"],
  cells: ["M4.5 4.5h15v15h-15z", "M4.5 10h15", "M10 4.5v15", "M15 4.5v15"],
  operations: ["M8 6h10", "M18 6l2.5 2.5L18 11", "M16 18H6", "M6 18l-2.5-2.5L6 13", "M20.5 8.5v3", "M3.5 15.5v-3"],
  purchases: ["M5 6h14v12H5z", "M5 9h14", "M9 13h6", "M9 16h4", "M8 4h8"],
  incidents: ["M12 4.5L20 19H4z", "M12 9v4"],
  incidents_journal: ["M6 4.5h10.5a2 2 0 0 1 2 2V19.5H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z", "M8.75 8.5h6", "M8.75 12h6", "M8.75 15.5h4.5"],
  products: ["M12 4l8 4.5v9L12 22l-8-4.5v-9z", "M12 4v18", "M20 8.5l-8 4.5-8-4.5"],
  couriers: ["M3.5 7.5h10V16h-10z", "M13.5 10h3.5l3 3v3h-1.5", "M7.25 17.75a1.75 1.75 0 1 1-.001 3.501 1.75 1.75 0 0 1 .001-3.501z", "M16.75 17.75a1.75 1.75 0 1 1-.001 3.501 1.75 1.75 0 0 1 .001-3.501z"],
};

const roleTitle = computed(() => (state.role === "admin" ? "Администратор" : "Оператор"));

function incidentSeverityRank(severity: IncidentListItem["severity"]): number {
  if (severity === "critical") {
    return 0;
  }
  if (severity === "high") {
    return 1;
  }
  if (severity === "medium") {
    return 2;
  }
  return 3;
}

function incidentTimestamp(incident: IncidentListItem): number {
  const timestamp = Date.parse(incident.opened_at);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function isIncidentSeverity(value: unknown): value is IncidentListItem["severity"] {
  return value === "low" || value === "medium" || value === "high" || value === "critical";
}

function isIncidentStatus(value: unknown): value is IncidentListItem["status"] {
  return value === "new" || value === "acknowledged" || value === "in_progress" || value === "resolved";
}

function isStoredIncident(value: unknown): value is IncidentListItem {
  if (!value || typeof value !== "object") {
    return false;
  }

  const item = value as Record<string, unknown>;
  return (
    typeof item.incident_id === "string" &&
    isIncidentSeverity(item.severity) &&
    isIncidentStatus(item.status) &&
    typeof item.locker_ref === "string" &&
    typeof item.title === "string" &&
    typeof item.reason_code === "string" &&
    typeof item.next_action === "string" &&
    typeof item.opened_at === "string" &&
    typeof item.sla_due_at === "string" &&
    (typeof item.operation_id === "undefined" || typeof item.operation_id === "string")
  );
}

function isActiveIncident(incident: IncidentListItem): boolean {
  return incident.status !== "resolved";
}

function trimDismissedIncidentIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.filter((value) => value.trim().length > 0)));
  if (unique.length <= MAX_DISMISSED_INCIDENT_IDS) {
    return unique;
  }
  return unique.slice(unique.length - MAX_DISMISSED_INCIDENT_IDS);
}

function persistIncidentNotificationState(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(INCIDENT_NOTIFICATIONS_STORAGE_KEY, JSON.stringify(incidentNotifications.value));
  window.localStorage.setItem(DISMISSED_INCIDENT_IDS_STORAGE_KEY, JSON.stringify(dismissedIncidentIds.value));
}

function restoreIncidentNotificationState(): void {
  if (typeof window === "undefined") {
    return;
  }

  const rawNotifications = window.localStorage.getItem(INCIDENT_NOTIFICATIONS_STORAGE_KEY);
  if (rawNotifications) {
    try {
      const parsed = JSON.parse(rawNotifications);
      if (Array.isArray(parsed)) {
        incidentNotifications.value = parsed.filter(isStoredIncident).filter(isActiveIncident);
      }
    } catch {
      window.localStorage.removeItem(INCIDENT_NOTIFICATIONS_STORAGE_KEY);
    }
  }

  const rawDismissed = window.localStorage.getItem(DISMISSED_INCIDENT_IDS_STORAGE_KEY);
  if (rawDismissed) {
    try {
      const parsed = JSON.parse(rawDismissed);
      if (Array.isArray(parsed)) {
        dismissedIncidentIds.value = trimDismissedIncidentIds(
          parsed.filter((value): value is string => typeof value === "string"),
        );
      }
    } catch {
      window.localStorage.removeItem(DISMISSED_INCIDENT_IDS_STORAGE_KEY);
    }
  }
}

function mergeIncidentNotifications(items: IncidentListItem[]): void {
  const dismissedSet = new Set(dismissedIncidentIds.value);
  const byId = new Map<string, IncidentListItem>();

  for (const incident of incidentNotifications.value) {
    if (isActiveIncident(incident) && !dismissedSet.has(incident.incident_id)) {
      byId.set(incident.incident_id, incident);
    }
  }

  for (const incident of items) {
    if (isActiveIncident(incident) && !dismissedSet.has(incident.incident_id)) {
      byId.set(incident.incident_id, incident);
    }
  }

  incidentNotifications.value = [...byId.values()]
    .sort((left, right) => {
      const severityDiff = incidentSeverityRank(left.severity) - incidentSeverityRank(right.severity);
      if (severityDiff !== 0) {
        return severityDiff;
      }
      return incidentTimestamp(right) - incidentTimestamp(left);
    })
    .slice(0, MAX_CACHED_INCIDENT_NOTIFICATIONS);

  persistIncidentNotificationState();
}

function clearIncidentNotifications(): void {
  dismissedIncidentIds.value = trimDismissedIncidentIds([
    ...dismissedIncidentIds.value,
    ...incidentNotifications.value.map((incident) => incident.incident_id),
  ]);
  incidentNotifications.value = [];
  persistIncidentNotificationState();
}

const latestEvents = computed(() =>
  [...incidentNotifications.value]
    .sort((left, right) => {
      const severityDiff = incidentSeverityRank(left.severity) - incidentSeverityRank(right.severity);
      if (severityDiff !== 0) {
        return severityDiff;
      }
      return incidentTimestamp(right) - incidentTimestamp(left);
    })
    .slice(0, 8),
);

const attentionIncidentsCount = computed(
  () =>
    incidentNotifications.value.filter(
      (incident) =>
        incident.status !== "resolved" && (incident.severity === "critical" || incident.severity === "high"),
    ).length,
);

const hasAttentionIncidents = computed(() => attentionIncidentsCount.value > 0);

const refreshCountdownLabel = computed(() => `${countdownSeconds.value}с`);

const refreshHint = computed(() =>
  globalRefreshing.value
    ? "Обновление данных..."
    : `Автообновление через ${countdownSeconds.value}с. Нажмите для принудительного обновления.`,
);

const eventsHint = computed(() =>
  hasAttentionIncidents.value
    ? `Есть ${attentionIncidentsCount.value} инцидентов, требующих внимания`
    : "Активные события сервисов",
);

const eventsUpdatedAt = computed(() => {
  const event = latestEvents.value[0];
  return event ? formatDateTime(event.opened_at) : "";
});

function isActive(path: string): boolean {
  if (path === "/incidents") {
    return route.path === "/incidents";
  }

  if (path === "/incidents/journal") {
    return route.path === "/incidents/journal";
  }

  return route.path === path || route.path.startsWith(`${path}/`);
}

function getNavIconPaths(icon: NavIconName): readonly string[] {
  return navIconPaths[icon];
}

async function loadLatestEvents(): Promise<void> {
  await incidentsState.run(() => adminApi.listIncidents({ exclude_resolved: true }));
  if (incidentsState.data.value) {
    mergeIncidentNotifications(incidentsState.data.value.items);
  }
}

function resetAutoRefreshCountdown(): void {
  countdownSeconds.value = appConfig.autoRefreshSeconds;
}

async function refreshAll(reason: "manual" | "auto" = "manual"): Promise<void> {
  if (globalRefreshing.value) {
    return;
  }

  globalRefreshing.value = true;

  try {
    await Promise.all([triggerGlobalRefresh(reason), loadLatestEvents()]);
  } finally {
    globalRefreshing.value = false;
    resetAutoRefreshCountdown();
  }
}

function toggleEventsPanel(): void {
  eventsOpen.value = !eventsOpen.value;

  if (eventsOpen.value && !incidentsState.loading.value && !incidentsState.data.value) {
    void loadLatestEvents();
  }
}

function closeEventsPanel(): void {
  eventsOpen.value = false;
}

function startAutoRefreshTimer(): void {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
  }

  autoRefreshTimer = setInterval(() => {
    if (globalRefreshing.value) {
      return;
    }

    if (countdownSeconds.value <= 1) {
      void refreshAll("auto");
      return;
    }

    countdownSeconds.value -= 1;
  }, 1_000);
}

onMounted(() => {
  restoreIncidentNotificationState();
  resetAutoRefreshCountdown();
  startAutoRefreshTimer();
  void loadLatestEvents();
});

onBeforeUnmount(() => {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
});

function exitSession(): void {
  logout();
  void router.replace({ name: "login" });
}

function openGlobalHelp(): void {
  emit("open-help");
}
</script>

<template>
  <div class="min-h-screen pb-6">
    <header class="border-b border-slate-200/80 bg-white/80 backdrop-blur">
      <div class="mx-auto flex max-w-[1280px] flex-wrap items-start justify-between gap-2 px-3 py-2.5 sm:px-6 lg:px-8">
        <div class="shrink-0">
          <p class="text-base font-extrabold uppercase tracking-[0.18em] text-teal-700 sm:text-lg">Панель Postamat</p>
        </div>

        <div class="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:gap-2 md:gap-3">
          <div class="flex items-center gap-1.5 sm:gap-2">
            <div class="relative">
              <button
                type="button"
                data-testid="global-events-toggle"
                class="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                :title="eventsHint"
                :aria-label="eventsHint"
                :aria-expanded="eventsOpen ? 'true' : 'false'"
                @click="toggleEventsPanel"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="h-4.5 w-4.5"
                  aria-hidden="true"
                >
                  <path d="M15 17h5l-1.4-1.5a2 2 0 0 1-.5-1.35V11a6.1 6.1 0 0 0-4.1-5.8V4a2 2 0 1 0-4 0v1.2A6.1 6.1 0 0 0 6 11v3.15a2 2 0 0 1-.5 1.35L4 17h5" />
                  <path d="M10 17a2 2 0 0 0 4 0" />
                </svg>
                <span
                  v-if="hasAttentionIncidents"
                  class="absolute -right-1 -top-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-rose-100 bg-rose-600 text-[10px] font-bold text-white"
                >
                  !
                </span>
              </button>

              <section
                v-if="eventsOpen"
                data-testid="global-events-panel"
                class="absolute right-0 z-40 mt-2 w-[min(92vw,360px)] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"
              >
                <div class="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p class="text-sm font-semibold text-slate-900">Активные события</p>
                    <p class="text-[11px] text-slate-500">Закрытые инциденты не показываются как тревога в шапке</p>
                  </div>
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      class="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Очистить уведомления"
                      :disabled="latestEvents.length === 0"
                      @click="clearIncidentNotifications"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        class="h-3.5 w-3.5"
                        aria-hidden="true"
                      >
                        <path d="M4 7h16" />
                        <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
                        <path d="M6.5 7l.8 11a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-11" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      class="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 text-xs text-slate-500 transition hover:bg-slate-50"
                      title="Закрыть"
                      @click="closeEventsPanel"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div v-if="incidentsState.loading.value && !incidentsState.data.value" class="space-y-2 py-1">
                  <div class="h-8 animate-pulse rounded-xl bg-slate-100" />
                  <div class="h-8 animate-pulse rounded-xl bg-slate-100" />
                </div>

                <div
                  v-else-if="latestEvents.length === 0"
                  class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
                >
                  Активных событий сейчас нет.
                </div>

                <div v-else class="max-h-72 space-y-2 overflow-y-auto pr-1">
                  <RouterLink
                    v-for="incident in latestEvents"
                    :key="incident.incident_id"
                    :to="{ name: 'entity', params: { entityType: 'incident', entityId: incident.incident_id } }"
                    class="block rounded-xl border border-slate-200 bg-white px-2.5 py-2 transition hover:border-teal-300"
                    @click="closeEventsPanel"
                  >
                    <div class="flex flex-wrap items-center gap-1.5">
                      <StatusBadge :label="incidentSeverityLabel(incident.severity)" :tone="incidentSeverityTone(incident.severity)" />
                      <StatusBadge :label="incidentStatusLabel(incident.status)" :tone="incidentStatusTone(incident.status)" />
                    </div>
                    <p class="mt-1 text-xs font-semibold text-slate-900">{{ incident.title }}</p>
                    <p class="mt-0.5 text-[11px] text-slate-600">{{ incident.reason_code }} · {{ incident.locker_ref }}</p>
                    <p class="mt-0.5 text-[11px] text-slate-500">{{ formatDateTime(incident.opened_at) }}</p>
                  </RouterLink>
                </div>

                <div class="mt-2 flex items-center justify-between gap-2">
                  <p v-if="eventsUpdatedAt" class="text-[11px] text-slate-500">Обновлено: {{ eventsUpdatedAt }}</p>
                  <RouterLink
                    :to="{ name: 'incidents-journal' }"
                    class="ml-auto text-[11px] font-semibold text-teal-700 transition hover:text-teal-900"
                    @click="closeEventsPanel"
                  >
                    Открыть журнал
                  </RouterLink>
                </div>
              </section>
            </div>

            <button
              type="button"
              data-testid="global-refresh-control"
              class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              :title="refreshHint"
              :aria-label="refreshHint"
              :disabled="globalRefreshing"
              @click="refreshAll('manual')"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-4 w-4"
                :class="{ 'animate-spin': globalRefreshing }"
                aria-hidden="true"
              >
                <path d="M20 12a8 8 0 1 1-2.35-5.65" />
                <path d="M20 4v5h-5" />
              </svg>
              <span class="mono leading-none">{{ refreshCountdownLabel }}</span>
            </button>
          </div>

          <div class="hidden rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-right sm:block">
            <p class="text-sm font-semibold text-slate-800">
              <span class="text-slate-500">{{ roleTitle }}</span>
              <span class="mx-1 text-slate-400">·</span>
              <span>{{ state.name }}</span>
            </p>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            title="Справка по текущей странице"
            @click="openGlobalHelp"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M9.8 9a2.2 2.2 0 1 1 3.8 1.5c-.55.56-1.55 1.12-1.55 2.2" />
              <circle cx="12" cy="16.8" r="0.8" fill="currentColor" stroke="none" />
            </svg>
            <span>Справка</span>
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            @click="exitSession"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M9 4.5H5.5v15H9" />
              <path d="M14 8.5l4 3.5-4 3.5" />
              <path d="M18 12H9" />
            </svg>
            <span>Выйти</span>
          </button>
        </div>
      </div>
    </header>

    <div class="mx-auto max-w-[1280px] px-3 pt-3 sm:px-6 lg:hidden">
      <nav class="glass-panel p-1.5" data-testid="mobile-nav">
        <div class="grid grid-cols-3 gap-1 min-[450px]:grid-cols-4 sm:grid-cols-7">
          <RouterLink
            v-for="item in navItems"
            :key="`mobile-${item.to}`"
            :to="item.to"
            :aria-label="item.label"
            :title="item.label"
            :data-testid="`mobile-nav-item-${item.icon}`"
            class="group relative flex min-w-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold transition min-[380px]:rounded-xl min-[380px]:py-1.5 sm:px-2"
            :class="isActive(item.to)
              ? 'bg-teal-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
          >
            <span
              class="inline-flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-lg border min-[380px]:h-6 min-[380px]:w-6"
              :class="isActive(item.to) ? 'border-teal-300/50 bg-white/15' : 'border-slate-200 bg-white'"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-3.5 w-3.5 min-[380px]:h-4 min-[380px]:w-4"
                aria-hidden="true"
              >
                <path v-for="path in getNavIconPaths(item.icon)" :key="`mobile-${item.to}-${path}`" :d="path" />
                <circle v-if="item.icon === 'incidents'" cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span class="min-w-0 truncate leading-none">
              <span class="inline min-[360px]:hidden">{{ item.tinyLabel }}</span>
              <span class="hidden min-[360px]:inline md:hidden">{{ item.shortLabel }}</span>
              <span class="hidden md:inline">{{ item.label }}</span>
            </span>
          </RouterLink>
        </div>
      </nav>
    </div>

    <div
      class="mx-auto grid max-w-[1280px] gap-4 px-3 py-4 sm:px-6 lg:grid-cols-[188px_minmax(0,1fr)] lg:gap-6 lg:px-8 lg:py-6 xl:grid-cols-[236px_minmax(0,1fr)]"
    >
      <aside class="hidden lg:block">
        <nav class="glass-panel sticky top-5 flex flex-col gap-1 p-2" data-testid="desktop-nav">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            :aria-label="item.label"
            :title="item.label"
            :data-testid="`desktop-nav-item-${item.icon}`"
            class="group relative flex items-center gap-2 rounded-xl px-2.5 py-2 transition"
            :class="isActive(item.to)
              ? 'bg-teal-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
          >
            <span
              class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
              :class="isActive(item.to) ? 'border-teal-300/50 bg-white/15' : 'border-slate-200 bg-white'"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-4.5 w-4.5"
                aria-hidden="true"
              >
                <path v-for="path in getNavIconPaths(item.icon)" :key="`desktop-${item.to}-${path}`" :d="path" />
                <circle v-if="item.icon === 'incidents'" cx="12" cy="16.5" r="0.95" fill="currentColor" stroke="none" />
              </svg>
            </span>

            <span class="min-w-0 text-xs font-semibold leading-none">
              <span class="xl:hidden">{{ item.shortLabel }}</span>
              <span class="hidden xl:inline">{{ item.label }}</span>
            </span>

            <span
              class="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-20 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-xs font-semibold text-white shadow-md group-hover:block group-focus-visible:block"
            >
              {{ item.label }}
            </span>
          </RouterLink>
        </nav>
      </aside>

      <main class="min-w-0">
        <slot />
      </main>
    </div>
  </div>
</template>
