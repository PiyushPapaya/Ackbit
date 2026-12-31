import { cName } from "@/lib/generate/model";
import { generateDriver } from "@/lib/generate/templateDriver";
import { deviceSlug } from "@/lib/generate/sanitize";
import type { Register, RegisterMap } from "@/lib/schema/registerMap";

export interface CodeBlock { text: string; /** Index of the field this function belongs to. */ field?: number; }

/** The functions the driver contains for one register. Expects a map without errors. */
export function codeForRegister(map: RegisterMap, r: Register): CodeBlock[] {
  const slug = deviceSlug(map.device.name);
  const functions = generateDriver(map).c.split("\n\n").filter((b) => b.includes(`int ${slug}_`));
  const owns = (text: string, verbs: string, name: string) =>
    new RegExp(`int ${slug}_(${verbs})_${name}\\(`).test(text);
  return functions.flatMap((raw) => {
    const text = raw.replace(/^\/\*.*\*\/\n/, "");
    if (owns(text, "read|write", cName(r))) return [{ text }];
    const field = r.fields.findIndex((f) => owns(text, "get|set|clear", cName(r, f)));
    return field >= 0 ? [{ text, field }] : [];
  });
}
