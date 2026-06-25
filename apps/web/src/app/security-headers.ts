export interface AdminSecurityHeadersOptions {
  nodeEnv?: string | null;
  coreApiBaseUrl?: string | null;
  frameAncestors?: string | null;
}

function isProductionEnvironment(nodeEnv: string | null | undefined): boolean {
  return (nodeEnv ?? "development") === "production";
}

function normalizeOrigin(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  if (!normalized) {
    return null;
  }

  try {
    return new URL(normalized).origin;
  } catch {
    return null;
  }
}

function normalizeWebsocketOrigin(value: string | null | undefined): string | null {
  const origin = normalizeOrigin(value);
  if (!origin) {
    return null;
  }
  return origin.replace(/^http:/, "ws:").replace(/^https:/, "wss:");
}

function resolveFrameAncestors(options: AdminSecurityHeadersOptions): string {
  const explicitValue = options.frameAncestors?.trim();
  if (explicitValue) {
    return explicitValue;
  }

  if (!isProductionEnvironment(options.nodeEnv)) {
    return "'self' http://localhost:3100 http://127.0.0.1:3100";
  }

  return "'none'";
}

export function buildAdminCsp(options: AdminSecurityHeadersOptions = {}): string {
  const isProduction = isProductionEnvironment(options.nodeEnv);
  const apiOrigin = normalizeOrigin(options.coreApiBaseUrl);
  const websocketOrigin = normalizeWebsocketOrigin(options.coreApiBaseUrl);
  const frameAncestors = resolveFrameAncestors(options);
  const connectSrc = ["'self'", apiOrigin, websocketOrigin, isProduction ? null : "ws:", isProduction ? null : "wss:"]
    .filter((item): item is string => Boolean(item))
    .join(" ");
  const imgSrc = ["'self'", "data:", "blob:", "https:", apiOrigin]
    .filter((item): item is string => Boolean(item))
    .join(" ");
  const scriptSrc = isProduction ? "'self'" : "'self' 'unsafe-inline' 'unsafe-eval'";

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc}`,
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'"
  ].join("; ");
}

export function buildAdminSecurityHeaders(options: AdminSecurityHeadersOptions = {}): Record<string, string> {
  const frameAncestors = resolveFrameAncestors(options);
  const headers: Record<string, string> = {
    "Content-Security-Policy": buildAdminCsp(options),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };

  if (isProductionEnvironment(options.nodeEnv)) {
    headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups";
  }

  if (frameAncestors === "'none'") {
    headers["X-Frame-Options"] = "DENY";
  }

  return headers;
}
