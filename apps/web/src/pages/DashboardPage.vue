<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type {
  DashboardSummaryResponse,
  IncidentListItem,
  IncidentsResponse,
  LockersResponse,
  ServiceHealthResponse,
  ServiceHealthStatus,
} from "@postamat/api-client";
import { adminApi } from "@/app/admin-api";
import AppShell from "@/components/AppShell.vue";
import EmptyState from "@/components/EmptyState.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import KpiCard from "@/components/KpiCard.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import SectionLoadState from "@/components/SectionLoadState.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { connectivityTone, incidentSeverityTone, serviceHealthStatusTone } from "@/lib/status";
import { formatDateTime } from "@/lib/format";
import {
  monitorRecoveryDescription,
  monitorRecoveryInlineText,
  monitorRecoveryLabel,
} from "@/lib/incident-monitoring";
import { buildDashboardEdgeLockerCards } from "@/lib/dashboard-edge";
import { connectivityLabel, incidentSeverityLabel, serviceHealthCheckTypeLabel, serviceHealthStatusLabel } from "@/lib/labels";
import dashboardPageHelpRaw from "../../../../docs/HELP/pages/DASHBOARD_PAGE.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

const dashboardState = useAsyncState<DashboardSummaryResponse>();
const lockersState = useAsyncState<LockersResponse>();
const serviceHealthState = useAsyncState<ServiceHealthResponse>();
const monitorIncidentsState = useAsyncState<IncidentsResponse>();
const monitorRecoveriesState = useAsyncState<IncidentsResponse>();
const serviceIncidentsState = useAsyncState<IncidentsResponse>();
const isHelpDialogOpen = ref(false);

async function loadDashboard(): Promise<void> {
  await dashboardState.run(() => adminApi.getDashboardSummary());
}

async function loadLockers(): Promise<void> {
  await lockersState.run(() => adminApi.listLockers());
}

async function loadServiceHealth(): Promise<void> {
  await serviceHealthState.run(() => adminApi.listServiceHealth({ refresh: true }));
}

async function loadMonitorIncidents(): Promise<void> {
  await monitorIncidentsState.run(() =>
    adminApi.listIncidents({
      source_service: "core-service-health",
      exclude_resolved: true,
    }),
  );
}

async function loadMonitorRecoveries(): Promise<void> {
  await monitorRecoveriesState.run(() =>
    adminApi.listIncidents({
      source_service: "core-service-health",
      status: "resolved",
    }),
  );
}

async function loadServiceIncidents(): Promise<void> {
  await serviceIncidentsState.run(() =>
    adminApi.listIncidents({
      exclude_resolved: true,
      exclude_source_service: "core-service-health",
    }),
  );
}

async function refreshDashboard(): Promise<void> {
  await Promise.all([
    loadDashboard(),
    loadLockers(),
    loadServiceHealth(),
    loadMonitorIncidents(),
    loadMonitorRecoveries(),
    loadServiceIncidents(),
  ]);
}

onMounted(() => {
  void refreshDashboard();
});

useGlobalRefresh(() => refreshDashboard());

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

const summary = computed(() => dashboardState.data.value?.summary ?? null);
const lockers = computed(() => lockersState.data.value?.items ?? []);
const serviceHealthSummary = computed(() => serviceHealthState.data.value?.summary ?? null);
const serviceHealthItems = computed(() => serviceHealthState.data.value?.items ?? []);
const monitorIncidents = computed(() => (monitorIncidentsState.data.value?.items ?? []).slice(0, 5));
const monitorIncidentsTotal = computed(() => monitorIncidentsState.data.value?.total ?? 0);
const recentMonitorRecoveries = computed(() => (monitorRecoveriesState.data.value?.items ?? []).slice(0, 5));
const recentMonitorRecoveriesTotal = computed(() => monitorRecoveriesState.data.value?.total ?? 0);
const serviceIncidents = computed(() => (serviceIncidentsState.data.value?.items ?? []).slice(0, 5));
const serviceIncidentsTotal = computed(() => serviceIncidentsState.data.value?.total ?? 0);
const onlineLockers = computed(() => lockers.value.filter((locker) => locker.connectivity_status === "online"));
const offlineLockers = computed(() => lockers.value.filter((locker) => locker.connectivity_status === "offline"));
const criticalIncidents = computed(() => dashboardState.data.value?.critical_incidents ?? []);
const isDashboardInitialLoading = computed(() => dashboardState.loading.value && !dashboardState.hasSettledOnce.value);
const isServiceHealthInitialLoading = computed(() => serviceHealthState.loading.value && !serviceHealthState.hasSettledOnce.value);
const isServiceHealthRefreshing = computed(() => serviceHealthState.loading.value && serviceHealthState.hasSettledOnce.value);
const areLockersInitialLoading = computed(() => lockersState.loading.value && !lockersState.hasSettledOnce.value);
const areLockersRefreshing = computed(() => lockersState.loading.value && lockersState.hasSettledOnce.value);
const areMonitorIncidentsInitialLoading = computed(
  () => monitorIncidentsState.loading.value && !monitorIncidentsState.hasSettledOnce.value,
);
const areMonitorIncidentsRefreshing = computed(
  () => monitorIncidentsState.loading.value && monitorIncidentsState.hasSettledOnce.value,
);
const areMonitorRecoveriesInitialLoading = computed(
  () => monitorRecoveriesState.loading.value && !monitorRecoveriesState.hasSettledOnce.value,
);
const areMonitorRecoveriesRefreshing = computed(
  () => monitorRecoveriesState.loading.value && monitorRecoveriesState.hasSettledOnce.value,
);
const areServiceIncidentsInitialLoading = computed(
  () => serviceIncidentsState.loading.value && !serviceIncidentsState.hasSettledOnce.value,
);
const areServiceIncidentsRefreshing = computed(
  () => serviceIncidentsState.loading.value && serviceIncidentsState.hasSettledOnce.value,
);
const loadError = computed(
  () =>
    dashboardState.error.value ||
    lockersState.error.value ||
    serviceHealthState.error.value ||
    monitorIncidentsState.error.value ||
    monitorRecoveriesState.error.value ||
    serviceIncidentsState.error.value,
);
const helpSections = computed(() => parseHelpSections(dashboardPageHelpRaw));

const recentMonitorRecoveryByService = computed<Record<string, IncidentListItem>>(() => {
  return recentMonitorRecoveries.value.reduce<Record<string, IncidentListItem>>((acc, incident) => {
    const serviceKey = incident.source_component;
    if (!serviceKey || acc[serviceKey]) {
      return acc;
    }

    acc[serviceKey] = incident;
    return acc;
  }, {});
});

const serviceHealthEdgeLockers = computed(() => buildDashboardEdgeLockerCards(serviceHealthItems.value));

function recentMonitorRecoveryInlineTextFor(serviceKey: string): string | null {
  const incident = recentMonitorRecoveryByService.value[serviceKey];
  return incident ? monitorRecoveryInlineText(incident) : null;
}

function edgeLockerCardClass(status: ServiceHealthStatus): string {
  if (status === "down") {
    return "border-rose-200 bg-rose-50/80";
  }

  if (status === "degraded") {
    return "border-amber-200 bg-amber-50/80";
  }

  if (status === "unknown") {
    return "border-slate-200 bg-slate-50/90";
  }

  return "border-emerald-200 bg-emerald-50/70";
}
</script>

<template>
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader title="AD-02 · Операционный дашборд" subtitle="Состояние сети, риски синхронизации и приоритетные инциденты" />

    <ErrorBanner v-if="loadError" :message="loadError" />

    <LoadingBlock v-if="!summary && isDashboardInitialLoading" />

    <template v-else-if="summary">
      <section class="grid grid-cols-2 gap-1 min-[390px]:grid-cols-3 min-[390px]:gap-1.5 sm:gap-2 md:grid-cols-4 lg:grid-cols-5">
        <KpiCard title="Онлайн точки" :value="summary.online_lockers" hint="Связь стабильна" accent="brand" icon="online" />
        <KpiCard title="Оффлайн точки" :value="summary.offline_lockers" hint="Требуют проверки" accent="critical" icon="offline" />
        <KpiCard title="Открытые ячейки" :value="summary.open_cells" hint="Нужен контроль закрытия" accent="warning" icon="open_cells" />
        <KpiCard
          title="Ожидают синхронизации"
          :value="summary.pending_sync_events"
          hint="Очередь оффлайн-событий"
          accent="warning"
          icon="sync"
        />
        <KpiCard
          title="Активные инциденты"
          :value="summary.active_incidents"
          hint="Приоритеты поддержки"
          accent="critical"
          icon="incidents"
        />
        <KpiCard
          title="Критичные сбои сервисов"
          :value="serviceHealthSummary?.critical_failures ?? 0"
          hint="Infra health-check"
          accent="critical"
          icon="incidents"
        />
      </section>

      <p class="mt-2 text-xs text-slate-500">Обновлено: {{ formatDateTime(summary.updated_at) }}</p>
      <section class="mt-2 flex flex-wrap items-center gap-2">
        <RouterLink
          :to="{ name: 'purchases', query: { purchase_status: 'failed' } }"
          class="rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          AD-04A · Ошибки оплаты
        </RouterLink>
        <RouterLink
          :to="{ name: 'purchases', query: { pickup_state: 'issued' } }"
          class="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100"
        >
          AD-04A · Ожидают выдачу
        </RouterLink>
        <RouterLink
          :to="{ name: 'purchases', query: { purchase_status: 'pending' } }"
          class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          AD-04A · Ожидают оплату
        </RouterLink>
      </section>

      <section class="mt-3 overflow-hidden glass-panel p-3 sm:p-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-slate-900 sm:text-lg">Состояние сервисов</h2>
            <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">Проверки health/endpoints и инфраструктуры core</p>
          </div>
          <div class="flex items-center gap-2">
            <SectionLoadState
              v-if="isServiceHealthRefreshing"
              compact
              label="Обновляем статусы сервисов..."
            />
            <StatusBadge
              v-if="serviceHealthSummary"
              :label="serviceHealthStatusLabel(serviceHealthSummary.overall_status)"
              :tone="serviceHealthStatusTone(serviceHealthSummary.overall_status)"
            />
          </div>
        </div>

        <SectionLoadState
          v-if="isServiceHealthInitialLoading"
          class="mt-3"
          label="Собираем статусы сервисов..."
          :rows="5"
        />

        <template v-else>
          <div v-if="serviceHealthSummary" class="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-5 sm:text-xs">
            <p class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-600">Всего: {{ serviceHealthSummary.total_services }}</p>
            <p class="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700">Up: {{ serviceHealthSummary.up_services }}</p>
            <p class="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-rose-700">Down: {{ serviceHealthSummary.down_services }}</p>
            <p class="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-amber-700">Degraded: {{ serviceHealthSummary.degraded_services }}</p>
            <p class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700">Unknown: {{ serviceHealthSummary.unknown_services }}</p>
          </div>

          <div
            v-if="serviceHealthEdgeLockers.length > 0"
            data-testid="edge-locker-health-block"
            class="mt-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-bold text-slate-900">Edge по постаматам</h3>
                <p class="mt-0.5 text-[11px] text-slate-600">Короткий срез по агенту и UI каждого постамата.</p>
              </div>
              <span class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700">
                постаматов: {{ serviceHealthEdgeLockers.length }}
              </span>
            </div>

            <div class="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              <article
                v-for="locker in serviceHealthEdgeLockers"
                :key="`edge-locker-${locker.lockerRef}`"
                :data-testid="`edge-locker-health-card-${locker.lockerRef}`"
                class="rounded-xl border p-3"
                :class="edgeLockerCardClass(locker.overallStatus)"
              >
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <p class="text-sm font-semibold text-slate-900">{{ locker.lockerRef }}</p>
                    <p class="mt-0.5 text-[11px] text-slate-600">{{ locker.lockerAddress ?? "Адрес не задан" }}</p>
                  </div>
                  <StatusBadge :label="serviceHealthStatusLabel(locker.overallStatus)" :tone="serviceHealthStatusTone(locker.overallStatus)" />
                </div>

                <div class="mt-2 space-y-2">
                  <div
                    v-for="component in locker.components"
                    :key="component.monitorId"
                    class="rounded-lg border border-white/70 bg-white/80 px-2 py-1.5"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">{{ component.label }}</p>
                      <StatusBadge :label="serviceHealthStatusLabel(component.status)" :tone="serviceHealthStatusTone(component.status)" />
                    </div>
                    <p v-if="component.failureReason" class="mt-1 text-[11px] text-slate-600">
                      {{ component.failureReason }}
                    </p>
                  </div>
                </div>
              </article>
            </div>
          </div>

          <div class="mt-2.5 overflow-x-auto">
            <table class="min-w-full border-separate border-spacing-0 text-left text-xs text-slate-700">
              <thead>
                <tr class="text-[11px] uppercase tracking-[0.08em] text-slate-500">
                  <th class="border-b border-slate-200 px-2 py-1.5">Сервис</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Контур</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Проверка</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Постамат</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Target</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Статус</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Latency</th>
                  <th class="border-b border-slate-200 px-2 py-1.5">Проверено</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="item in serviceHealthItems"
                  :key="item.monitor_id"
                  :class="item.locker_ref ? 'bg-cyan-50/40' : ''"
                >
                  <td class="border-b border-slate-100 px-2 py-2">
                    <p class="font-semibold text-slate-900">{{ item.display_name }}</p>
                    <p v-if="item.failure_reason" class="mt-0.5 text-[11px] text-rose-600">{{ item.failure_reason }}</p>
                    <p
                      v-else-if="item.status === 'up' && recentMonitorRecoveryInlineTextFor(item.service_key)"
                      class="mt-0.5 text-[11px] text-cyan-700"
                    >
                      {{ recentMonitorRecoveryInlineTextFor(item.service_key) }}
                    </p>
                  </td>
                  <td class="border-b border-slate-100 px-2 py-2">{{ item.group_name }}</td>
                  <td class="border-b border-slate-100 px-2 py-2">{{ serviceHealthCheckTypeLabel(item.check_type) }}</td>
                  <td class="border-b border-slate-100 px-2 py-2">
                    <template v-if="item.locker_ref">
                      <StatusBadge :label="item.locker_ref" tone="info" />
                      <p class="mt-0.5 text-[11px] text-slate-500">{{ item.locker_address ?? "Адрес не задан" }}</p>
                    </template>
                    <span v-else class="text-slate-400">—</span>
                  </td>
                  <td class="border-b border-slate-100 px-2 py-2 font-mono text-[11px] text-slate-600">{{ item.target }}</td>
                  <td class="border-b border-slate-100 px-2 py-2">
                    <StatusBadge :label="serviceHealthStatusLabel(item.status)" :tone="serviceHealthStatusTone(item.status)" />
                  </td>
                  <td class="border-b border-slate-100 px-2 py-2">{{ item.latency_ms !== undefined ? `${item.latency_ms} мс` : "—" }}</td>
                  <td class="border-b border-slate-100 px-2 py-2">{{ formatDateTime(item.checked_at) }}</td>
                </tr>
              </tbody>
            </table>

            <EmptyState
              v-if="serviceHealthState.hasSettledOnce.value && serviceHealthItems.length === 0"
              title="Список сервисов пуст"
              description="Добавьте monitor-targets в core seed или в таблицу service_health_monitors."
            />
          </div>
        </template>

        <SectionLoadState
          v-if="areMonitorRecoveriesInitialLoading"
          class="mt-3"
          label="Загружаем историю восстановлений..."
          :rows="3"
        />

        <article
          v-else-if="recentMonitorRecoveries.length > 0"
          class="mt-3 rounded-xl border border-cyan-200 bg-cyan-50/80 p-3"
        >
          <div class="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 class="text-sm font-bold text-cyan-950">Недавние восстановления сервисов</h3>
              <p class="mt-0.5 text-[11px] text-cyan-900/80">
                Кратковременные задержки и короткие рестарты показываются отдельно, чтобы не выглядеть как активная авария.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 sm:justify-end">
              <SectionLoadState
                v-if="areMonitorRecoveriesRefreshing"
                compact
                label="Обновляем восстановления..."
              />
              <RouterLink
                :to="{ name: 'incidents', query: { source_service: 'core-service-health', status: 'resolved' } }"
                class="rounded-lg border border-cyan-300 bg-white px-2 py-1 text-[11px] font-semibold text-cyan-800 transition hover:bg-cyan-50"
              >
                История восстановлений
              </RouterLink>
              <span class="rounded-lg border border-cyan-200 bg-white px-2 py-1 text-[11px] text-cyan-900">
                всего: {{ recentMonitorRecoveriesTotal }}
              </span>
            </div>
          </div>

          <div class="mt-2 space-y-2">
            <article
              v-for="incident in recentMonitorRecoveries"
              :key="`monitor-recovery-${incident.incident_id}`"
              class="rounded-lg border border-cyan-200 bg-white px-2.5 py-2"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900">{{ incident.title }}</p>
                <StatusBadge :label="monitorRecoveryLabel(incident)" tone="info" />
              </div>
              <p class="mt-0.5 text-[11px] text-slate-600">
                {{ incident.source_component || "monitor" }} · Открыт: {{ formatDateTime(incident.opened_at) }}
              </p>
              <p class="mt-0.5 text-[11px] text-cyan-900">{{ monitorRecoveryDescription(incident) }}</p>
            </article>
          </div>
        </article>

        <article class="mt-3 rounded-xl border border-slate-200 bg-white p-3">
          <div class="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 class="text-sm font-bold text-slate-900">Инциденты мониторинга сервисов</h3>
            <div class="flex flex-wrap items-center gap-2 sm:justify-end">
              <SectionLoadState
                v-if="areMonitorIncidentsRefreshing"
                compact
                label="Обновляем мониторинг..."
              />
              <RouterLink
                :to="{ name: 'incidents', query: { source_service: 'core-service-health' } }"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Открыть AD-05
              </RouterLink>
              <span class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700">
                всего: {{ monitorIncidentsTotal }}
              </span>
            </div>
          </div>

          <SectionLoadState
            v-if="areMonitorIncidentsInitialLoading"
            class="mt-2"
            label="Загружаем инциденты мониторинга..."
            :rows="3"
          />

          <div v-else class="mt-2 space-y-2">
            <RouterLink
              v-for="incident in monitorIncidents"
              :key="`monitor-${incident.incident_id}`"
              :to="{ name: 'entity', params: { entityType: 'incident', entityId: incident.incident_id } }"
              class="block rounded-lg border border-slate-200 px-2.5 py-2 transition hover:border-amber-300"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900">{{ incident.title }}</p>
                <StatusBadge :label="incidentSeverityLabel(incident.severity)" :tone="incidentSeverityTone(incident.severity)" />
              </div>
              <p class="mt-0.5 text-[11px] text-slate-600">
                {{ incident.reason_code }} · {{ incident.source_component || "monitor" }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500">{{ incident.message || incident.next_action }}</p>
            </RouterLink>

            <EmptyState
              v-if="monitorIncidents.length === 0"
              title="Нет инцидентов мониторинга"
              description="Активных проблем мониторинга сейчас нет."
            />
          </div>
        </article>

        <article class="mt-3 rounded-xl border border-slate-200 bg-white p-3">
          <div class="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 class="text-sm font-bold text-slate-900">Инциденты от сервисов и агентов</h3>
            <div class="flex flex-wrap items-center gap-2 sm:justify-end">
              <SectionLoadState
                v-if="areServiceIncidentsRefreshing"
                compact
                label="Обновляем сервисные инциденты..."
              />
              <RouterLink
                :to="{ name: 'incidents-journal' }"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Открыть AD-05A
              </RouterLink>
              <RouterLink
                :to="{ name: 'incidents-journal', query: { source_service: 'edge-ui' } }"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                edge-ui
              </RouterLink>
              <RouterLink
                :to="{ name: 'incidents-journal', query: { source_service: 'edge-agent' } }"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                edge-agent
              </RouterLink>
              <RouterLink
                :to="{ name: 'incidents-journal', query: { source_service: 'admin-web' } }"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                admin-web
              </RouterLink>
              <RouterLink
                :to="{ name: 'incidents-journal', query: { source_service: 'storefront-web' } }"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                storefront-web
              </RouterLink>
              <span class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700">
                активные в срезе: {{ serviceIncidentsTotal }}
              </span>
            </div>
          </div>

          <SectionLoadState
            v-if="areServiceIncidentsInitialLoading"
            class="mt-2"
            label="Загружаем инциденты сервисов..."
            :rows="3"
          />

          <div v-else class="mt-2 space-y-2">
            <article
              v-for="incident in serviceIncidents"
              :key="`service-${incident.incident_id}`"
              class="block rounded-lg border border-slate-200 px-2.5 py-2 transition hover:border-amber-300"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900">{{ incident.title }}</p>
                <div class="flex flex-wrap items-center gap-2">
                  <StatusBadge :label="incidentSeverityLabel(incident.severity)" :tone="incidentSeverityTone(incident.severity)" />
                  <RouterLink
                    :to="{ name: 'entity', params: { entityType: 'incident', entityId: incident.incident_id } }"
                    class="text-[11px] font-semibold text-slate-700 hover:text-slate-900"
                  >
                    Карточка
                  </RouterLink>
                </div>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-600">
                {{ incident.reason_code }} · {{ incident.source_service || "unknown" }} · {{ incident.source_component || "component" }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500">{{ incident.message || incident.next_action }}</p>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <RouterLink
                  :to="{
                    name: 'purchases',
                    query: {
                      locker_ref: incident.locker_ref || undefined,
                      request_id: incident.request_id || undefined,
                      operation_id: incident.operation_id || undefined,
                    },
                  }"
                  class="text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                >
                  Покупки постамата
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
                  class="text-[11px] font-semibold text-rose-700 hover:text-rose-900"
                >
                  Ошибки оплаты
                </RouterLink>
              </div>
            </article>

            <EmptyState
              v-if="serviceIncidents.length === 0"
              title="Нет активных инцидентов сервисов"
              description="От edge/core/web-сервисов нет открытых проблем в текущем срезе."
            />
          </div>
        </article>
      </section>

      <section class="mt-3 grid gap-3 xl:grid-cols-3">
        <article class="glass-panel p-3 sm:p-3.5">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 class="text-base font-bold text-slate-900 sm:text-lg">Онлайн точки</h2>
              <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">Список постаматов со стабильной связью</p>
            </div>
            <SectionLoadState
              v-if="areLockersRefreshing"
              compact
              label="Обновляем точки..."
            />
          </div>

          <SectionLoadState
            v-if="areLockersInitialLoading"
            class="mt-2.5"
            label="Загружаем список онлайн-точек..."
            :rows="3"
          />

          <div v-else class="mt-2.5 space-y-2">
            <RouterLink
              v-for="locker in onlineLockers"
              :key="locker.locker_id"
              :to="{ name: 'lockers', query: { locker_ref: locker.locker_ref } }"
              class="block rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 transition hover:border-emerald-300"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900 sm:text-sm">{{ locker.locker_ref }}</p>
                <StatusBadge :label="connectivityLabel(locker.connectivity_status)" :tone="connectivityTone(locker.connectivity_status)" />
              </div>
              <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">{{ locker.address }}</p>
              <p class="mt-0.5 text-[11px] text-slate-500">
                открытые ячейки: {{ locker.open_cells_count }} · в очереди синхронизации: {{ locker.pending_sync_count }}
              </p>
            </RouterLink>

            <EmptyState
              v-if="onlineLockers.length === 0"
              title="Нет онлайн точек"
              description="Сейчас не найдено постаматов в онлайн-состоянии."
            />
          </div>
        </article>

        <article class="glass-panel p-3 sm:p-3.5">
          <div>
            <h2 class="text-base font-bold text-slate-900 sm:text-lg">Оффлайн точки</h2>
            <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">Быстрый вход в проблемные постаматы</p>
          </div>

          <SectionLoadState
            v-if="areLockersInitialLoading"
            class="mt-2.5"
            label="Загружаем список оффлайн-точек..."
            :rows="3"
          />

          <div v-else class="mt-2.5 space-y-2">
            <RouterLink
              v-for="locker in offlineLockers"
              :key="locker.locker_id"
              :to="{ name: 'lockers', query: { locker_ref: locker.locker_ref } }"
              class="block rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 transition hover:border-teal-300"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900 sm:text-sm">{{ locker.locker_ref }}</p>
                <StatusBadge :label="connectivityLabel(locker.connectivity_status)" :tone="connectivityTone(locker.connectivity_status)" />
              </div>
              <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">{{ locker.address }}</p>
              <p class="mt-0.5 text-[11px] text-slate-500">в очереди синхронизации: {{ locker.pending_sync_count }}</p>
            </RouterLink>

            <EmptyState
              v-if="offlineLockers.length === 0"
              title="Нет оффлайн точек"
              description="По текущему срезу все постаматы онлайн."
            />
          </div>
        </article>

        <article class="glass-panel p-3 sm:p-3.5">
          <h2 class="text-base font-bold text-slate-900 sm:text-lg">Критичные инциденты</h2>
          <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">Приоритетная очередь разбора</p>

          <div class="mt-2.5 space-y-2">
            <article
              v-for="incident in criticalIncidents"
              :key="incident.incident_id"
              class="block rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 transition hover:border-amber-300"
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-slate-900 sm:text-sm">{{ incident.title }}</p>
                <div class="flex flex-wrap items-center gap-2">
                  <StatusBadge :label="incidentSeverityLabel(incident.severity)" :tone="incidentSeverityTone(incident.severity)" />
                  <RouterLink
                    :to="{ name: 'entity', params: { entityType: 'incident', entityId: incident.incident_id } }"
                    class="text-[11px] font-semibold text-slate-700 hover:text-slate-900"
                  >
                    Карточка
                  </RouterLink>
                </div>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-600">
                {{ incident.reason_code }} · {{ incident.source_service || "unknown" }} · {{ incident.locker_ref }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500">{{ incident.next_action }}</p>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <RouterLink
                  :to="{
                    name: 'purchases',
                    query: {
                      locker_ref: incident.locker_ref || undefined,
                      request_id: incident.request_id || undefined,
                      operation_id: incident.operation_id || undefined,
                    },
                  }"
                  class="text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                >
                  Покупки постамата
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
                  class="text-[11px] font-semibold text-rose-700 hover:text-rose-900"
                >
                  Ошибки оплаты
                </RouterLink>
              </div>
            </article>

            <EmptyState
              v-if="criticalIncidents.length === 0"
              title="Нет критичных инцидентов"
              description="Сейчас инциденты в пределах допустимого риска."
            />
          </div>
        </article>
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
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">Справка по странице Дашборд</h3>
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
