import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { generateFiles } from "@/lib/generate/generateFiles";
import { EXAMPLES } from "@/lib/examples";
import { RegisterMapSchema, type RegisterMap } from "@/lib/schema/registerMap";
import { compileAndRun, hasCompiler } from "../../helpers/cc";

// CI must never skip the compile check silently.
if (process.env.CI && !hasCompiler) throw new Error("No C compiler found.");

type Access = "RW" | "RO" | "WO" | "W1C" | "RC";
const field = (name: string, bits: string, access: Access, extra = {}) => ({ name, bits, access, reset: "0", ...extra });
const reg = (name: string, address: string, access: Access, fields: unknown[] = [], extra = {}) =>
  ({ name, address, access, reset_value: "0x0", source: { page: 1 }, fields, ...extra });
const makeMap = (device: object, registers: unknown[], init_steps: unknown[] = []): RegisterMap =>
  RegisterMapSchema.parse({ device: { name: "TEST", bus: "I2C", ...device }, registers, init_steps });

/** A register file behind the HAL. mem holds bytes in bus order; every write is counted. */
const mock = (slug: string, body: string, regType = "uint8_t", delay = "") => ({
  name: "main.c",
  content: `#include "${slug}.h"
#include <stdio.h>
#include <string.h>
#define CHECK(x) do { if (!(x)) { printf("line %d: %s\\n", __LINE__, #x); return 1; } } while (0)
static uint8_t mem[65536][4];
static int fail_bus = 0;
int hal_${slug}_read(${regType} reg, uint8_t *buf, uint16_t len) { if (fail_bus) return -7; memcpy(buf, mem[reg], len); return 0; }
int hal_${slug}_write(${regType} reg, const uint8_t *buf, uint16_t len) { if (fail_bus) return -7; memcpy(mem[reg], buf, len); return 0; }
${delay}
int main(void) {
${body}
    return 0;
}
`,
});

describe.skipIf(!hasCompiler)("generated C", { timeout: 60_000 }, () => {
  it.concurrent("handles 16-bit big-endian registers and neighbours in the same register", async () => {
    const map = makeMap({ word_size_bits: 16, byte_order: "big" }, [
      reg("CONFIG", "0x01", "RW", [
        field("AVG", "6:5", "RW", { enums: [{ value: "0x0", name: "none" }, { value: "0x3", name: "64 samples" }] }),
        field("CONV", "9:7", "RW"),
        field("READY", "13", "RO"),
      ]),
    ]);
    await compileAndRun([...generateFiles(map), mock("test", `
    uint16_t v; uint8_t conv;
    CHECK(test_write_config(0x2280) == 0);
    CHECK(mem[1][0] == 0x22 && mem[1][1] == 0x80);
    CHECK(test_read_config(&v) == 0 && v == 0x2280);
    CHECK(test_set_config_avg(TEST_CONFIG_AVG_64_SAMPLES) == 0);
    CHECK(test_read_config(&v) == 0 && v == 0x22E0);
    CHECK(test_get_config_conv(&conv) == 0 && conv == 5);
    CHECK(test_set_config_conv(8) == TEST_ERR_PARAM);
    CHECK(test_read_config(&v) == 0 && v == 0x22E0);
    fail_bus = 1;
    CHECK(test_read_config(&v) == -7 && test_set_config_conv(1) == -7);`)]);
  });

  it.concurrent("handles 24- and 32-bit little-endian registers and 16-bit addresses", async () => {
    const map = makeMap({ word_size_bits: 24, byte_order: "little" }, [
      reg("DATA", "0x0100", "RW", [field("ALL", "23:0", "RW")]),
      reg("WIDE", "0x0200", "RW", [field("TOP", "31", "RW"), field("REST", "30:0", "RW")], { width_bits: 32 }),
      reg("FULL", "0x0300", "RW", [field("ALL", "31:0", "RW")], { width_bits: 32 }),
    ]);
    await compileAndRun([...generateFiles(map), mock("test", `
    uint32_t v; uint8_t top;
    CHECK(test_write_data(0x123456) == 0);
    CHECK(mem[0x100][0] == 0x56 && mem[0x100][1] == 0x34 && mem[0x100][2] == 0x12 && mem[0x100][3] == 0);
    CHECK(test_read_data(&v) == 0 && v == 0x123456);
    CHECK(test_set_wide_top(1) == 0 && test_read_wide(&v) == 0 && v == 0x80000000);
    CHECK(test_get_wide_top(&top) == 0 && top == 1);
    CHECK(test_set_full_all(0xFFFFFFFF) == 0 && test_read_full(&v) == 0 && v == 0xFFFFFFFF);`, "uint16_t")]);
  });

  it.concurrent("compiles a part name that starts with a digit", async () => {
    const map = makeMap({ name: "24LC256" }, [reg("CTRL", "0x00", "RW", [field("EN", "0", "RW")])]);
    const files = generateFiles(map);
    expect(files.map((f) => f.name)).toEqual(["chip_24lc256_regs.h", "chip_24lc256.h", "chip_24lc256.c"]);
    await compileAndRun([...files, mock("chip_24lc256", `CHECK(chip_24lc256_set_ctrl_en(1) == 0 && mem[0][0] == 1);`)]);
  });

  it.concurrent("clears only the requested write-1-to-clear flag", async () => {
    const map = makeMap({}, [
      reg("STATUS", "0x02", "RW", [field("OVF", "0", "W1C"), field("ERR", "1", "W1C"), field("EN", "7", "RW")]),
    ]);
    await compileAndRun([...generateFiles(map), mock("test", `
    mem[2][0] = 0x83;
    CHECK(test_clear_status_ovf() == 0 && mem[2][0] == 0x81);
    mem[2][0] = 0x03;
    CHECK(test_set_status_en(1) == 0 && mem[2][0] == 0x80);`)]);
  });

  it.concurrent("runs write, update, delay and poll in order and reports a timeout", async () => {
    const steps = [
      { op: "write", register: "CMD", value: "0xB6", source: { page: 9 }, note: "soft reset */" },
      { op: "delay", ms: 5 },
      { op: "update", register: "CTRL", field: "EN", value: "0x1" },
      { op: "poll", register: "STAT", field: "RDY", value: "0x1", timeout_ms: 3 },
    ].map((s) => ({ ...s, approved: true }));
    const map = makeMap({}, [
      reg("CMD", "0x7E", "WO"),
      reg("CTRL", "0x7D", "RW", [field("EN", "2", "RW")]),
      reg("STAT", "0x03", "RO", [field("RDY", "4", "RO")]),
    ], steps);
    await compileAndRun([...generateFiles(map), mock("test", `
    ready_after = 7;
    CHECK(test_init() == 0);
    CHECK(mem[0x7E][0] == 0xB6 && mem[0x7D][0] == 0x04 && waited_ms == 7);
    mem[3][0] = 0; ready_after = 0xFFFF; waited_ms = 0;
    CHECK(test_init() == TEST_ERR_TIMEOUT && waited_ms == 8);
    fail_bus = 1;
    CHECK(test_init() == -7);`, "uint8_t", `static uint32_t waited_ms = 0, ready_after = 0;
void hal_test_delay_ms(uint32_t ms) { waited_ms += ms; if (waited_ms >= ready_after) mem[3][0] = 0x10; }`)]);
  });

  it.concurrent("compiles the BMI270 fixture without init()", async () => {
    const map = RegisterMapSchema.parse(
      JSON.parse(readFileSync(path.resolve(__dirname, "../../fixtures/bmi270.map.json"), "utf8")));
    const files = generateFiles(map);
    expect(files[2].content).not.toContain("bmi270_init");
    await compileAndRun([...files, mock("bmi270", `
    uint8_t id; mem[0][0] = 0x24;
    CHECK(bmi270_read_chip_id(&id) == 0 && id == 0x24);`)]);
  });

  it.concurrent.each(EXAMPLES.map((m) => [m.device.name, m] as const))("compiles the %s example with init()", async (_n, m) => {
    const files = generateFiles({ ...m, init_steps: m.init_steps.map((s) => ({ ...s, approved: true })) });
    const slug = files[2].name.replace(".c", "");
    const delay = files[1].content.includes("delay_ms") ? `void hal_${slug}_delay_ms(uint32_t ms) { (void)ms; }` : "";
    await compileAndRun([...files, mock(slug, "", "uint8_t", delay)]);
  });
});

describe("generateFiles", () => {
  it("leaves init() out until every step is approved", () => {
    const steps = [{ op: "delay", ms: 1, approved: true }, { op: "delay", ms: 2, approved: false }];
    const map = makeMap({}, [reg("CTRL", "0x00", "RW")], steps);
    expect(generateFiles(map)[1].content).toContain("no init sequence was approved");
  });
  it("refuses a map with errors", () => {
    expect(() => generateFiles(makeMap({ word_size_bits: 16 }, [reg("A", "0x00", "RW")]))).toThrow(/byte order/i);
  });
});
