import { parseBits, parseNumber } from "@/lib/generate/hex";
import { widthOf } from "@/lib/generate/model";
import type { RegisterMap } from "@/lib/schema/registerMap";

export const SCORES = ["register", "register_name", "register_access", "register_reset", "field", "field_name", "field_access", "field_reset"] as const;
export type Score = Record<(typeof SCORES)[number], { right: number; total: number }> & { extra_registers: number; extra_fields: number };

/** Datasheets write MUX[2:0] and MUX for the same field. */
const plain = (s: string) => s.replace(/\[[\d:]+\]$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const position = (bits: string) => { const { hi, lo } = parseBits(bits); return `${hi}:${lo}`; };

/** Scores an extraction against a map a person has checked. Registers match by address, fields by bit position. */
export function compareMaps(truth: RegisterMap, got: RegisterMap): Score {
  const none = () => ({ right: 0, total: 0 });
  const s: Score = {
    register: none(), register_name: none(), register_access: none(), register_reset: none(),
    field: none(), field_name: none(), field_access: none(), field_reset: none(),
    extra_registers: 0, extra_fields: 0,
  };
  const count = (key: (typeof SCORES)[number], right: boolean) => { s[key].total++; if (right) s[key].right++; };

  // Several registers may share an address (read and write side), so each match is used once.
  const left = [...got.registers];
  for (const t of truth.registers) {
    const same = left.filter((r) => parseNumber(r.address) === parseNumber(t.address));
    const g = same.find((r) => plain(r.name) === plain(t.name)) ?? same[0];
    if (g) left.splice(left.indexOf(g), 1);
    // A missing register also counts as wrong for everything inside it.
    count("register", !!g);
    count("register_name", !!g && plain(g.name) === plain(t.name));
    count("register_access", g?.access === t.access);
    count("register_reset", !!g && (t.reset_value === null ? g.reset_value === null
      : g.reset_value !== null && parseNumber(g.reset_value) === parseNumber(t.reset_value)));

    const fields = [...(g?.fields ?? [])];
    for (const tf of t.fields) {
      const at = fields.findIndex((f) => position(f.bits) === position(tf.bits));
      const [gf] = at >= 0 ? fields.splice(at, 1) : [];
      count("field", !!gf);
      count("field_name", !!gf && plain(gf.name) === plain(tf.name));
      count("field_access", gf?.access === tf.access);
      count("field_reset", !!gf && parseNumber(gf.reset) === parseNumber(tf.reset));
    }
    // Reserved bits and one field for a whole register are a matter of style, not invented.
    const whole = t.fields.length === 0 ? `${widthOf(truth, t) - 1}:0` : null;
    s.extra_fields += fields.filter((f) => !/reserved|unused|unimplemented/i.test(f.name) && position(f.bits) !== whole).length;
  }
  s.extra_registers = left.length;
  return s;
}
