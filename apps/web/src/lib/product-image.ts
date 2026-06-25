export type ProductImageVariant = "original" | "thumb" | "large";

const PRODUCT_IMAGE_MEDIA_PATH_PATTERN = /^\/media\/products\/[0-9a-f]{32}$/i;

function normalizeLocalhostForDevice(url: URL): void {
  if (typeof window === "undefined") {
    return;
  }
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1") {
    url.hostname = window.location.hostname;
  }
}

export function resolveProductImageUrl(
  imageUrl: string | null | undefined,
  options: {
    coreApiBaseUrl: string;
    variant?: ProductImageVariant;
  },
): string {
  const raw = imageUrl?.trim();
  if (!raw) {
    return "";
  }
  if (raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw;
  }

  try {
    const parsed = new URL(raw, options.coreApiBaseUrl);
    normalizeLocalhostForDevice(parsed);
    if (options.variant && PRODUCT_IMAGE_MEDIA_PATH_PATTERN.test(parsed.pathname)) {
      parsed.searchParams.set("variant", options.variant);
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}
