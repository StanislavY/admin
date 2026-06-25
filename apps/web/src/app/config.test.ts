import { describe, expect, it } from "vitest";
import { buildBearerAuthorizationHeader } from "./config";

describe("app config helpers", () => {
  it("builds bearer header from token", () => {
    expect(buildBearerAuthorizationHeader("token-123")).toBe("Bearer token-123");
    expect(buildBearerAuthorizationHeader(" token-123 ")).toBe("Bearer token-123");
  });

  it("returns undefined for empty token", () => {
    expect(buildBearerAuthorizationHeader("")).toBeUndefined();
    expect(buildBearerAuthorizationHeader("   ")).toBeUndefined();
    expect(buildBearerAuthorizationHeader(undefined)).toBeUndefined();
    expect(buildBearerAuthorizationHeader(null)).toBeUndefined();
  });
});
