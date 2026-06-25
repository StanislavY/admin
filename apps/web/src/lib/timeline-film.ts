export type TimelineFilmFrame = {
  total: number;
  currentNumber: number;
  currentIndex: number;
  backCount: number;
  forwardCount: number;
  canGoBack: boolean;
  canGoForward: boolean;
};

export function normalizeTimelineEntryNumber(value: string | number | null | undefined): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null;
  }

  if (typeof value !== "string" || value.trim().length === 0) {
    return null;
  }

  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsedValue = Number.parseInt(value, 10);
  return parsedValue > 0 ? parsedValue : null;
}

export function clampTimelineEntryNumber(entryNumber: number, total: number): number | null {
  if (!Number.isInteger(total) || total <= 0) {
    return null;
  }

  if (!Number.isInteger(entryNumber) || entryNumber <= 0) {
    return 1;
  }

  return Math.min(entryNumber, total);
}

export function getTimelineFilmFrame(total: number, entryNumber: number): TimelineFilmFrame | null {
  const currentNumber = clampTimelineEntryNumber(entryNumber, total);
  if (currentNumber === null) {
    return null;
  }

  return {
    total,
    currentNumber,
    currentIndex: currentNumber - 1,
    backCount: total - currentNumber,
    forwardCount: currentNumber - 1,
    canGoBack: currentNumber < total,
    canGoForward: currentNumber > 1,
  };
}
