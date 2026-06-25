import { describe, expect, it } from "vitest";
import {
  COURIER_ACCESS_CODE_PREFIX,
  generateCourierAccessCode,
  isCompatibleCourierAccessCode,
  normalizeCourierAccessCode,
} from "./courier-access-code";

describe("courier-access-code", () => {
  it("normalizes access code by trimming whitespace", () => {
    expect(normalizeCourierAccessCode("  courier_code:session:abc123  ")).toBe("courier_code:session:abc123");
    expect(normalizeCourierAccessCode("   ")).toBe("");
  });

  it("recognizes simulator-compatible courier access codes", () => {
    expect(isCompatibleCourierAccessCode("courier_code:session:start")).toBe(true);
    expect(isCompatibleCourierAccessCode("courier_code:session:abc-123_DEF")).toBe(true);
    expect(isCompatibleCourierAccessCode("plain-code")).toBe(false);
    expect(isCompatibleCourierAccessCode("courier invalid")).toBe(false);
  });

  it("generates a simulator-compatible access code", () => {
    const accessCode = generateCourierAccessCode();

    expect(accessCode.startsWith(COURIER_ACCESS_CODE_PREFIX)).toBe(true);
    expect(isCompatibleCourierAccessCode(accessCode)).toBe(true);
  });
});
