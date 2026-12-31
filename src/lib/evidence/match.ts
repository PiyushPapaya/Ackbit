import { parseNumber } from "@/lib/generate/hex";
import type { Field, Register, RegisterMap, Source } from "@/lib/schema/registerMap";

/** A piece of text on a PDF page. Position and size are fractions of the page. */
export interface TextItem { str: string; x: number; y: number; w: number; h: number; }
/** pages[0] holds the items of page 1. */
export type PdfText = TextItem[][];

export type EvidenceStatus = "found" | "missing" | "edited" | "unchecked";
export interface Evidence {
  status: EvidenceStatus;
  /** What is wrong, for the reviewer. */
  reason?: string;
  page?: number;
  /** Text to highlight on that page. */
  items?: TextItem[];
}

const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, "");

/** Is the name a word of its own in the quote? Allows a bit number behind it (AVG1) and T/nA for T_nA. */
export function mentionsName(quote: string, name: string): boolean {
  const chars = name.normalize("NFKC").toLowerCase().match(/[a-z0-9]/g);
  return !!chars && new RegExp(`(?<![a-z0-9])${chars.join("[^a-z0-9]*")}\\d*(?![a-z0-9])`).test(quote.normalize("NFKC").toLowerCase());
}

/** Items sorted the way they are read: top to bottom, then left to right. */
function byLine(items: TextItem[]): TextItem[] {
  const rows: TextItem[][] = [];
  for (const it of [...items].sort((a, b) => a.y + a.h - (b.y + b.h))) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0].y + row[0].h - (it.y + it.h)) < row[0].h * 0.4) row.push(it);
    else rows.push([it]);
  }
  return rows.flatMap((r) => r.sort((a, b) => a.x - b.x));
}

function findOnPage(items: TextItem[], needle: string): TextItem[] | null {
  // Tables are often stored column by column, so try the file order and the visual order.
  for (const order of [items, byLine(items)]) {
    let text = "";
    const owner: TextItem[] = [];
    for (const it of order) {
      const s = normalize(it.str);
      text += s;
      for (let i = 0; i < s.length; i++) owner.push(it);
    }
    const at = text.indexOf(needle);
    if (at >= 0) return [...new Set(owner.slice(at, at + needle.length))];
  }
  return null;
}

/** Looks for the exact quote, first on the cited page, then everywhere else. */
export function findQuote(pdf: PdfText, page: number, quote: string): { page: number; items: TextItem[] } | null {
  const needle = normalize(quote);
  if (!needle) return null;
  const others = pdf.map((_, i) => i + 1).filter((p) => p !== page).sort((a, b) => Math.abs(a - page) - Math.abs(b - page));
  for (const p of [page, ...others]) {
    const items = pdf[p - 1] && findOnPage(pdf[p - 1], needle);
    if (items) return { page: p, items };
  }
  return null;
}

/**
 * Does the quote contain this number as hex (0x1F, 1Fh, 1F) or as binary with at least 4 digits (0001 1111)?
 * Decimal and short binary numbers are not accepted: "11" would then prove 0x11, 0x0B and 0x03.
 */
export function mentionsNumber(quote: string, value: number): boolean {
  // A bit range such as [7:0] is not a value.
  const text = quote.normalize("NFKC").toLowerCase().replace(/[[<(]\d+(:\d+)?[\]>)]/g, " ");
  const tokens = [...(text.match(/[a-z0-9]+/g) ?? []), ...(text.match(/[01]+(?: [01]+)+/g) ?? []).map((s) => s.replace(/ /g, ""))];
  return tokens.some((t) => {
    const digits = t.replace(/^0x/, "").replace(/h$/, "");
    return (/^[0-9a-f]+$/.test(digits) && parseInt(digits, 16) === value)
      || (/^[01]{4,}b?$/.test(t) && parseInt(t, 2) === value);
  });
}

function check(pdf: PdfText | null, source: Source | undefined, edited: boolean, supports: (quote: string) => boolean): Evidence {
  const page = source?.page;
  const hit = pdf && source?.quote ? findQuote(pdf, source.page, source.quote) : null;
  const at = { page: hit?.page ?? page, items: hit?.items };
  if (edited) return { status: "edited", ...at };
  if (!pdf) return { status: "unchecked", reason: "No PDF is open.", ...at };
  if (!source?.quote) return { status: "missing", reason: "There is no quote for this value.", ...at };
  if (!hit) return { status: "missing", reason: "The quote is not in the PDF text.", ...at };
  if (!supports(source.quote)) return { status: "missing", reason: "The quote does not contain this value.", ...at };
  return { status: "found", ...at };
}

export interface RegisterEvidence { address: Evidence; reset: Evidence | null; fields: Evidence[]; overall: EvidenceStatus; }

export function fieldEvidence(pdf: PdfText | null, f: Field): Evidence {
  return check(pdf, f.source, f.edited, (q) => mentionsName(q, f.name));
}

export function registerEvidence(pdf: PdfText | null, r: Register): RegisterEvidence {
  const address = check(pdf, r.source, r.edited, (q) => mentionsNumber(q, parseNumber(r.address) ?? -1));
  const reset = r.reset_value === null ? null
    : check(pdf, r.reset_source, r.reset_edited, (q) => mentionsNumber(q, parseNumber(r.reset_value!) ?? -1));
  const fields = r.fields.map((f) => fieldEvidence(pdf, f));
  const all = [address, ...(reset ? [reset] : []), ...fields].map((e) => e.status);
  const overall = (["missing", "unchecked", "edited", "found"] as const).find((s) => all.includes(s))!;
  return { address, reset, fields, overall };
}

export const mapEvidence = (pdf: PdfText | null, map: RegisterMap) => map.registers.map((r) => registerEvidence(pdf, r));
