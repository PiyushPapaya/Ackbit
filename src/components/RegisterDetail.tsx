"use client";
import { useMemo } from "react";
import { BitDiagram } from "@/components/BitDiagram";
import { Labeled } from "@/components/fields";
import { codeForRegister } from "@/lib/review/code";
import { widthOf } from "@/lib/generate/model";
import type { Evidence, RegisterEvidence } from "@/lib/evidence/match";
import type { Issue } from "@/lib/validate/validateMap";
import { ACCESS_TYPES, REGISTER_WIDTHS, type Field, type Register, type RegisterMap } from "@/lib/schema/registerMap";

const ACCESS_TEXT: Record<Register["access"], string> = {
  RW: "RW, read/write", RO: "RO, read only", WO: "WO, write only", W1C: "W1C, clear with 1", RC: "RC, read clears",
};

function AccessSelect({ value, onChange }: { value: Register["access"]; onChange: (a: Register["access"]) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value as Register["access"])}>
      {ACCESS_TYPES.map((a) => <option key={a} value={a}>{ACCESS_TEXT[a]}</option>)}
    </select>
  );
}

export function RegisterDetail({
  map, index, field, issues, evidence, onField, onShow, onRegister, onEditField, onRemove,
}: {
  map: RegisterMap; index: number; field: number | null; issues: Issue[]; evidence?: RegisterEvidence;
  onField: (field: number | null) => void;
  onShow: (e: Evidence, quote?: string) => void;
  onRegister: (patch: Partial<Register>, key: string) => void;
  onEditField: (field: number, patch: Partial<Field>, key: string) => void;
  onRemove: () => void;
}) {
  const r = map.registers[index];
  const f = field === null ? undefined : r.fields[field];
  const width = widthOf(map, r);
  const broken = issues.some((i) => i.severity === "error");
  const code = useMemo(() => (broken ? null : codeForRegister(map, r)), [broken, map, r]);
  const own = issues.filter((i) => i.register === index);
  const show = (e: Evidence | null | undefined, quote?: string) => () => e && onShow(e, quote);

  function addField() {
    const used = new Set(r.fields.map((x) => x.name));
    let n = 1;
    while (used.has(`FIELD${n}`)) n++;
    onRegister({ fields: [...r.fields, { name: `FIELD${n}`, bits: "0", access: r.access, reset: "0", description: "", edited: true }] }, "");
    onField(r.fields.length);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
        <Labeled label="Register">
          <input id="register-name" className="input font-semibold" value={r.name} onChange={(e) => onRegister({ name: e.target.value }, "name")} />
        </Labeled>
        <Labeled label="Address" evidence={evidence?.address} onShow={show(evidence?.address, r.source.quote)}>
          <input className="input font-mono" value={r.address} onChange={(e) => onRegister({ address: e.target.value }, "address")} />
        </Labeled>
        <Labeled label="Reset value" evidence={evidence?.reset} onShow={show(evidence?.reset, r.reset_source?.quote)}>
          <input className="input font-mono" placeholder="undefined" value={r.reset_value ?? ""}
            onChange={(e) => onRegister({ reset_value: e.target.value || null }, "reset")} />
        </Labeled>
        <Labeled label="Access">
          <AccessSelect value={r.access} onChange={(access) => onRegister({ access }, "access")} />
        </Labeled>
      </div>
      {r.description && <p className="max-w-[70ch] text-muted">{r.description}</p>}

      {own.length > 0 && (
        <ul aria-label="Findings" className="space-y-1">
          {own.map((i, n) => (
            <li key={n} className={i.severity === "error" ? "text-error" : "text-warn"}>
              {i.severity === "error" ? "Error: " : "Check: "}{i.message}
            </li>
          ))}
        </ul>
      )}

      {REGISTER_WIDTHS.includes(width) && <BitDiagram register={r} width={width} selected={field} onSelect={onField} />}

      {f && field !== null ? (
        <section aria-label={`Field ${f.name}`} className="space-y-3 border-t border-line pt-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
            <Labeled label="Field" evidence={evidence?.fields[field]} onShow={show(evidence?.fields[field], f.source?.quote)}>
              <input className="input font-semibold" value={f.name} onChange={(e) => onEditField(field, { name: e.target.value }, "name")} />
            </Labeled>
            <Labeled label="Bits">
              <input className="input font-mono" value={f.bits} onChange={(e) => onEditField(field, { bits: e.target.value }, "bits")} />
            </Labeled>
            <Labeled label="Reset">
              <input className="input font-mono" value={f.reset} onChange={(e) => onEditField(field, { reset: e.target.value }, "reset")} />
            </Labeled>
            <Labeled label="Access">
              <AccessSelect value={f.access} onChange={(access) => onEditField(field, { access }, "access")} />
            </Labeled>
          </div>
          {f.description && <p className="text-muted">{f.description}</p>}
          {f.enums && f.enums.length > 0 && (
            <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {f.enums.map((e, n) => {
                const edit = (patch: Partial<typeof e>, key: string) =>
                  onEditField(field, { enums: f.enums!.map((x, m) => (m === n ? { ...x, ...patch } : x)) }, `enum${n}${key}`);
                return (
                  <li key={n} className="flex gap-2">
                    <input aria-label={`Value ${n + 1}`} className="input max-w-20 font-mono" value={e.value} onChange={(ev) => edit({ value: ev.target.value }, "value")} />
                    <input aria-label={`Name of ${e.value}`} className="input" value={e.name} onChange={(ev) => edit({ name: ev.target.value }, "name")} />
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" className="btn" onClick={() => { onRegister({ fields: r.fields.filter((_, k) => k !== field) }, ""); onField(null); }}>
            Remove field
          </button>
        </section>
      ) : (
        <p className="text-muted">{r.fields.length ? "Select a bit field to check it." : "This register has no bit fields."}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={addField}>Add field</button>
        <button type="button" className="btn" onClick={onRemove}>Remove register</button>
      </div>

      <section aria-label="Generated C" className="border-t border-line pt-4">
        <h3 className="mb-2 font-semibold">Generated C</h3>
        {code === null ? <p className="text-muted">Fix the errors to see the code.</p> : (
          <div className="overflow-x-auto rounded-[3px] border border-line bg-panel font-mono text-[13px] leading-relaxed">
            {code.map((b, n) => {
              const active = b.field !== undefined && b.field === field;
              const body = <pre className="px-3 py-2">{b.text}</pre>;
              return b.field === undefined ? <div key={n}>{body}</div> : (
                <button key={n} type="button" onClick={() => onField(b.field!)} aria-pressed={active}
                  aria-label={`Code for ${r.fields[b.field].name}`}
                  className={`block w-full min-w-fit cursor-pointer border-l-4 text-left ${active ? "border-ink bg-select" : "border-transparent hover:bg-select"}`}>
                  {body}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
