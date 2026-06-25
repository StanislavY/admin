export type QueryValue = string | number | boolean | undefined;

export function buildQueryString<TParams extends object>(params: TParams): URLSearchParams {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params) as Array<[string, QueryValue]>) {
    if (value === undefined || value === "") {
      continue;
    }

    query.set(key, String(value));
  }

  return query;
}

export function randomIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  const random = Math.floor(Math.random() * 1_000_000_000);
  return `idem-${Date.now()}-${random}`;
}
