import { canClear, canRead, canSet, canWrite, fieldWidth, macroNames, widthOf } from "@/lib/generate/model";
import { maxValue, parseBits, parseNumber } from "@/lib/generate/hex";
import { REGISTER_WIDTHS, RegisterMapSchema, type InitStep, type RegisterMap } from "@/lib/schema/registerMap";

export interface Issue {
  /** Errors block code generation. Warnings have to be acknowledged. */
  severity: "error" | "warning";
  message: string;
  /** Index into map.registers. */
  register?: number;
  /** Index into the register's fields. */
  field?: number;
  /** Index into map.init_steps. */
  step?: number;
}

export function checkInitStep(map: RegisterMap, s: InitStep): string[] {
  if (s.op === "delay") {
    return s.ms >= 1 && s.ms <= 60000 ? [] : ["Delay must be between 1 and 60000 ms."];
  }
  const r = map.registers.find((x) => x.name === s.register);
  if (!r) return [`Register ${s.register} is not in the map.`];
  const f = "field" in s && s.field ? r.fields.find((x) => x.name === s.field) : undefined;
  if ("field" in s && s.field && !f) return [`${r.name} has no field ${s.field}.`];

  const problems: string[] = [];
  if (parseInt(s.value, 16) > maxValue(f ? fieldWidth(f) : widthOf(map, r))) {
    problems.push(`${s.value} does not fit into ${f ? `${r.name}.${f.name}` : r.name}.`);
  }
  if (s.op === "write" && !canWrite(r.access)) problems.push(`${r.name} is not writable.`);
  if (s.op === "update" && !(canSet(r, f!) || canClear(r, f!))) {
    problems.push(`${r.name}.${f!.name} cannot be changed on its own. Write the whole register instead.`);
  }
  if (s.op === "update" && f!.access === "W1C" && parseInt(s.value, 16) !== maxValue(fieldWidth(f!))) {
    problems.push(`${r.name}.${f!.name} is cleared by writing ones to all of its bits.`);
  }
  if (s.op === "poll") {
    if (!canRead(r.access) || f?.access === "WO") problems.push(`${r.name} cannot be read.`);
    if (s.timeout_ms < 1 || s.timeout_ms > 60000) problems.push("Timeout must be between 1 and 60000 ms.");
  }
  return problems;
}

/** Checks a register map without any model. */
export function validateMap(map: RegisterMap): Issue[] {
  // The user may be in the middle of typing a value, so check the format first.
  const format = RegisterMapSchema.safeParse(map);
  if (!format.success) {
    return format.error.issues.map(({ path, message }) => {
      const [list, i, sub, j] = path;
      const where = list === "registers" ? map.registers[i as number]?.name || `Register ${Number(i) + 1}` : String(list);
      return {
        severity: "error", message: `${where}: ${path.slice(-1)} ${message}.`,
        ...(list === "registers" && { register: i as number }),
        ...(list === "registers" && sub === "fields" && { field: j as number }),
        ...(list === "init_steps" && { step: i as number }),
      };
    });
  }

  const issues: Issue[] = [];
  const add = (severity: Issue["severity"], message: string, at: Omit<Issue, "severity" | "message"> = {}) =>
    issues.push({ severity, message, ...at });

  if (map.device.byte_order === null && map.registers.some((r) => widthOf(map, r) > 8)) {
    add("error", "Choose the byte order. The datasheet text did not state which byte comes first.");
  }
  if (map.device.bus === "I2C") {
    for (const a of map.device.i2c_addresses) {
      if (parseInt(a, 16) > 0x7f) add("error", `I2C address ${a} is not a 7-bit address.`);
    }
  }

  const byAddress = new Map<number, number>();
  const names = new Map<string, string>();

  map.registers.forEach((r, i) => {
    const width = widthOf(map, r);
    const address = parseInt(r.address, 16);
    const reset = r.reset_value === null ? null : parseInt(r.reset_value, 16);
    if (!REGISTER_WIDTHS.includes(width)) add("error", `${r.name} is ${width} bits wide. Supported: 8, 16, 24, 32.`, { register: i });
    if (address > 0xffff) add("error", `${r.name} has an address above 0xFFFF.`, { register: i });
    if (reset !== null && reset > maxValue(width)) add("error", `Reset value ${r.reset_value} does not fit into ${width} bits.`, { register: i });

    const other = byAddress.get(address);
    if (other !== undefined) {
      const o = map.registers[other];
      const pair = [o.access, r.access].sort().join() === "RO,WO";
      // Either one can be wrong, so both show it.
      for (const register of [other, i]) add(pair ? "warning" : "error", `${r.name} and ${o.name} share address ${r.address}.`, { register });
    } else byAddress.set(address, i);

    for (const n of macroNames(r)) {
      const taken = names.get(n);
      if (taken) add("error", `${r.name} and ${taken} produce the same C name ${n.toUpperCase()}.`, { register: i });
      else names.set(n, r.name);
    }

    const owner: (string | undefined)[] = [];
    r.fields.forEach((f, j) => {
      const at = { register: i, field: j };
      const { hi, lo } = parseBits(f.bits);
      const max = maxValue(hi - lo + 1);
      if (hi >= width) {
        add("error", `${f.name} [${f.bits}] does not fit into a ${width}-bit register.`, at);
        return;
      }
      const [first, second = first] = f.bits.split(":").map(Number);
      if (first < second) add("warning", `${f.name} has reversed bits ${f.bits}. Read as ${hi}:${lo}.`, at);

      const clash = new Set<string>();
      for (let b = lo; b <= hi; b++) {
        if (owner[b]) clash.add(owner[b]!);
        owner[b] = f.name;
      }
      for (const c of clash) add("error", `${f.name} overlaps ${c}.`, at);

      if (canWrite(f.access) && !canWrite(r.access)) add("error", `${f.name} is ${f.access} but ${r.name} is ${r.access}.`, at);

      const fieldReset = parseNumber(f.reset);
      if (fieldReset === null) {
        if (reset !== null) add("warning", `${f.name} has no readable reset value.`, at);
      }
      else if (fieldReset > max) add("error", `Reset ${f.reset} does not fit into ${f.name} [${f.bits}].`, at);
      else if (reset !== null && fieldReset !== Math.floor(reset / 2 ** lo) % (max + 1)) {
        add("warning", `Reset ${f.reset} of ${f.name} does not match the register reset ${r.reset_value}.`, at);
      }

      const seen = new Set<number>();
      for (const e of f.enums ?? []) {
        const v = parseInt(e.value, 16);
        if (v > max) add("error", `Value ${e.value} (${e.name}) does not fit into ${f.name}.`, at);
        if (seen.has(v)) add("warning", `${f.name} lists the value ${e.value} twice.`, at);
        seen.add(v);
      }
    });
  });

  map.init_steps.forEach((s, i) => {
    for (const m of checkInitStep(map, s)) add("error", `Init step ${i + 1}: ${m}`, { step: i });
  });
  return issues;
}
