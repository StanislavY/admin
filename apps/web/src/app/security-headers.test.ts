import { describe, expect, it } from "vitest";
import { buildAdminCsp, buildAdminSecurityHeaders } from "./security-headers";

describe("admin security headers", () => {
  it("builds strict production headers with DENY frame policy", () => {
    const headers = buildAdminSecurityHeaders({
      nodeEnv: "production",
      coreApiBaseUrl: "https://core.example/api/v2"
    });

    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Cross-Origin-Opener-Policy"]).toBe("same-origin-allow-popups");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy"]).toContain("connect-src 'self' https://core.example wss://core.example");
    expect(headers["Content-Security-Policy"]).toContain("img-src 'self' data: blob: https: https://core.example");
    expect(headers["Content-Security-Policy"]).not.toContain(" ws:");
    expect(headers["Content-Security-Policy"]).not.toContain(" wss:;");
  });

  it("keeps development allowances for local frame and websocket sources", () => {
    const csp = buildAdminCsp({
      nodeEnv: "development",
      coreApiBaseUrl: "http://192.168.31.125:8080/api/v2"
    });

    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    expect(csp).toContain("connect-src 'self' http://192.168.31.125:8080 ws://192.168.31.125:8080 ws: wss:");
    expect(csp).toContain("img-src 'self' data: blob: https: http://192.168.31.125:8080");
    expect(csp).toContain("frame-ancestors 'self' http://localhost:3100 http://127.0.0.1:3100");
  });

  it("omits COOP header in development for untrusted LAN http origins", () => {
    const headers = buildAdminSecurityHeaders({
      nodeEnv: "development",
      coreApiBaseUrl: "http://192.168.31.125:8080/api/v2"
    });

    expect(headers["Cross-Origin-Opener-Policy"]).toBeUndefined();
  });

  it("supports explicit frame ancestors and omits DENY when embedding is allowed", () => {
    const headers = buildAdminSecurityHeaders({
      nodeEnv: "production",
      frameAncestors: "'self' https://ops.example"
    });

    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'self' https://ops.example");
    expect(headers["X-Frame-Options"]).toBeUndefined();
  });
});
