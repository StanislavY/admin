import { HttpError } from "@postamat/api-client";
import { appConfig } from "./config";

type ServiceIncidentSeverity = "low" | "warning" | "high" | "critical";

type FailureSpec = {
  incidentKey: string;
  severity: ServiceIncidentSeverity;
  reasonCode: string;
  title: string;
  message: string;
  operation: string;
  details: Record<string, unknown>;
};

const SOURCE_SERVICE = "admin-web";
const SOURCE_COMPONENT = "api-client";
const REPORT_PATH = "/api/v2/incidents/service";
const reportTimestampsMs = new Map<string, number>();

function toRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as Record<string, unknown>;
}

function trimText(value: string, maxLength: number): string {
  const normalized = value.trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 1)}…`;
}

function normalizeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return trimText(error.message, 600);
  }
  if (typeof error === "string" && error.trim().length > 0) {
    return trimText(error, 600);
  }
  return "Unknown request failure";
}

function httpErrorMessage(error: HttpError): string {
  const payload = toRecord(error.payload);
  if (!payload) {
    return normalizeErrorMessage(error);
  }

  const payloadMessage = payload.message;
  if (typeof payloadMessage === "string" && payloadMessage.trim().length > 0) {
    return trimText(payloadMessage, 600);
  }

  const envelopeError = toRecord(payload.error);
  const envelopeMessage = envelopeError?.message;
  if (typeof envelopeMessage === "string" && envelopeMessage.trim().length > 0) {
    return trimText(envelopeMessage, 600);
  }

  return normalizeErrorMessage(error);
}

function createRequestId(): string {
  const randomPart = Math.random().toString(16).slice(2, 10);
  return `req-admweb-${Date.now().toString(36)}-${randomPart}`;
}

function createFailureSpec(operation: string, error: unknown): FailureSpec | null {
  if (error instanceof HttpError) {
    if (error.status < 500) {
      return null;
    }

    return {
      incidentKey: "admin-web:core-api:http-5xx",
      severity: error.status >= 503 ? "critical" : "high",
      reasonCode: `CORE_API_HTTP_${error.status}`,
      title: "Admin Web не получил корректный ответ от Core API",
      message: httpErrorMessage(error),
      operation,
      details: {
        error_name: error.name,
        http_status: error.status,
      },
    };
  }

  return {
    incidentKey: "admin-web:core-api:unreachable",
    severity: "critical",
    reasonCode: "CORE_API_UNREACHABLE",
    title: "Admin Web потерял связь с Core API",
    message: normalizeErrorMessage(error),
    operation,
    details: {
      error_name: error instanceof Error ? error.name : "UnknownError",
    },
  };
}

function shouldSkipByCooldown(incidentKey: string): boolean {
  const nowMs = Date.now();
  const cooldownMs = appConfig.incidentReportCooldownSeconds * 1000;
  const lastSentMs = reportTimestampsMs.get(incidentKey);

  if (typeof lastSentMs === "number" && nowMs - lastSentMs < cooldownMs) {
    return true;
  }

  reportTimestampsMs.set(incidentKey, nowMs);
  return false;
}

function sourceInstance(): string {
  if (typeof window !== "undefined" && window.location?.host) {
    return window.location.host;
  }
  return "admin-web";
}

async function postServiceIncident(spec: FailureSpec): Promise<void> {
  const baseUrl = appConfig.coreApiBaseUrl.replace(/\/$/, "");
  const requestId = createRequestId();
  const payload = {
    source_service: SOURCE_SERVICE,
    source_component: SOURCE_COMPONENT,
    source_instance: sourceInstance(),
    incident_key: spec.incidentKey,
    severity: spec.severity,
    status: "open",
    title: spec.title,
    reason_code: spec.reasonCode,
    message: trimText(spec.message, 1900),
    next_action: "Проверьте доступность core-api и сеть между браузером и сервером.",
    request_id: requestId,
    operation_id: `admin-api:${spec.operation}`,
    details: {
      api_mode: appConfig.apiMode,
      operation: spec.operation,
      ...spec.details,
    },
  };

  const response = await fetch(`${baseUrl}${REPORT_PATH}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Incident report rejected with status ${response.status}`);
  }
}

export async function reportAdminApiFailure(operation: string, error: unknown): Promise<void> {
  const spec = createFailureSpec(operation, error);
  if (!spec) {
    return;
  }

  if (shouldSkipByCooldown(spec.incidentKey)) {
    return;
  }

  try {
    await postServiceIncident(spec);
  } catch {
    // Reporter must never break operator flow.
  }
}

export function __resetServiceIncidentReporterForTests(): void {
  reportTimestampsMs.clear();
}
