export type ApiMode = "remote";
const DEFAULT_AUTO_REFRESH_SECONDS = 30;
const DEFAULT_CURRENCY_CODE = "RUB";
const DEFAULT_INCIDENT_REPORT_COOLDOWN_SECONDS = 90;
const DEFAULT_CORE_API_BASE_URL = "http://192.168.31.125:8080";
const DEFAULT_STOREFRONT_BASE_URL = "http://192.168.31.125:3200";

function readAutoRefreshSeconds(): number {
  const rawValue = Number.parseInt(import.meta.env.VITE_ADMIN_AUTO_REFRESH_SECONDS ?? "", 10);

  if (!Number.isFinite(rawValue)) {
    return DEFAULT_AUTO_REFRESH_SECONDS;
  }

  // Keep refresh window predictable and safe for API load.
  return Math.min(300, Math.max(5, rawValue));
}

function readDefaultCurrencyCode(): string {
  const rawCurrency = (import.meta.env.VITE_ADMIN_DEFAULT_CURRENCY_CODE ?? DEFAULT_CURRENCY_CODE).trim().toUpperCase();

  if (/^[A-Z]{3}$/.test(rawCurrency)) {
    return rawCurrency;
  }

  return DEFAULT_CURRENCY_CODE;
}

function readIncidentReportCooldownSeconds(): number {
  const rawValue = Number.parseInt(import.meta.env.VITE_ADMIN_INCIDENT_REPORT_COOLDOWN_SECONDS ?? "", 10);
  if (!Number.isFinite(rawValue)) {
    return DEFAULT_INCIDENT_REPORT_COOLDOWN_SECONDS;
  }

  return Math.min(3600, Math.max(10, rawValue));
}

function readCoreAdminApiToken(): string | null {
  const rawToken = (import.meta.env.VITE_CORE_ADMIN_API_TOKEN ?? "").trim();
  if (rawToken.length === 0) {
    return null;
  }
  return rawToken;
}

export function buildBearerAuthorizationHeader(token: string | null | undefined): string | undefined {
  const normalizedToken = token?.trim();
  if (!normalizedToken) {
    return undefined;
  }
  return `Bearer ${normalizedToken}`;
}

export const appConfig = {
  apiMode: "remote" as ApiMode,
  coreApiBaseUrl: import.meta.env.VITE_CORE_API_BASE_URL ?? DEFAULT_CORE_API_BASE_URL,
  storefrontBaseUrl: import.meta.env.VITE_STOREFRONT_BASE_URL ?? DEFAULT_STOREFRONT_BASE_URL,
  coreAdminApiToken: readCoreAdminApiToken(),
  autoRefreshSeconds: readAutoRefreshSeconds(),
  defaultCurrencyCode: readDefaultCurrencyCode(),
  incidentReportCooldownSeconds: readIncidentReportCooldownSeconds(),
};
