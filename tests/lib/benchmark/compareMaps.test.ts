import { describe, it, expect } from "vitest";
import { compareMaps, SCORES } from "@/lib/benchmark/compareMaps";
import { EXAMPLES } from "@/lib/examples";

describe("compareMaps", () => {
  it.each(EXAMPLES.map((m) => [m.device.name, m] as const))("gives %s full marks against itself", (_, m) => {
    const s = compareMaps(m, m);
    for (const k of SCORES) expect(s[k].right).toBe(s[k].total);
    expect([s.extra_registers, s.extra_fields]).toEqual([0, 0]);
  });
  it("counts wrong, missing and invented entries", () => {
    const truth = EXAMPLES[0];
    const got = structuredClone(truth);
    got.registers[1].reset_value = "0x0222";
    got.registers[1].fields[6].bits = "7:5";
    got.registers[9].address = "0x10";
    const s = compareMaps(truth, got);
    const wrong = (k: (typeof SCORES)[number]) => s[k].total - s[k].right;
    expect(wrong("register")).toBe(1);
    expect(wrong("register_reset")).toBe(2);
    expect(wrong("field")).toBe(1 + truth.registers[9].fields.length);
    expect([s.extra_registers, s.extra_fields]).toEqual([1, 1]);
  });
});
