import type { Field, Register, RegisterMap } from "@/lib/schema/registerMap";

/** Every edit withdraws the approval of that register. */
export function editRegister(map: RegisterMap, i: number, patch: Partial<Register>): RegisterMap {
  const old = map.registers[i];
  const registers = map.registers.map((r, j) => (j !== i ? r : {
    ...r, ...patch, approved: false,
    // Only a changed value loses its evidence. A new name must not hide a missing quote.
    edited: r.edited || patch.address !== undefined,
    reset_edited: r.reset_edited || patch.reset_value !== undefined,
  }));
  // Init steps refer to registers by name, so a rename has to reach them too.
  const init_steps = patch.name === undefined ? map.init_steps
    : map.init_steps.map((s) => ("register" in s && s.register === old.name ? { ...s, register: patch.name! } : s));
  return { ...map, registers, init_steps };
}

export function editField(map: RegisterMap, i: number, j: number, patch: Partial<Field>): RegisterMap {
  const old = map.registers[i];
  const registers = map.registers.map((r, n) => (n !== i ? r : {
    ...r, approved: false, fields: r.fields.map((f, k) => (k === j ? { ...f, ...patch, edited: true } : f)),
  }));
  const init_steps = patch.name === undefined ? map.init_steps
    : map.init_steps.map((s) => ("field" in s && s.register === old.name && s.field === old.fields[j].name
      ? { ...s, field: patch.name! } : s));
  return { ...map, registers, init_steps };
}

export function setApproved(map: RegisterMap, i: number, approved: boolean): RegisterMap {
  return { ...map, registers: map.registers.map((r, j) => (j === i ? { ...r, approved } : r)) };
}
