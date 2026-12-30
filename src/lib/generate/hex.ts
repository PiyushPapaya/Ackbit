export function parseBits(bits: string): { hi: number; lo: number } {
  const [a, b = a] = bits.split(":").map((n) => parseInt(n, 10));
  return { hi: Math.max(a, b), lo: Math.min(a, b) };
}

export function shiftFor(bits: string): number {
  return parseBits(bits).lo;
}

/** Largest value that fits in n bits. Plain arithmetic, because JS bit operators are signed 32-bit. */
export function maxValue(n: number): number {
  return 2 ** n - 1;
}

export function toHex(value: number, digits = 2): string {
  return "0x" + value.toString(16).toUpperCase().padStart(digits, "0");
}

export function maskFor(bits: string): string {
  const { hi, lo } = parseBits(bits);
  return toHex(maxValue(hi - lo + 1) * 2 ** lo, Math.max(2, Math.ceil((hi + 1) / 4)));
}

/** Reads the number formats datasheets use: 0x1F, 0b101, 101b, 12. Returns null for anything else. */
export function parseNumber(s: string): number | null {
  const t = s.trim().toLowerCase();
  if (/^0x[0-9a-f]+$/.test(t)) return parseInt(t.slice(2), 16);
  if (/^0b[01]+$/.test(t)) return parseInt(t.slice(2), 2);
  if (/^[01]+b$/.test(t)) return parseInt(t.slice(0, -1), 2);
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  return null;
}
