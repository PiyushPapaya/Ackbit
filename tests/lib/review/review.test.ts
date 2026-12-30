import { describe, it, expect } from "vitest";
import { EXAMPLES } from "@/lib/examples";
import { change, redo, startHistory, undo } from "@/lib/review/history";
import { editField, editRegister, setApproved } from "@/lib/review/edit";
import { findBlocker, reviewOrder } from "@/lib/review/order";
import { codeForRegister } from "@/lib/review/code";
import { validateMap } from "@/lib/validate/validateMap";
import { mapEvidence } from "@/lib/evidence/match";

const map = EXAMPLES[0];

describe("history", () => {
  it("groups typing into one step and restores it", () => {
    let h = startHistory(map);
    h = change(h, editRegister(map, 0, { name: "A" }), "name-0");
    h = change(h, editRegister(map, 0, { name: "AB" }), "name-0");
    expect(h.past).toHaveLength(1);
    h = undo(h);
    expect(h.map).toBe(map);
    expect(redo(h).map.registers[0].name).toBe("AB");
    expect(undo(h)).toBe(h);
  });
});

describe("edits", () => {
  it("withdraw the approval and mark the value as edited", () => {
    const m = editField(setApproved(map, 1, true), 1, 6, { bits: "6:4" });
    expect(m.registers[1]).toMatchObject({ approved: false, edited: false });
    expect(m.registers[1].fields[6].edited).toBe(true);
  });
  it("a new name does not count as an edited value", () => {
    expect(editRegister(map, 0, { name: "X" }).registers[0]).toMatchObject({ edited: false, reset_edited: false });
    expect(editRegister(map, 0, { address: "0x20" }).registers[0]).toMatchObject({ edited: true, reset_edited: false });
  });
  it("renaming keeps init steps valid", () => {
    const i = map.registers.findIndex((r) => r.name === "Configuration");
    const j = map.registers[i].fields.findIndex((f) => f.name === "Soft_Reset");
    const m = editField(editRegister(map, i, { name: "CFG" }), i, j, { name: "RST" });
    expect(validateMap(m)).toEqual([]);
  });
});

describe("order and blockers", () => {
  it("puts errors first and lets approval settle warnings", () => {
    const broken = editRegister(map, 3, { address: "0x02" });
    expect(reviewOrder(mapEvidence(null, broken), validateMap(broken)).slice(0, 2)).toEqual([2, 3]);
    const doubtful = editField(map, 1, 5, { reset: "0" });
    const issues = validateMap(doubtful);
    expect(findBlocker(issues, doubtful.registers.map(() => false))?.register).toBe(1);
    expect(findBlocker(issues, doubtful.registers.map(() => true))).toBeNull();
  });
});

describe("codeForRegister", () => {
  it("returns complete functions and links them to their field", () => {
    const r = map.registers[1];
    const blocks = codeForRegister(map, r);
    const avg = blocks.filter((b) => b.field !== undefined && r.fields[b.field].name === "AVG");
    expect(avg.map((b) => b.text.split("(")[0])).toEqual(["int tmp117_get_configuration_avg", "int tmp117_set_configuration_avg"]);
    expect(blocks.every((b) => b.text.trimEnd().endsWith("}"))).toBe(true);
    expect(blocks[0].text).toContain("int tmp117_read_configuration(");
  });
});
