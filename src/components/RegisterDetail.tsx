"use client";
import { useMemo, useRef } from "react";
import { BitDiagram } from "@/components/BitDiagram";
import { RegisterCode } from "@/components/RegisterCode";
import { Choice, EvidenceLink, Findings, Value } from "@/components/fields";
import { Icon } from "@/components/icons";
import { codeForRegister } from "@/lib/review/code";
import { parseNumber } from "@/lib/generate/hex";
import { widthOf } from "@/lib/generate/model";
import type { Evidence, RegisterEvidence } from "@/lib/evidence/match";
import type { Issue } from "@/lib/validate/validateMap";
import { ACCESS_TYPES, REGISTER_WIDTHS, type Field, type Register, type RegisterMap } from "@/lib/schema/registerMap";

const ACCESS_TEXT: Record<Register["access"], string> = {
  RW: "read and write", RO: "read only", WO: "write only", W1C: "write 1 to clear", RC: "read clears",
};
const ACCESS = ACCESS_TYPES.map((a): [Register["access"], string] => [a, `${ACCESS_TEXT[a]} (${a})`]);

export function RegisterDetail({
  map, index, field, hovered, issues, evidence, onField, onHover, onShow, onRegister, onEditField, onAddField, onRemoveField, onRemove,
}: {
  map: RegisterMap; index: number; field: number | null; hovered: number | null; issues: Issue[]; evidence: RegisterEvidence;
  onField: (field: number | null) => void; onHover: (field: number | null) => void;
  onShow: (e: Evidence, quote?: string) => void;
  onRegister: (patch: Partial<Register>) => void;
  onEditField: (field: number, patch: Partial<Field>) => void;
  onAddField: () => void; onRemoveField: () => void; onRemove: () => void;
}) {
  const r = map.registers[index];
  const f = field === null ? undefined : r.fields[field];
  const width = widthOf(map, r);
  const broken = issues.some((i) => i.severity === "error");
  const code = useMemo(() => (broken ? null : codeForRegister(map, r)), [broken, map, r]);
  const menu = useRef<HTMLDetailsElement>(null);
  const missing = ([["Address", evidence.address], ["Reset value", evidence.reset], [f?.name, field === null ? null : evidence.fields[field]]] as const)
    .filter(([, e]) => e?.status === "missing").map(([name, e]) => ({ severity: "warning" as const, message: `${name}: ${e!.reason ?? "The quote was not found."}` }));
  const run = (action: () => void) => () => { menu.current!.open = false; action(); };
  const item = "flex w-full items-center rounded-control px-2 py-1.5 text-left hover:bg-raised max-lg:min-h-11";

  return (
    <div className="flex flex-col gap-4 lg:h-full">
      <div className="shrink-0 space-y-1.5">
        <div className="flex items-start gap-3">
          <h2 className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-4 text-2xl font-semibold tracking-tight">
            <Value label="Address" value={r.address} onChange={(address) => onRegister({ address })} className="font-mono text-lg font-medium tracking-normal text-muted" />
            <Value label="Register name" editKey="register" value={r.name} onChange={(name) => onRegister({ name })} />
          </h2>
          <details ref={menu} className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
            <summary className="btn btn-icon btn-quiet list-none" aria-label="More actions"><Icon name="more" /></summary>
            <div className="menu absolute right-0 z-10 mt-1 w-44 p-1">
              <button className={item} onClick={run(onAddField)}>Add field</button>
              {f && <button className={item} onClick={run(onRemoveField)}>Remove field {f.name}</button>}
              <button className={item} onClick={run(onRemove)}>Remove register</button>
            </div>
          </details>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <span className="flex items-baseline gap-3 text-muted">Address <EvidenceLink evidence={evidence.address} onShow={(e) => onShow(e, r.source.quote)} /></span>
          <span className="flex items-baseline gap-3"><span className="text-muted">Reset</span>
            <Value label="Reset value" value={r.reset_value ?? ""} empty="undefined" className="font-mono text-sm" onChange={(v) => onRegister({ reset_value: v || null })} />
            <EvidenceLink evidence={evidence.reset} onShow={(e) => onShow(e, r.reset_source?.quote)} /></span>
          <span className="flex items-baseline gap-3"><span className="text-muted">Access</span>
            <Choice label="Access" value={r.access} options={ACCESS} onChange={(access) => onRegister({ access })} /></span>
        </div>
        {r.description && <p className="max-w-[75ch] text-muted">{r.description}</p>}
      </div>

      <Findings issues={[...issues.filter((i) => i.register === index), ...missing]} />

      {REGISTER_WIDTHS.includes(width) && (
        <div className="shrink-0"><BitDiagram register={r} width={width} selected={field} hovered={hovered} onSelect={onField} onHover={onHover} /></div>
      )}

      {f && field !== null ? (
        <section aria-label={`Field ${f.name}`} className="grid shrink-0 gap-x-8 gap-y-3 border-t border-line pt-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1">
            <h3 className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
              <Value label="Field name" editKey="field" value={f.name} onChange={(name) => onEditField(field, { name })} />
              <EvidenceLink evidence={evidence.fields[field]} onShow={(e) => onShow(e, f.source?.quote)} />
            </h3>
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <span className="flex items-baseline gap-3"><span className="text-muted">Bits</span>
                <Value label="Bits" value={f.bits} className="font-mono text-sm" onChange={(bits) => onEditField(field, { bits })} /></span>
              <span className="flex items-baseline gap-3"><span className="text-muted">Reset</span>
                <Value label="Field reset" value={f.reset} empty="not stated" className="font-mono text-sm" onChange={(reset) => onEditField(field, { reset })} /></span>
              <Choice label="Field access" value={f.access} options={ACCESS} onChange={(access) => onEditField(field, { access })} />
            </div>
            {f.description && <p className="text-muted">{f.description}</p>}
          </div>
          {f.enums && f.enums.length > 0 && (
            <table className="w-full self-start lg:block lg:max-h-32 lg:overflow-auto lg:[&>tbody]:table lg:[&>tbody]:w-full">
              <tbody>
                {f.enums.map((e, n) => {
                  const edit = (patch: Partial<typeof e>) => onEditField(field, { enums: f.enums!.map((x, m) => (m === n ? { ...x, ...patch } : x)) });
                  const reset = parseNumber(f.reset);
                  return (
                    <tr key={n} className="border-b border-line last:border-0">
                      <td className="w-16 py-0.5 pl-1.5"><Value label={`Value ${n + 1}`} value={e.value} className="font-mono text-xs text-muted" onChange={(value) => edit({ value })} /></td>
                      <td className="py-0.5 pl-1.5"><Value label={`Name of ${e.value}`} value={e.name} onChange={(name) => edit({ name })} /></td>
                      <td className="text-right text-xs text-muted">{reset !== null && parseNumber(e.value) === reset && "after reset"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      ) : (
        <p className="shrink-0 border-t border-line pt-3 text-muted">{r.fields.length ? "Select a bit field to see its proof." : "The map has no bit fields for this register."}</p>
      )}

      {code === null
        ? <p className="border-t border-line pt-3 text-muted">Fix the errors to see the generated C.</p>
        : <RegisterCode map={map} register={r} code={code} selected={field} hovered={hovered} onSelect={onField} onHover={onHover} />}
    </div>
  );
}
