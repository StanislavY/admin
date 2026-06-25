import { HttpError } from "@postamat/api-client";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as Record<string, unknown>;
}

function readText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function formatValidationDetail(detail: unknown): string | null {
  const detailText = readText(detail);
  if (detailText) {
    return detailText;
  }

  if (!Array.isArray(detail)) {
    return null;
  }

  const items = detail
    .slice(0, 4)
    .map((item) => {
      const record = asRecord(item);
      if (!record) {
        return null;
      }

      const message = readText(record.msg) ?? readText(record.message);
      if (!message) {
        return null;
      }

      const locationRaw = Array.isArray(record.loc) ? record.loc : [];
      const location = locationRaw
        .map((part) => readText(part))
        .filter((part): part is string => Boolean(part))
        .filter((part) => part !== "body")
        .join(".");

      return location.length > 0 ? `${location}: ${message}` : message;
    })
    .filter((item): item is string => Boolean(item));

  if (items.length === 0) {
    return null;
  }

  return items.join("; ");
}

export function formatApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    const payload = asRecord(error.payload);
    const envelopeError = asRecord(payload?.error);
    const payloadMeta = asRecord(payload?.meta);

    const title = readText(envelopeError?.title) ?? readText(payload?.title);
    const message =
      readText(envelopeError?.message) ??
      readText(payload?.message) ??
      formatValidationDetail(payload?.detail);
    const nextAction = readText(envelopeError?.next_action) ?? readText(payload?.next_action);
    const requestId = readText(payloadMeta?.request_id);

    const details: string[] = [];
    if (title && message && title !== message) {
      details.push(`${title}: ${message}`);
    } else if (message) {
      details.push(message);
    } else if (title) {
      details.push(title);
    }

    if (nextAction) {
      details.push(`Действие: ${nextAction}`);
    }
    if (requestId) {
      details.push(`request_id: ${requestId}`);
    }

    if (details.length > 0) {
      return details.join(" ");
    }

    const defaultMessage = readText(error.message);
    if (defaultMessage && !/^HTTP\s+\d+$/u.test(defaultMessage)) {
      return defaultMessage;
    }

    return `${fallback} (HTTP ${error.status}).`;
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}
