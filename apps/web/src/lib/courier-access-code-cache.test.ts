import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgetRememberedCourierAccessCode,
  readRememberedCourierAccessCode,
  readRememberedCourierAccessCodeState,
  rememberCourierAccessCode,
} from "@/lib/courier-access-code-cache";

function createStorage(): Storage {
  const data = new Map<string, string>();

  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("courier-access-code-cache", () => {
  it("remembers and reads compatible access codes from session storage", () => {
    vi.stubGlobal("window", { sessionStorage: createStorage() });

    rememberCourierAccessCode("courier-1", "courier_code:session:start", {
      updatedAt: "2026-03-15T14:00:00Z",
    });

    expect(
      readRememberedCourierAccessCode("courier-1", {
        expectedUpdatedAt: "2026-03-15T14:00:00Z",
      }),
    ).toBe("courier_code:session:start");
  });

  it("ignores incompatible access codes", () => {
    vi.stubGlobal("window", { sessionStorage: createStorage() });

    rememberCourierAccessCode("courier-1", "plain-code");

    expect(readRememberedCourierAccessCode("courier-1")).toBe("");
  });

  it("forgets remembered access codes", () => {
    vi.stubGlobal("window", { sessionStorage: createStorage() });

    rememberCourierAccessCode("courier-1", "courier_code:session:start");
    forgetRememberedCourierAccessCode("courier-1");

    expect(readRememberedCourierAccessCode("courier-1")).toBe("");
  });

  it("drops a remembered code when courier card version no longer matches", () => {
    vi.stubGlobal("window", { sessionStorage: createStorage() });

    rememberCourierAccessCode("courier-1", "courier_code:session:start", {
      updatedAt: "2026-03-15T14:00:00Z",
    });

    expect(
      readRememberedCourierAccessCodeState("courier-1", {
        expectedUpdatedAt: "2026-03-15T14:05:00Z",
      }),
    ).toEqual({
      accessCode: "",
      stale: true,
    });
    expect(readRememberedCourierAccessCode("courier-1")).toBe("");
  });

  it("treats legacy cache entries without version metadata as stale when courier changed", () => {
    const sessionStorage = createStorage();
    sessionStorage.setItem(
      "postamat:admin-web:courier-access-code-cache",
      JSON.stringify({
        "courier-1": "courier_code:session:legacy",
      }),
    );
    vi.stubGlobal("window", { sessionStorage });

    expect(
      readRememberedCourierAccessCodeState("courier-1", {
        expectedUpdatedAt: "2026-03-15T15:00:00Z",
      }),
    ).toEqual({
      accessCode: "",
      stale: true,
    });
  });
});
