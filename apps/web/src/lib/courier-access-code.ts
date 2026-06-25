export const COURIER_ACCESS_CODE_PREFIX = "courier_code:";
const COURIER_ACCESS_CODE_PATTERN = /^courier_code:[A-Za-z0-9._:-]+$/;

function randomHexToken(bytesLength = 10): string {
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(bytesLength);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  }

  return Array.from({ length: bytesLength * 2 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

export function normalizeCourierAccessCode(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

export function isCompatibleCourierAccessCode(value: string | null | undefined): boolean {
  const normalized = normalizeCourierAccessCode(value);
  return normalized.length > 0 && COURIER_ACCESS_CODE_PATTERN.test(normalized);
}

export function generateCourierAccessCode(): string {
  return `${COURIER_ACCESS_CODE_PREFIX}session:${randomHexToken()}`;
}
