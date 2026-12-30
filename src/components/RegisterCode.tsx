"use client";
import { useEffect, useRef } from "react";
import { deviceSlug } from "@/lib/generate/sanitize";
import { cName } from "@/lib/generate/model";
import type { CodeBlock } from "@/lib/review/code";
import type { Register, RegisterMap } from "@/lib/schema/registerMap";

/** Colours C and marks the name of the selected and the hovered field wherever it occurs. */
function paint(text: string, slug: string, r: Register, selected: number | null, hovered: number | null) {
  const marks = [[selected, "bg-proof text-on-proof font-semibold"], [hovered, "bg-proof-weak text-ink"]] as const;
  return text.split(/([A-Za-z_]\w*|\b0x[0-9a-fA-F]+|\b\d+)/).map((t, i) => {
    if (i % 2 === 0) return t;
    if (/^\d/.test(t)) return <span key={i} className="text-code-number">{t}</span>;
    if (/^(int|if|return|void|const|while|for|uint\d+_t)$/.test(t)) return <span key={i} className="text-code-type">{t}</span>;
    for (const [j, look] of marks) {
      const f = j === null ? undefined : r.fields[j];
      if (!f) continue;
      const prefix = cName(r).length + 1;
      const hit = new RegExp(`^(${slug}_(?:get_|set_|clear_)?${cName(r)}_)(${cName(r, f).slice(prefix)})(_t|_mask|_shift)?$`, "i").exec(t);
      if (hit) return <span key={i}>{hit[1]}<mark className={`rounded-[2px] py-0.5 ${look}`}>{hit[2]}</mark>{hit[3]}</span>;
    }
    return t;
  });
}

export function RegisterCode({ map, register, code, selected, hovered, onSelect, onHover }: {
  map: RegisterMap; register: Register; code: CodeBlock[]; selected: number | null; hovered: number | null;
  onSelect: (field: number) => void; onHover: (field: number | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const slug = deviceSlug(map.device.name);

  // Bring the functions of the selected field into view, without moving the page.
  useEffect(() => {
    const el = box.current!;
    const first = el.querySelector<HTMLElement>("[data-on]");
    if (first && (first.offsetTop < el.scrollTop || first.offsetTop + 40 > el.scrollTop + el.clientHeight)) el.scrollTop = first.offsetTop - 4;
  }, [selected]);

  return (
    <section aria-label="Generated C" className="relative flex min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-bg lg:min-h-56 lg:flex-1">
      <h3 className="shrink-0 border-b border-line px-3 py-1.5 font-mono text-xs font-medium">{slug}.c</h3>
      {/* Every function can also be reached from the bit diagram, so these blocks need no key handling. */}
      <div ref={box} tabIndex={0} data-scroll aria-label="Functions for this register" className="relative min-h-0 flex-1 overflow-auto py-2 -outline-offset-2">
        {code.map((b, n) => {
          const on = b.field !== undefined && b.field === selected;
          return (
            <pre key={n} data-on={on || undefined}
              onClick={b.field === undefined ? undefined : () => onSelect(b.field!)}
              onMouseEnter={() => onHover(b.field ?? null)} onMouseLeave={() => onHover(null)}
              className={`w-max min-w-full py-1.5 pr-10 pl-3 font-mono text-xs leading-[19px] ${b.field === undefined ? "" : "cursor-pointer"} ${selected === null || on ? "" : "text-muted"}`}>
              {paint(b.text, slug, register, selected, hovered)}
            </pre>
          );
        })}
      </div>
      <div aria-hidden className="pointer-events-none absolute top-8 right-0 bottom-0 w-8 bg-linear-to-r from-transparent to-bg" />
    </section>
  );
}
