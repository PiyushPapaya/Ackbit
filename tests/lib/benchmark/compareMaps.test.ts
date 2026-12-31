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
  it("ignores a bit range behind a field name", () => {
    const truth = EXAMPLES.find((m) => m.device.name === "PCA9685")!;
    const got = structuredClone(truth);
    for (const r of got.registers) for (const f of r.fields) f.name = f.name.replace(/\[.*/, "");
    const s = compareMaps(truth, got);
    expect(s.field_name.right).toBe(s.field_name.total);
  });
  it("does not call reserved bits or a field for the whole register invented", () => {
    const truth = EXAMPLES.find((m) => m.device.name === "VEML7700")!;
    const got = structuredClone(truth);
    const field = { access: "RW" as const, reset: "0", description: "", edited: false };
    got.registers[0].fields.push({ ...field, name: "Reserved_15_13", bits: "15:13" });
    got.registers[1].fields.push({ ...field, name: "ALS_WH", bits: "15:0" });
    expect(compareMaps(truth, got).extra_fields).toBe(0);
    got.registers[0].fields.push({ ...field, name: "FAST", bits: "10" });
    expect(compareMaps(truth, got).extra_fields).toBe(1);
  });
});
