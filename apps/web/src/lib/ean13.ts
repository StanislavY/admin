const EAN13_PATTERN = /^\d{13}$/;

const LEFT_PARITY_MAP: Record<string, string> = {
  "0": "LLLLLL",
  "1": "LLGLGG",
  "2": "LLGGLG",
  "3": "LLGGGL",
  "4": "LGLLGG",
  "5": "LGGLLG",
  "6": "LGGGLL",
  "7": "LGLGLG",
  "8": "LGLGGL",
  "9": "LGGLGL",
};

const L_DIGITS: Record<string, string> = {
  "0": "0001101",
  "1": "0011001",
  "2": "0010011",
  "3": "0111101",
  "4": "0100011",
  "5": "0110001",
  "6": "0101111",
  "7": "0111011",
  "8": "0110111",
  "9": "0001011",
};

const G_DIGITS: Record<string, string> = {
  "0": "0100111",
  "1": "0110011",
  "2": "0011011",
  "3": "0100001",
  "4": "0011101",
  "5": "0111001",
  "6": "0000101",
  "7": "0010001",
  "8": "0001001",
  "9": "0010111",
};

const R_DIGITS: Record<string, string> = {
  "0": "1110010",
  "1": "1100110",
  "2": "1101100",
  "3": "1000010",
  "4": "1011100",
  "5": "1001110",
  "6": "1010000",
  "7": "1000100",
  "8": "1001000",
  "9": "1110100",
};

export function calculateEan13CheckDigit(code12: string): number {
  if (!/^\d{12}$/.test(code12)) {
    throw new Error("EAN-13 base must contain exactly 12 digits.");
  }

  let sum = 0;
  for (let index = 0; index < code12.length; index += 1) {
    const digit = Number(code12[index]);
    sum += index % 2 === 0 ? digit : digit * 3;
  }

  return (10 - (sum % 10)) % 10;
}

export function isValidEan13(value: string): boolean {
  if (!EAN13_PATTERN.test(value)) {
    return false;
  }

  const expectedCheckDigit = calculateEan13CheckDigit(value.slice(0, 12));
  return expectedCheckDigit === Number(value[12]);
}

export function normalizeEan13OrNull(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? "";
  if (!normalized) {
    return null;
  }
  return isValidEan13(normalized) ? normalized : null;
}

export function extractValidEan13(rawValue: string | null | undefined): string | null {
  const raw = rawValue?.trim() ?? "";
  if (!raw) {
    return null;
  }

  const direct = normalizeEan13OrNull(raw);
  if (direct) {
    return direct;
  }

  const groupedMatches = raw.match(/\d{13}/g) ?? [];
  for (const candidate of groupedMatches) {
    if (isValidEan13(candidate)) {
      return candidate;
    }
  }

  const compact = raw.replace(/\D/g, "");
  if (compact.length === 13 && isValidEan13(compact)) {
    return compact;
  }

  return null;
}

function encodeEan13Bits(barcode: string): string {
  if (!isValidEan13(barcode)) {
    throw new Error("barcode must be valid EAN-13");
  }

  const firstDigit = barcode[0];
  if (!firstDigit) {
    throw new Error("barcode must be valid EAN-13");
  }
  const leftDigits = barcode.slice(1, 7);
  const rightDigits = barcode.slice(7, 13);
  const parity = LEFT_PARITY_MAP[firstDigit];
  if (!parity) {
    throw new Error("barcode must be valid EAN-13");
  }

  let leftBits = "";
  for (let index = 0; index < leftDigits.length; index += 1) {
    const digit = leftDigits[index];
    if (!digit) {
      throw new Error("barcode must be valid EAN-13");
    }
    const parityType = parity[index];
    const encoded = parityType === "L" ? L_DIGITS[digit] : G_DIGITS[digit];
    if (!encoded) {
      throw new Error("barcode must be valid EAN-13");
    }
    leftBits += encoded;
  }

  let rightBits = "";
  for (let index = 0; index < rightDigits.length; index += 1) {
    const digit = rightDigits[index];
    if (!digit) {
      throw new Error("barcode must be valid EAN-13");
    }
    const encoded = R_DIGITS[digit];
    if (!encoded) {
      throw new Error("barcode must be valid EAN-13");
    }
    rightBits += encoded;
  }

  return `101${leftBits}01010${rightBits}101`;
}

export function buildEan13Svg(barcode: string): string {
  const bits = encodeEan13Bits(barcode);
  const quietZone = 10;
  const moduleCount = quietZone * 2 + bits.length;
  const barcodeHeight = 56;
  const guardBarHeight = 64;
  const textY = 78;

  let bars = "";
  for (let index = 0; index < bits.length; index += 1) {
    if (bits[index] !== "1") {
      continue;
    }

    const isGuard = index < 3 || (index >= 45 && index < 50) || index >= 92;
    const x = quietZone + index;
    const height = isGuard ? guardBarHeight : barcodeHeight;
    bars += `<rect x="${x}" y="0" width="1" height="${height}" fill="#0f172a"/>`;
  }

  const digitText = [
    `<text x="2" y="${textY}" font-family="monospace" font-size="9" fill="#0f172a">${barcode[0]}</text>`,
  ];

  for (let index = 1; index <= 6; index += 1) {
    const x = quietZone + 3 + (index - 1) * 7 + 3.5;
    const digit = barcode[index] ?? "";
    digitText.push(
      `<text x="${x}" y="${textY}" text-anchor="middle" font-family="monospace" font-size="9" fill="#0f172a">${digit}</text>`,
    );
  }

  for (let index = 7; index <= 12; index += 1) {
    const x = quietZone + 50 + (index - 7) * 7 + 3.5;
    const digit = barcode[index] ?? "";
    digitText.push(
      `<text x="${x}" y="${textY}" text-anchor="middle" font-family="monospace" font-size="9" fill="#0f172a">${digit}</text>`,
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${moduleCount}" height="84" viewBox="0 0 ${moduleCount} 84" role="img" aria-label="EAN-13 ${barcode}">`,
    `<rect x="0" y="0" width="${moduleCount}" height="84" fill="#ffffff"/>`,
    bars,
    digitText.join(""),
    `</svg>`,
  ].join("");
}

export function buildEan13SvgDataUrl(barcode: string): string {
  const svg = buildEan13Svg(barcode);
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
