import QRCode from "qrcode";

const QR_CODE_OPTIONS = {
  errorCorrectionLevel: "M" as const,
  margin: 1,
  color: {
    dark: "#0f172a",
    light: "#ffffff",
  },
};

export function normalizeQrPayload(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

export async function buildQrCodeSvg(payload: string): Promise<string> {
  const normalized = normalizeQrPayload(payload);
  if (!normalized) {
    throw new Error("QR payload is required.");
  }

  return QRCode.toString(normalized, {
    ...QR_CODE_OPTIONS,
    type: "svg",
  });
}

export function buildSvgDataUrl(svgMarkup: string): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svgMarkup)}`;
}
