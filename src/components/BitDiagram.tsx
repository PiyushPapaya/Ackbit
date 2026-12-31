"use client";
import { useEffect, useRef, useState } from "react";
import { parseBits, parseNumber } from "@/lib/generate/hex";
import type { Register } from "@/lib/schema/registerMap";

const STEP = 19;
/** Close enough to decide whether a 12 px name fits. */
const textWidth = (s: string) => s.length * 7 + 10;

interface Cell { bit: number; span: number; field: number; }

/** Names that do not fit into their cell hang below it. Lines and labels never cross. */
function callouts(cells: Cell[], register: Register, perRow: number, width: number) {
  const items = cells.filter((c) => c.field >= 0 && textWidth(register.fields[c.field].name) > (c.span * width) / perRow).map((c) => {
    const start = cells.slice(0, cells.indexOf(c)).reduce((n, x) => n + x.span, 0);
    return { field: c.field, x: (start + c.span / 2) / perRow, text: textWidth(register.fields[c.field].name) / width };
  });
  const left = items.filter((c) => c.x < 0.5);
  const right = items.filter((c) => c.x >= 0.5);
  const clash = Math.max(...left.map((c) => c.x + c.text)) > Math.min(...right.map((c) => c.x - c.text));
  const all = clash
    ? items.map((c, i) => ({ ...c, depth: items.length - i, flip: false }))
    : [...left.map((c, i) => ({ ...c, depth: left.length - i, flip: false })), ...right.map((c, i) => ({ ...c, depth: i + 1, flip: true }))];
  // With every label on the right-hand side, the last ones need room beyond the last bit.
  const overhang = clash ? Math.max(0, ...items.map((c) => c.x + c.text - 1)) * width : 0;
  return { all, overhang, height: all.length ? Math.max(...all.map((c) => c.depth)) * STEP + 14 : 0 };
}

/** The register as the datasheet draws it, highest bit on the left, with the reset value inside. */
export function BitDiagram({ register, width, selected, hovered = null, onSelect, onHover }: {
  register: Register; width: number; selected: number | null; hovered?: number | null;
  onSelect: (field: number) => void; onHover?: (field: number | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(720);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => { if (e.contentRect.width) setPx(e.contentRect.width); });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const reset = register.reset_value === null ? null : parseNumber(register.reset_value);
  const digit = (bit: number) => (reset === null ? "–" : Math.floor(reset / 2 ** bit) % 2);
  const owner = (bit: number) => register.fields.findIndex((f) => {
    const { hi, lo } = parseBits(f.bits);
    return bit <= hi && bit >= lo;
  });
  const perRow = Math.min(width, px < 480 ? 8 : 16);
  const rows: Cell[][] = [];
  for (let top = width - 1; top >= 0; top -= perRow) {
    const row: Cell[] = [];
    for (let bit = top; bit > Math.max(top - perRow, -1); bit--) {
      const field = owner(bit);
      const last = row.at(-1);
      if (last && field >= 0 && last.field === field) last.span++;
      else row.push({ bit, span: 1, field });
    }
    rows.push(row);
  }
  const mark = (field: number) => (field === selected ? "bg-proof text-on-proof" : field === hovered ? "bg-proof-weak" : "");
  const link = (field: number) => ({
    onClick: () => onSelect(field), onMouseEnter: () => onHover?.(field), onMouseLeave: () => onHover?.(null),
  });

  return (
    <div ref={box} className="space-y-3" role="group" aria-label="Bit fields">
      {rows.map((row) => {
        const { all, overhang, height } = callouts(row, register, perRow, px);
        return (
          <div key={row[0].bit} style={{ paddingRight: overhang }}>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }}>
              {Array.from({ length: perRow }, (_, i) => (
                <span key={i} aria-hidden className="pb-1 text-center font-mono text-[11px] leading-4 text-muted">{row[0].bit - i}</span>
              ))}
              {row.map(({ bit, span, field }, n) => {
                const f = register.fields[field];
                const cell = `h-17 min-w-0 border-y border-r border-control ${n === 0 ? "rounded-l-control border-l" : ""} ${n === row.length - 1 ? "rounded-r-control" : ""}`;
                if (!f) return <div key={bit} title={`Bit ${bit}: not described`} className={`${cell} hatched`} />;
                const on = field === selected;
                return (
                  <button key={bit} type="button" {...link(field)} aria-pressed={on} aria-label={`${f.name}, bits ${f.bits}, reset ${f.reset}`}
                    style={{ gridColumn: `span ${span}` }}
                    className={`${cell} flex flex-col justify-center gap-1 transition-colors duration-100 ${mark(field)} ${on ? "relative z-1 outline-2 outline-offset-0 outline-ink" : ""}`}>
                    <span className="flex w-full font-mono text-lg font-medium">
                      {Array.from({ length: span }, (_, i) => {
                        const d = digit(bit - i);
                        return <span key={i} className={`flex-1 text-center ${d === 1 || on ? "" : "text-muted"}`}>{d}</span>;
                      })}
                    </span>
                    {!all.some((c) => c.field === field) && <span className="w-full truncate text-center text-xs font-semibold">{f.name}</span>}
                  </button>
                );
              })}
            </div>
            {height > 0 && (
              <div className="relative" style={{ height }} aria-hidden>
                {all.map((c) => (
                  <div key={c.field}>
                    <i className="absolute top-0 w-px bg-control" style={{ left: `${c.x * 100}%`, height: c.depth * STEP - 2 }} />
                    <button type="button" tabIndex={-1} {...link(c.field)}
                      className={`absolute rounded-[3px] px-1.25 py-px text-xs font-medium whitespace-nowrap ${mark(c.field)}`}
                      style={{ top: c.depth * STEP - 6, ...(c.flip ? { right: `calc(${(1 - c.x) * 100}% - 5px)` } : { left: `calc(${c.x * 100}% - 5px)` }) }}>
                      {register.fields[c.field].name}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
