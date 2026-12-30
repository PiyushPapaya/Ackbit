"use client";
import { parseBits } from "@/lib/generate/hex";
import type { Register } from "@/lib/schema/registerMap";

/** The register drawn as the datasheet draws it: highest bit on the left, 16 bits per row. */
export function BitDiagram({ register, width, selected, onSelect }: {
  register: Register; width: number; selected: number | null; onSelect: (field: number) => void;
}) {
  const owner = (bit: number) => register.fields.findIndex((f) => {
    const { hi, lo } = parseBits(f.bits);
    return bit <= hi && bit >= lo;
  });
  const perRow = Math.min(width, 16);
  const rows: { bit: number; span: number; field: number }[][] = [];
  for (let top = width - 1; top >= 0; top -= perRow) {
    const row: (typeof rows)[number] = [];
    for (let bit = top; bit > Math.max(top - perRow, -1); bit--) {
      const field = owner(bit);
      const last = row.at(-1);
      if (last && field >= 0 && last.field === field) last.span++;
      else row.push({ bit, span: 1, field });
    }
    rows.push(row);
  }
  return (
    <div className="space-y-3" role="group" aria-label="Bit fields">
      {rows.map((row) => (
        <div key={row[0].bit} className="grid" style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }}>
          {Array.from({ length: perRow }, (_, i) => (
            <span key={i} aria-hidden className="pb-1 text-center font-mono text-xs text-muted">{row[0].bit - i}</span>
          ))}
          {row.map(({ bit, span, field }, n) => {
            const f = register.fields[field];
            const box = `h-24 min-w-0 border-y border-r border-ink ${n === 0 ? "border-l" : ""}`;
            if (!f) return <div key={bit} title={`Bit ${bit}: not described`} className={`${box} hatched`} style={{ gridColumn: `span ${span}` }} />;
            return (
              <button key={bit} type="button" onClick={() => onSelect(field)} aria-pressed={field === selected}
                aria-label={`${f.name}, bits ${f.bits}`} style={{ gridColumn: `span ${span}` }}
                className={`${box} flex cursor-pointer items-center justify-center overflow-hidden transition-colors ${
                  field === selected ? "bg-ink text-bg" : "hover:bg-select"}`}>
                <span className={`truncate text-sm ${span > 3 ? "px-1" : "max-h-22 rotate-180 [writing-mode:vertical-rl]"}`}>{f.name}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
