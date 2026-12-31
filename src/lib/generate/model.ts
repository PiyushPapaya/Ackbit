import { parseBits } from "@/lib/generate/hex";
import { sanitizeIdent } from "@/lib/generate/sanitize";
import type { Field, Register, RegisterMap } from "@/lib/schema/registerMap";

export function widthOf(map: RegisterMap, r: Register): number {
  return r.width_bits ?? map.device.word_size_bits;
}

export function fieldWidth(f: Field): number {
  const { hi, lo } = parseBits(f.bits);
  return hi - lo + 1;
}

export const canRead = (a: Register["access"]) => a !== "WO";
export const canWrite = (a: Register["access"]) => a === "RW" || a === "WO" || a === "W1C";

/**
 * A field can be changed on its own only by reading the register, changing the bits and writing it
 * back. That is unsafe if a neighbour cannot be read back.
 */
export function canModify(r: Register): boolean {
  return r.access === "RW" && r.fields.every((f) => f.access !== "WO");
}

/** Reading the register has the side effect of clearing flags. */
export const readClears = (r: Register) => r.access === "RC" || r.fields.some((f) => f.access === "RC");

export const canSet = (r: Register, f: Field) => canModify(r) && f.access === "RW";
export const canClear = (r: Register, f: Field) => canModify(r) && f.access === "W1C";

/** Lower-case C name of a register or of a field within it. */
export function cName(r: Register, f?: Field): string {
  return sanitizeIdent(f ? `${r.name}_${f.name}` : r.name).toLowerCase();
}

/** Every macro and enum constant the header defines, without the device prefix. */
export function macroNames(r: Register): string[] {
  const names = [cName(r)];
  for (const f of r.fields) {
    const base = cName(r, f);
    names.push(`${base}_mask`, `${base}_shift`);
    for (const e of f.enums ?? []) names.push(`${base}_${sanitizeIdent(e.name).toLowerCase()}`);
  }
  return names;
}
