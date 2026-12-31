import { describe, it, expect } from "vitest";
import { findQuote, mentionsName, mentionsNumber, registerEvidence, type PdfText, type TextItem } from "@/lib/evidence/match";
import { RegisterSchema } from "@/lib/schema/registerMap";

const item = (str: string, x: number, y: number): TextItem => ({ str, x, y, w: 0.1, h: 0.01 });
// Page 2 stores the table column by column, as many PDFs do.
const pdf: PdfText = [
  [item("Contents", 0, 0)],
  [item("Configuration Register (address = 01h) [reset = 0220h]", 0, 0.1),
    item("6:5", 0, 0.2), item("4", 0, 0.3), item("AVG[1:0]", 0.2, 0.2), item("T/nA", 0.2, 0.3), item("R/W", 0.4, 0.2), item("R/W", 0.4, 0.3)],
];
const reg = (extra = {}) => RegisterSchema.parse({
  name: "Configuration", address: "0x01", access: "RW", reset_value: "0x0220",
  source: { page: 2, quote: "Configuration Register (address = 01h)" }, reset_source: { page: 2, quote: "[reset = 0220h]" },
  fields: [{ name: "AVG", bits: "6:5", access: "RW", reset: "1", source: { page: 2, quote: "6:5 AVG[1:0] R/W" } }], ...extra,
});

describe("findQuote", () => {
  it("ignores spacing, case and dash variants", () => {
    expect(findQuote([[item("Power\u2013on  Reset", 0, 0)]], 1, "power-on reset")?.page).toBe(1);
  });
  it("reads a table row across columns and returns only that row", () => {
    expect(findQuote(pdf, 2, "4 T/nA R/W")?.items.map((i) => i.str)).toEqual(["4", "T/nA", "R/W"]);
  });
  it("finds a quote on another page than the cited one", () => {
    expect(findQuote(pdf, 1, "AVG[1:0]")?.page).toBe(2);
  });
  it("returns null when the text is not there", () => {
    expect(findQuote(pdf, 2, "WHO_AM_I")).toBeNull();
  });
});

describe("mentionsNumber", () => {
  it.each([["0x1F", 31], ["address = 1Fh", 31], ["0001 1111", 31], ["reset = 0220h", 0x220]])("%s contains %i", (q, v) => {
    expect(mentionsNumber(q, v)).toBe(true);
  });
  it("rejects a different value", () => { expect(mentionsNumber("reset = 0220h", 0x222)).toBe(false); });
  it("does not accept a decimal or short binary reading", () => {
    expect(mentionsNumber("IPOLB 11", 3)).toBe(false);
    expect(mentionsNumber("IPOLB 11", 11)).toBe(false);
  });
  it("does not read a bit range as a value", () => { expect(mentionsNumber("press_lsb[7:0]", 0)).toBe(false); });
});

describe("mentionsName", () => {
  it.each([["6:5 AVG[1:0]", "AVG"], ["AVG1 AVG0", "AVG"], ["T/nA R/W 0", "T_nA"], ["15:0 T[15:0]", "T"]])("%s names %s", (q, n) => {
    expect(mentionsName(q, n)).toBe(true);
  });
  it("does not accept a letter inside another word", () => { expect(mentionsName("ADDRESS 01h", "D")).toBe(false); });
});

describe("registerEvidence", () => {
  it("is found when every quote is in the PDF and contains its value", () => {
    expect(registerEvidence(pdf, reg()).overall).toBe("found");
  });
  it("flags a real quote that does not support the value", () => {
    const e = registerEvidence(pdf, reg({ reset_value: "0x0222" }));
    expect(e.overall).toBe("missing");
    expect(e.reset?.reason).toMatch(/does not contain/);
  });
  it("flags a value without a quote", () => {
    expect(registerEvidence(pdf, reg({ reset_source: undefined })).overall).toBe("missing");
  });
  it("marks edited values and unopened PDFs", () => {
    expect(registerEvidence(pdf, reg({ edited: true })).address.status).toBe("edited");
    expect(registerEvidence(null, reg()).overall).toBe("unchecked");
  });
});
