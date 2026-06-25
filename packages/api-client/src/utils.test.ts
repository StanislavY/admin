import { afterEach, describe, expect, it, vi } from "vitest";
import { buildQueryString, randomIdempotencyKey } from "./utils";

describe("buildQueryString", () => {
  it("skips undefined and empty string values", () => {
    const query = buildQueryString({
      search: "",
      connectivity_status: undefined,
      locker_ref: "LK-01"
    });

    expect(query.toString()).toBe("locker_ref=LK-01");
  });

  it("keeps false and zero values", () => {
    const query = buildQueryString({
      is_active: false,
      page: 0
    });

    expect(query.toString()).toBe("is_active=false&page=0");
  });
});

describe("randomIdempotencyKey", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses crypto.randomUUID when available", () => {
    vi.stubGlobal("crypto", {
      randomUUID: () => "00000000-0000-4000-8000-000000000000"
    });

    expect(randomIdempotencyKey()).toBe("00000000-0000-4000-8000-000000000000");
  });

  it("falls back to deterministic timestamp-random key", () => {
    vi.stubGlobal("crypto", undefined);
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    vi.spyOn(Math, "random").mockReturnValue(0.123456789);

    expect(randomIdempotencyKey()).toBe("idem-1700000000000-123456789");
  });
});
