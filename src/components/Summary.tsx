"use client";
import type { EvidenceStatus, RegisterEvidence } from "@/lib/evidence/match";
import type { RegisterMap } from "@/lib/schema/registerMap";

/** Shown when the last register is approved: what the approval rests on, and what it does not. */
export function Summary({ map, evidence, onOpen, onInit, onGenerate }: {
  map: RegisterMap; evidence: RegisterEvidence[]; onOpen: (register: number, field: number | null) => void; onInit: () => void; onGenerate: () => void;
}) {
  const values = map.registers.flatMap((r, i) => [
    { label: `${r.name} address`, register: i, field: null, status: evidence[i].address.status },
    ...(evidence[i].reset ? [{ label: `${r.name} reset`, register: i, field: null, status: evidence[i].reset!.status }] : []),
    ...r.fields.map((f, j) => ({ label: `${r.name}.${f.name}`, register: i, field: j, status: evidence[i].fields[j].status })),
  ]);
  const by = (s: EvidenceStatus) => values.filter((v) => v.status === s);
  const steps = map.init_steps.filter((s) => s.approved).length;
  const lists = [
    { title: "Edited by you", items: by("edited") },
    { title: "Quote not found in the datasheet", items: by("missing") },
  ].filter((l) => l.items.length > 0);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">All {map.registers.length} registers approved</h2>
        <p className="text-muted">This is what your approval rests on.</p>
      </div>
      <dl className="border-t border-line">
        {([["Quote found in the open PDF", by("found").length], ["Edited by you", by("edited").length], ["Quote not found", by("missing").length],
          ["Not compared, because no PDF was open", by("unchecked").length]] as const).filter(([, n]) => n > 0).map(([label, n]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line py-2"><dt>{label}</dt><dd className="text-muted">{n} of {values.length} values</dd></div>
        ))}
        {map.init_steps.length > 0 && (
          <div className="flex items-center justify-between gap-4 border-b border-line py-2">
            <dt>Init steps approved{steps < map.init_steps.length && <span className="text-muted">. Without all of them there is no init function.</span>}</dt>
            <dd className="shrink-0"><button className="underline underline-offset-2 max-lg:min-h-11" onClick={onInit}>{steps} of {map.init_steps.length}</button></dd>
          </div>
        )}
      </dl>
      {lists.map((l) => (
        <section key={l.title}>
          <h3 className="mb-1 font-semibold">{l.title}</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {l.items.map((v, i) => <li key={i}><button className="text-muted underline underline-offset-2 hover:text-ink max-lg:min-h-11" onClick={() => onOpen(v.register, v.field)}>{v.label}</button></li>)}
          </ul>
        </section>
      ))}
      <button className="btn btn-main" onClick={onGenerate}>Generate C</button>
    </div>
  );
}
