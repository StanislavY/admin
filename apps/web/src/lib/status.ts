import type {
  CellStatus,
  ConnectivityStatus,
  CourierStatus,
  DoorState,
  IncidentSeverity,
  IncidentStatus,
  LoadingAcceptanceStatus,
  OperationStatus,
  OperationType,
  PurchaseStatus,
  ServiceHealthStatus,
} from "@postamat/api-client";

export type BadgeTone = "neutral" | "ok" | "warning" | "critical" | "info";

export function connectivityTone(status: ConnectivityStatus): BadgeTone {
  return status === "online" ? "ok" : "critical";
}

export function cellStatusTone(status: CellStatus): BadgeTone {
  switch (status) {
    case "ready":
    case "dispensed":
      return "ok";
    case "reserved":
      return "warning";
    case "mismatch":
    case "blocked":
      return "critical";
    default:
      return "neutral";
  }
}

export function doorStateTone(state: DoorState): BadgeTone {
  return state === "open" ? "warning" : "ok";
}

export function loadingAcceptanceStatusTone(status: LoadingAcceptanceStatus): BadgeTone {
  switch (status) {
    case "yes":
      return "ok";
    case "on_check":
      return "warning";
    default:
      return "neutral";
  }
}

export function operationTypeTone(type: OperationType): BadgeTone {
  switch (type) {
    case "dispense":
      return "info";
    case "loading":
      return "warning";
    default:
      return "neutral";
  }
}

export function operationStatusTone(status: OperationStatus): BadgeTone {
  switch (status) {
    case "confirmed":
      return "ok";
    case "failed":
    case "rejected":
      return "critical";
    case "offline_pending_sync":
    case "syncing":
      return "warning";
    default:
      return "info";
  }
}

export function incidentSeverityTone(severity: IncidentSeverity): BadgeTone {
  switch (severity) {
    case "critical":
      return "critical";
    case "high":
      return "warning";
    case "medium":
      return "info";
    default:
      return "neutral";
  }
}

export function incidentStatusTone(status: IncidentStatus): BadgeTone {
  switch (status) {
    case "resolved":
      return "ok";
    case "in_progress":
      return "warning";
    case "acknowledged":
      return "info";
    default:
      return "critical";
  }
}

export function purchaseStatusTone(status: PurchaseStatus): BadgeTone {
  switch (status) {
    case "paid":
      return "ok";
    case "pending":
      return "warning";
    case "failed":
    case "cancelled":
    case "expired":
      return "critical";
    default:
      return "neutral";
  }
}

export function courierStatusTone(status: CourierStatus): BadgeTone {
  switch (status) {
    case "active":
      return "ok";
    case "inactive":
      return "warning";
    default:
      return "critical";
  }
}

export function serviceHealthStatusTone(status: ServiceHealthStatus): BadgeTone {
  switch (status) {
    case "up":
      return "ok";
    case "down":
      return "critical";
    case "degraded":
      return "warning";
    default:
      return "neutral";
  }
}

export function activeStateTone(isActive: boolean): BadgeTone {
  return isActive ? "ok" : "neutral";
}

export function toneClass(tone: BadgeTone): string {
  switch (tone) {
    case "ok":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "warning":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "critical":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "info":
      return "border-cyan-200 bg-cyan-50 text-cyan-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}
