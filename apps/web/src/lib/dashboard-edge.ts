import type { ServiceHealthItem, ServiceHealthStatus } from "@postamat/api-client";

type EdgeLockerComponentKey = "edge-agent" | "edge-ui-display";

export interface DashboardEdgeLockerComponent {
  component: EdgeLockerComponentKey;
  label: string;
  monitorId: string;
  serviceKey: string;
  status: ServiceHealthStatus;
  failureReason?: string;
}

export interface DashboardEdgeLockerCard {
  lockerRef: string;
  lockerAddress: string | null;
  overallStatus: ServiceHealthStatus;
  components: DashboardEdgeLockerComponent[];
}

const EDGE_COMPONENT_ORDER: EdgeLockerComponentKey[] = ["edge-agent", "edge-ui-display"];

const EDGE_COMPONENT_LABEL: Record<EdgeLockerComponentKey, string> = {
  "edge-agent": "Агент",
  "edge-ui-display": "UI",
};

const SERVICE_HEALTH_SEVERITY: Record<ServiceHealthStatus, number> = {
  up: 0,
  unknown: 1,
  degraded: 2,
  down: 3,
};

function isEdgeLockerComponent(value?: string): value is EdgeLockerComponentKey {
  return value === "edge-agent" || value === "edge-ui-display";
}

function isEdgeLockerItem(item: ServiceHealthItem): item is ServiceHealthItem & { locker_ref: string; locker_component: EdgeLockerComponentKey } {
  return Boolean(item.locker_ref) && isEdgeLockerComponent(item.locker_component);
}

function pickLatestMonitor(
  current: ServiceHealthItem | undefined,
  next: ServiceHealthItem,
): ServiceHealthItem {
  if (!current) {
    return next;
  }

  return current.checked_at >= next.checked_at ? current : next;
}

function worstServiceHealthStatus(statuses: ServiceHealthStatus[]): ServiceHealthStatus {
  return statuses.reduce<ServiceHealthStatus>((worst, current) => {
    return SERVICE_HEALTH_SEVERITY[current] > SERVICE_HEALTH_SEVERITY[worst] ? current : worst;
  }, "up");
}

export function buildDashboardEdgeLockerCards(items: ServiceHealthItem[]): DashboardEdgeLockerCard[] {
  const lockers = new Map<
    string,
    {
      lockerAddress: string | null;
      components: Partial<Record<EdgeLockerComponentKey, ServiceHealthItem>>;
    }
  >();

  for (const item of items) {
    if (!isEdgeLockerItem(item)) {
      continue;
    }

    const locker = lockers.get(item.locker_ref) ?? {
      lockerAddress: item.locker_address ?? null,
      components: {},
    };

    if (!locker.lockerAddress && item.locker_address) {
      locker.lockerAddress = item.locker_address;
    }

    locker.components[item.locker_component] = pickLatestMonitor(locker.components[item.locker_component], item);
    lockers.set(item.locker_ref, locker);
  }

  return Array.from(lockers.entries())
    .map(([lockerRef, locker]) => {
      const components = EDGE_COMPONENT_ORDER
        .map((component) => locker.components[component])
        .filter((component): component is ServiceHealthItem & { locker_component: EdgeLockerComponentKey } => Boolean(component))
        .map((component) => ({
          component: component.locker_component,
          label: EDGE_COMPONENT_LABEL[component.locker_component],
          monitorId: component.monitor_id,
          serviceKey: component.service_key,
          status: component.status,
          failureReason: component.failure_reason,
        }));

      return {
        lockerRef,
        lockerAddress: locker.lockerAddress,
        overallStatus: worstServiceHealthStatus(components.map((component) => component.status)),
        components,
      };
    })
    .sort((left, right) => left.lockerRef.localeCompare(right.lockerRef));
}
