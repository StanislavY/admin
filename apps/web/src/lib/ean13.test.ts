import { describe, expect, it } from "vitest";
import {
  buildEan13Svg,
  calculateEan13CheckDigit,
  extractValidEan13,
  isValidEan13,
  normalizeEan13OrNull,
} from "./ean13";

describe("ean13 utils", () => {
  it("validates checksum", () => {
    expect(calculateEan13CheckDigit("590123412345")).toBe(7);
    expect(isValidEan13("5901234123457")).toBe(true);
    expect(isValidEan13("5901234123456")).toBe(false);
  });

  it("normalizes and extracts valid EAN-13", () => {
    expect(normalizeEan13OrNull(" 5901234123457 ")).toBe("5901234123457");
    expect(normalizeEan13OrNull("")).toBeNull();
    expect(normalizeEan13OrNull("5901234123456")).toBeNull();
    expect(extractValidEan13("ean13: 5901234123457")).toBe("5901234123457");
    expect(extractValidEan13("barcode=5901234123456")).toBeNull();
  });

  it("builds svg", () => {
    const svg = buildEan13Svg("5901234123457");
    expect(svg).toContain("<svg");
    expect(svg).toContain("EAN-13 5901234123457");
    expect(svg).toContain("<rect");
  });
});
