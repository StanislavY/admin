export function formatDateTime(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function minutesUntil(iso: string): number {
  const date = new Date(iso);
  const diffMs = date.getTime() - Date.now();
  return Math.round(diffMs / 60000);
}

export function formatSlaDelta(iso: string): string {
  const mins = minutesUntil(iso);

  if (mins < 0) {
    return `Просрочено на ${Math.abs(mins)} мин`;
  }

  return `До SLA ${mins} мин`;
}

export function formatMoneyMinor(amountMinor: number, currencyCode: string): string {
  const normalizedCurrency = currencyCode.trim().toUpperCase();

  try {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: normalizedCurrency,
      minimumFractionDigits: 2,
    }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${normalizedCurrency}`;
  }
}
