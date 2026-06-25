import { isCompatibleCourierAccessCode, normalizeCourierAccessCode } from "@/lib/courier-access-code";

const STORAGE_KEY = "postamat:admin-web:courier-access-code-cache";

type CacheEntry = {
  access_code: string;
  updated_at?: string;
};

type CacheShape = Record<string, CacheEntry>;

export type RememberedCourierAccessCodeReadResult = {
  accessCode: string;
  stale: boolean;
};

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function normalizeCacheEntry(value: unknown): CacheEntry | null {
  if (typeof value === "string") {
    const normalizedAccessCode = normalizeCourierAccessCode(value);
    if (!isCompatibleCourierAccessCode(normalizedAccessCode)) {
      return null;
    }
    return { access_code: normalizedAccessCode };
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const rawEntry = value as { access_code?: unknown; updated_at?: unknown };
  const normalizedAccessCode = normalizeCourierAccessCode(rawEntry.access_code as string | null | undefined);
  if (!isCompatibleCourierAccessCode(normalizedAccessCode)) {
    return null;
  }

  return {
    access_code: normalizedAccessCode,
    updated_at: typeof rawEntry.updated_at === "string" && rawEntry.updated_at.trim() ? rawEntry.updated_at.trim() : undefined,
  };
}

function readCache(): CacheShape {
  const storage = getSessionStorage();
  if (!storage) {
    return {};
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }

    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .map(([key, value]) => {
          if (typeof key !== "string") {
            return null;
          }

          const normalizedEntry = normalizeCacheEntry(value);
          return normalizedEntry ? ([key, normalizedEntry] as const) : null;
        })
        .filter((entry): entry is [string, CacheEntry] => Boolean(entry)),
    );
  } catch {
    return {};
  }
}

function writeCache(cache: CacheShape): void {
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore quota/security issues and keep the UI functional without persistent cache.
  }
}

export function rememberCourierAccessCode(
  courierId: string,
  accessCode: string,
  options?: {
    updatedAt?: string;
  },
): void {
  const normalizedCourierId = courierId.trim();
  const normalizedAccessCode = normalizeCourierAccessCode(accessCode);
  if (!normalizedCourierId || !isCompatibleCourierAccessCode(normalizedAccessCode)) {
    return;
  }

  const cache = readCache();
  cache[normalizedCourierId] = {
    access_code: normalizedAccessCode,
    updated_at: options?.updatedAt?.trim() || undefined,
  };
  writeCache(cache);
}

export function readRememberedCourierAccessCodeState(
  courierId: string,
  options?: {
    expectedUpdatedAt?: string;
  },
): RememberedCourierAccessCodeReadResult {
  const normalizedCourierId = courierId.trim();
  if (!normalizedCourierId) {
    return { accessCode: "", stale: false };
  }

  const cache = readCache();
  const rememberedEntry = cache[normalizedCourierId];
  if (!rememberedEntry) {
    return { accessCode: "", stale: false };
  }

  const expectedUpdatedAt = options?.expectedUpdatedAt?.trim() ?? "";
  const rememberedUpdatedAt = rememberedEntry.updated_at?.trim() ?? "";
  if (expectedUpdatedAt && rememberedUpdatedAt !== expectedUpdatedAt) {
    delete cache[normalizedCourierId];
    writeCache(cache);
    return { accessCode: "", stale: true };
  }

  return { accessCode: rememberedEntry.access_code, stale: false };
}

export function readRememberedCourierAccessCode(
  courierId: string,
  options?: {
    expectedUpdatedAt?: string;
  },
): string {
  return readRememberedCourierAccessCodeState(courierId, options).accessCode;
}

export function forgetRememberedCourierAccessCode(courierId: string): void {
  const normalizedCourierId = courierId.trim();
  if (!normalizedCourierId) {
    return;
  }

  const cache = readCache();
  if (!(normalizedCourierId in cache)) {
    return;
  }

  delete cache[normalizedCourierId];
  writeCache(cache);
}
