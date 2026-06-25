import { describe, expect, it } from "vitest";
import {
  clampTimelineEntryNumber,
  getTimelineFilmFrame,
  normalizeTimelineEntryNumber,
} from "./timeline-film";

describe("normalizeTimelineEntryNumber", () => {
  it("parses positive numeric strings", () => {
    expect(normalizeTimelineEntryNumber("1")).toBe(1);
    expect(normalizeTimelineEntryNumber("12")).toBe(12);
  });

  it("rejects empty, zero and non-numeric values", () => {
    expect(normalizeTimelineEntryNumber("")).toBeNull();
    expect(normalizeTimelineEntryNumber("0")).toBeNull();
    expect(normalizeTimelineEntryNumber("-2")).toBeNull();
    expect(normalizeTimelineEntryNumber("abc")).toBeNull();
  });
});

describe("clampTimelineEntryNumber", () => {
  it("clamps entry number into available range", () => {
    expect(clampTimelineEntryNumber(1, 5)).toBe(1);
    expect(clampTimelineEntryNumber(9, 5)).toBe(5);
    expect(clampTimelineEntryNumber(-1, 5)).toBe(1);
  });

  it("returns null when timeline is empty", () => {
    expect(clampTimelineEntryNumber(1, 0)).toBeNull();
  });
});

describe("getTimelineFilmFrame", () => {
  it("returns navigation counters for the newest record", () => {
    expect(getTimelineFilmFrame(7, 1)).toEqual({
      total: 7,
      currentNumber: 1,
      currentIndex: 0,
      backCount: 6,
      forwardCount: 0,
      canGoBack: true,
      canGoForward: false,
    });
  });

  it("returns navigation counters for a middle record", () => {
    expect(getTimelineFilmFrame(7, 4)).toEqual({
      total: 7,
      currentNumber: 4,
      currentIndex: 3,
      backCount: 3,
      forwardCount: 3,
      canGoBack: true,
      canGoForward: true,
    });
  });

  it("returns null for empty timeline", () => {
    expect(getTimelineFilmFrame(0, 1)).toBeNull();
  });
});
