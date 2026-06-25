export type BuyerCellQrMode = "storefront" | "core_api_fallback";

export type BuyerCellQrTarget = {
  cellLabel: string;
  lockerId: string;
  mode: BuyerCellQrMode;
  url: string;
};

type BuildBuyerCellQrTargetOptions = {
  cellNumber: number;
  lockerId: string;
  storefrontBaseUrl?: string | null;
  coreApiBaseUrl: string;
};

type BuildBuyerCellQrPrintHtmlOptions = {
  lockerRef: string;
  cellLabel: string;
  qrSvgMarkup: string;
  targetUrl: string;
};

type BuildBuyerLockerQrSheetPrintHtmlOptions = {
  lockerRef: string;
  lockerAddress?: string;
  mode: BuyerCellQrMode;
  items: Array<{
    cellLabel: string;
    qrSvgMarkup: string;
    targetUrl: string;
  }>;
};

export function formatBuyerCellLabel(cellNumber: number): string {
  if (!Number.isInteger(cellNumber) || cellNumber <= 0) {
    throw new Error("Cell number must be a positive integer.");
  }
  return `C${String(cellNumber).padStart(2, "0")}`;
}

export function buildBuyerCellQrTarget(options: BuildBuyerCellQrTargetOptions): BuyerCellQrTarget {
  const lockerId = options.lockerId.trim();
  if (!lockerId) {
    throw new Error("Locker ID is required.");
  }

  const cellLabel = formatBuyerCellLabel(options.cellNumber);
  const storefrontBaseUrl = options.storefrontBaseUrl?.trim() ?? "";

  if (storefrontBaseUrl) {
    const storefrontUrl = new URL("/product", storefrontBaseUrl);
    storefrontUrl.searchParams.set("cell_id", cellLabel);
    storefrontUrl.searchParams.set("locker_id", lockerId);
    return {
      cellLabel,
      lockerId,
      mode: "storefront",
      url: storefrontUrl.toString(),
    };
  }

  const coreUrl = new URL(`/api/v2/storefront/cells/${encodeURIComponent(cellLabel)}`, options.coreApiBaseUrl);
  coreUrl.searchParams.set("locker_id", lockerId);
  return {
    cellLabel,
    lockerId,
    mode: "core_api_fallback",
    url: coreUrl.toString(),
  };
}

export function buyerCellQrModeDescription(mode: BuyerCellQrMode): string {
  return mode === "storefront"
    ? "QR ведет на публичную витрину покупателя."
    : "QR временно ведет прямо на storefront API core. Для buyer-facing ссылки задайте VITE_STOREFRONT_BASE_URL.";
}

export function buildBuyerCellQrFileName(lockerRef: string, cellLabel: string): string {
  const normalizedLockerRef = sanitizeFileNameSegment(lockerRef) || "locker";
  const normalizedCellLabel = sanitizeFileNameSegment(cellLabel) || "cell";
  return `buyer-cell-qr-${normalizedLockerRef}-${normalizedCellLabel}.svg`;
}

export function buildBuyerCellQrPrintHtml(options: BuildBuyerCellQrPrintHtmlOptions): string {
  const lockerRef = escapeHtml(options.lockerRef);
  const cellLabel = escapeHtml(options.cellLabel);
  const targetUrl = escapeHtml(options.targetUrl);

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Печать QR-кода ячейки</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
      .wrap { max-width: 380px; margin: 0 auto; text-align: center; }
      .title { font-weight: 700; font-size: 18px; margin-bottom: 4px; }
      .meta { color: #475569; font-size: 13px; margin-bottom: 16px; }
      .code { border: 1px solid #e2e8f0; padding: 16px; border-radius: 12px; background: #ffffff; }
      .code svg { width: 100%; height: auto; display: block; }
      .cell-label { margin-top: 12px; font-size: 22px; letter-spacing: 1px; font-family: monospace; font-weight: 700; }
      .hint { margin-top: 10px; color: #475569; font-size: 12px; line-height: 1.4; }
      .target { margin-top: 8px; word-break: break-all; color: #64748b; font-size: 11px; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="title">${lockerRef}</div>
      <div class="meta">QR-код ячейки для покупателя</div>
      <div class="code">${options.qrSvgMarkup}</div>
      <div class="cell-label">${cellLabel}</div>
      <div class="hint">Отсканируйте код, чтобы открыть покупку по этой ячейке.</div>
      <div class="target">${targetUrl}</div>
    </div>
  </body>
</html>`;
}

export function buildBuyerLockerQrSheetPrintHtml(options: BuildBuyerLockerQrSheetPrintHtmlOptions): string {
  const lockerRef = escapeHtml(options.lockerRef);
  const lockerAddress = escapeHtml(options.lockerAddress?.trim() || "Адрес не указан");
  const modeDescription = escapeHtml(buyerCellQrModeDescription(options.mode));
  const cards = options.items
    .map((item) => {
      const cellLabel = escapeHtml(item.cellLabel);
      const targetUrl = escapeHtml(item.targetUrl);
      return `
        <article class="card">
          <div class="card-title">${lockerRef}</div>
          <div class="card-subtitle">Покупательский QR · ${cellLabel}</div>
          <div class="code">${item.qrSvgMarkup}</div>
          <div class="cell-label">${cellLabel}</div>
          <div class="hint">Сканируйте для открытия покупки по этой ячейке.</div>
          <div class="target">${targetUrl}</div>
        </article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Печать QR-кодов ячеек</title>
    <style>
      @page { margin: 12mm; }
      body { font-family: Arial, sans-serif; margin: 0; color: #0f172a; }
      .page { padding: 12mm; }
      .header { margin-bottom: 12px; }
      .title { font-size: 20px; font-weight: 700; }
      .meta { margin-top: 4px; color: #475569; font-size: 13px; }
      .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .card { break-inside: avoid; border: 1px solid #cbd5e1; border-radius: 14px; padding: 12px; background: #ffffff; }
      .card-title { font-size: 16px; font-weight: 700; }
      .card-subtitle { margin-top: 3px; color: #475569; font-size: 12px; }
      .code { margin-top: 10px; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; }
      .code svg { width: 100%; height: auto; display: block; }
      .cell-label { margin-top: 10px; font-size: 20px; font-weight: 700; font-family: monospace; }
      .hint { margin-top: 8px; color: #475569; font-size: 12px; }
      .target { margin-top: 8px; word-break: break-all; color: #64748b; font-size: 10px; }
    </style>
  </head>
  <body>
    <div class="page">
      <div class="header">
        <div class="title">QR-коды ячеек · ${lockerRef}</div>
        <div class="meta">${lockerAddress}</div>
        <div class="meta">${modeDescription}</div>
      </div>
      <section class="grid">${cards}</section>
    </div>
  </body>
</html>`;
}

function sanitizeFileNameSegment(value: string): string {
  return value.trim().replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
