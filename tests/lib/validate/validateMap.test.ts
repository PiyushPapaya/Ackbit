import { describe, it, expect } from "vitest";
import { validateMap } from "@/lib/validate/validateMap";
import { RegisterMapSchema } from "@/lib/schema/registerMap";

const field = (name: string, bits: string, extra = {}) => ({ name, bits, access: "RW", reset: "0", ...extra });
const reg = (name: string, address: string, extra = {}) =>
  ({ name, address, access: "RW", reset_value: "0x00", source: { page: 1 }, fields: [] as unknown[], ...extra });
const check = (registers: unknown[], device = {}, init_steps: unknown[] = []) =>
  validateMap(RegisterMapSchema.parse({ device: { name: "X", bus: "I2C", ...device }, registers, init_steps }))
    .map((i) => `${i.severity}: ${i.message}`).join("\n");

describe("validateMap", () => {
  it("accepts a clean map", () => {
    expect(check([reg("A", "0x00", { fields: [field("LO", "3:0"), field("HI", "7:4")] })])).toBe("");
  });
  it.each([
    ["overlapping fields", [reg("A", "0x00", { fields: [field("P", "3:0"), field("Q", "4:3")] })], /error: Q overlaps P/],
    ["duplicate addresses", [reg("A", "0x00"), reg("B", "0x0")], /error: B and A share address/],
    ["read/write pair on one address", [reg("A", "0x00", { access: "RO" }), reg("B", "0x00", { access: "WO" })], /warning: B and A share/],
    ["field wider than the register", [reg("A", "0x00", { fields: [field("P", "8")] })], /error: P \[8\] does not fit/],
    ["reset too large", [reg("A", "0x00", { reset_value: "0x100" })], /error: Reset value 0x100/],
    ["field reset too large", [reg("A", "0x00", { fields: [field("P", "1:0", { reset: "0x4" })] })], /error: Reset 0x4/],
    ["field reset that contradicts the register", [reg("A", "0x00", { reset_value: "0x01", fields: [field("P", "0")] })], /warning: Reset 0 of P/],
    ["enum value too large", [reg("A", "0x00", { fields: [field("P", "0", { enums: [{ value: "0x2", name: "z" }] })] })], /error: Value 0x2/],
    ["reversed bits", [reg("A", "0x00", { fields: [field("P", "0:7")] })], /warning: P has reversed bits/],
    ["same C name", [reg("A B", "0x00"), reg("A-B", "0x01")], /error: A-B and A B produce the same C name A_B/],
    ["writable field in a read-only register", [reg("A", "0x00", { access: "RO", fields: [field("P", "0")] })], /error: P is RW but A is RO/],
  ])("reports %s", (_name, registers, expected) => {
    expect(check(registers)).toMatch(expected);
  });
  it("asks for the byte order of multi-byte registers", () => {
    expect(check([reg("A", "0x00")], { word_size_bits: 16 })).toMatch(/Choose the byte order/);
    expect(check([reg("A", "0x00")], { word_size_bits: 16, byte_order: "big" })).toBe("");
  });
  it.each([
    [{ op: "write", register: "NOPE", value: "0x1" }, /not in the map/],
    [{ op: "write", register: "RO", value: "0x1" }, /not writable/],
    [{ op: "write", register: "A", value: "0x100" }, /does not fit/],
    [{ op: "update", register: "A", field: "Q", value: "0x1" }, /no field Q/],
    [{ op: "update", register: "A", field: "P", value: "0x2" }, /does not fit/],
    [{ op: "update", register: "MIX", field: "P", value: "0x1" }, /cannot be changed on its own/],
    [{ op: "poll", register: "W", value: "0x1", timeout_ms: 10 }, /cannot be read/],
    [{ op: "delay", ms: 0 }, /Delay must be/],
  ])("rejects init step %o", (step, expected) => {
    const regs = [
      reg("A", "0x00", { fields: [field("P", "0")] }), reg("RO", "0x01", { access: "RO" }), reg("W", "0x02", { access: "WO" }),
      reg("MIX", "0x03", { fields: [field("P", "0"), field("F", "1", { access: "WO" })] }),
    ];
    expect(check(regs, {}, [step])).toMatch(expected);
  });
});
