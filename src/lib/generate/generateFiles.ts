import type { RegisterMap } from "@/lib/schema/registerMap";
import type { GenFile } from "@/lib/zip";
import { generateDriver } from "@/lib/generate/templateDriver";
import { generateHeader } from "@/lib/generate/templateHeader";
import { deviceSlug } from "@/lib/generate/sanitize";
import { validateMap } from "@/lib/validate/validateMap";

/** Builds all C files. Pure and deterministic, no model involved. Throws if the map has errors. */
export function generateFiles(map: RegisterMap): GenFile[] {
  const error = validateMap(map).find((i) => i.severity === "error");
  if (error) throw new Error(error.message);
  const slug = deviceSlug(map.device.name);
  const driver = generateDriver(map);
  return [
    { name: `${slug}_regs.h`, content: generateHeader(map) },
    { name: `${slug}.h`, content: driver.h },
    { name: `${slug}.c`, content: driver.c },
  ];
}
