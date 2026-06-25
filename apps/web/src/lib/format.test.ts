import { describe, expect, it, vi } from "vitest";
import { formatDateTime, formatMoneyMinor, formatSlaDelta, minutesUntil } from "./format";

describe("formatDateTime", () => {
  it("returns source value for invalid date", () => {
    expect(formatDateTime("not-a-date")).toBe("not-a-date");
  });
});

describe("minutesUntil", () => {
  it("returns rounded minute difference", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-25T10:00:00Z"));

    expect(minutesUntil("2026-02-25T10:30:10Z")).toBe(30);
    expect(minutesUntil("2026-02-25T09:29:50Z")).toBe(-30);

    vi.useRealTimers();
  });
});

describe("formatSlaDelta", () => {
  it("formats future and overdue SLA states", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-25T10:00:00Z"));

    expect(formatSlaDelta("2026-02-25T10:15:00Z")).toBe("До SLA 15 мин");
    expect(formatSlaDelta("2026-02-25T09:45:00Z")).toBe("Просрочено на 15 мин");

    vi.useRealTimers();
  });
});

describe("formatMoneyMinor", () => {
  it("formats supported currency", () => {
    expect(formatMoneyMinor(12345, "rub")).toContain("123");
  });

  it("falls back for unsupported currency", () => {
    expect(formatMoneyMinor(12345, "ZZ")).toBe("123.45 ZZ");
  });
});
