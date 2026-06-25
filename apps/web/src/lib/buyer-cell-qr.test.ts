import { describe, expect, it } from "vitest";

import {
  buildBuyerCellQrFileName,
  buildBuyerCellQrPrintHtml,
  buildBuyerCellQrTarget,
  buildBuyerLockerQrSheetPrintHtml,
  buyerCellQrModeDescription,
  formatBuyerCellLabel,
} from "./buyer-cell-qr";

describe("buyer-cell-qr", () => {
  it("formats buyer cell labels with zero padding", () => {
    expect(formatBuyerCellLabel(1)).toBe("C01");
    expect(formatBuyerCellLabel(24)).toBe("C24");
  });

  it("builds a storefront deep-link when storefront base url is configured", () => {
    const target = buildBuyerCellQrTarget({
      cellNumber: 7,
      lockerId: "locker-uuid-7",
      storefrontBaseUrl: "https://storefront.example",
      coreApiBaseUrl: "https://core.example",
    });

    expect(target.mode).toBe("storefront");
    expect(target.cellLabel).toBe("C07");
    expect(target.url).toBe("https://storefront.example/product?cell_id=C07&locker_id=locker-uuid-7");
  });

  it("falls back to the core storefront api when public storefront url is missing", () => {
    const target = buildBuyerCellQrTarget({
      cellNumber: 3,
      lockerId: "locker-uuid-3",
      storefrontBaseUrl: "   ",
      coreApiBaseUrl: "http://192.168.31.125:8080",
    });

    expect(target.mode).toBe("core_api_fallback");
    expect(target.url).toBe("http://192.168.31.125:8080/api/v2/storefront/cells/C03?locker_id=locker-uuid-3");
  });

  it("describes fallback mode for operators", () => {
    expect(buyerCellQrModeDescription("core_api_fallback")).toContain("VITE_STOREFRONT_BASE_URL");
  });

  it("builds a deterministic file name for cell qr export", () => {
    expect(buildBuyerCellQrFileName("LKR-001", "C01")).toBe("buyer-cell-qr-LKR-001-C01.svg");
  });

  it("builds printable html for a single cell qr", () => {
    const html = buildBuyerCellQrPrintHtml({
      lockerRef: "LKR-001",
      cellLabel: "C01",
      qrSvgMarkup: "<svg viewBox='0 0 1 1'></svg>",
      targetUrl: "https://storefront.example/?cell_id=C01&locker_id=locker-001",
    });

    expect(html).toContain("QR-код ячейки для покупателя");
    expect(html).toContain("LKR-001");
    expect(html).toContain("C01");
  });

  it("builds printable html for a full locker qr sheet", () => {
    const html = buildBuyerLockerQrSheetPrintHtml({
      lockerRef: "LKR-001",
      lockerAddress: "Москва, Тверская, 7",
      mode: "storefront",
      items: [
        {
          cellLabel: "C01",
          qrSvgMarkup: "<svg viewBox='0 0 1 1'></svg>",
          targetUrl: "https://storefront.example/?cell_id=C01&locker_id=locker-001",
        },
        {
          cellLabel: "C02",
          qrSvgMarkup: "<svg viewBox='0 0 1 1'></svg>",
          targetUrl: "https://storefront.example/?cell_id=C02&locker_id=locker-001",
        },
      ],
    });

    expect(html).toContain("QR-коды ячеек · LKR-001");
    expect(html).toContain("Москва, Тверская, 7");
    expect(html).toContain("C01");
    expect(html).toContain("C02");
  });
});
