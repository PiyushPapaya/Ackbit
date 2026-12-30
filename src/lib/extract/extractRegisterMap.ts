import { InitStepSchema, RegisterMapSchema, type RegisterMap } from "@/lib/schema/registerMap";
import { buildExtractionPrompt } from "@/lib/extract/prompt";

export type TextCaller = (prompt: string, pdf: Buffer) => Promise<string>;

export type ExtractResult =
  | { ok: true; map: RegisterMap }
  | { ok: false; error: string };

function stripFences(s: string): string {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (m ? m[1] : s).trim();
}

function tryParse(raw: string): RegisterMap | null {
  try {
    const obj = JSON.parse(stripFences(raw));
    // One malformed init step must not discard the whole map. Keep it as a note instead.
    const proposed: unknown[] = Array.isArray(obj.init_steps) ? obj.init_steps : [];
    const readable = proposed.filter((s) => InitStepSchema.safeParse(s).success);
    const unreadable = proposed.filter((s) => !readable.includes(s));
    const res = RegisterMapSchema.safeParse({ ...obj, init_steps: readable });
    if (!res.success) return null;
    const map = res.data;
    // Only the user approves or edits, whatever the model claims.
    map.registers = map.registers.map((r) => ({
      ...r, approved: false, edited: false, reset_edited: false, fields: r.fields.map((f) => ({ ...f, edited: false })),
    }));
    map.init_steps = map.init_steps.map((s) => ({ ...s, approved: false }));
    map.init_hints.push(...unreadable.map((s) => `Unreadable init step: ${JSON.stringify(s)}`));
    return map;
  } catch {
    return null;
  }
}

export async function extractRegisterMap(pdf: Buffer, call: TextCaller): Promise<ExtractResult> {
  const base = buildExtractionPrompt();
  let map = tryParse(await call(base, pdf));
  if (!map) {
    const retry = base + "\n\nYour previous reply was not valid JSON matching the schema. Reply with ONLY the corrected JSON object.";
    map = tryParse(await call(retry, pdf));
  }
  return map ? { ok: true, map } : { ok: false, error: "Could not extract a valid register map." };
}
