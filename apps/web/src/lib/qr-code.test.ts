import { describe, expect, it } from "vitest";
import { buildQrCodeSvg, buildSvgDataUrl, normalizeQrPayload } from "./qr-code";

describe("qr-code", () => {
  it("normalizes payload by trimming whitespace", () => {
    expect(normalizeQrPayload("  courier-access-123  ")).toBe("courier-access-123");
    expect(normalizeQrPayload("   ")).toBe("");
  });

  it("builds an svg document for a non-empty payload", async () => {
    const svg = await buildQrCodeSvg("courier-access-123");

    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg).toContain("<path");
  });

  it("encodes svg markup as a data url", () => {
    const dataUrl = buildSvgDataUrl("<svg viewBox='0 0 1 1'></svg>");

    expect(dataUrl.startsWith("data:image/svg+xml;charset=UTF-8,")).toBe(true);
    expect(dataUrl).toContain("%3Csvg");
  });
});
