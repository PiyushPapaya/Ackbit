"use client";
import { checkInitStep } from "@/lib/validate/validateMap";
import type { InitStep, RegisterMap } from "@/lib/schema/registerMap";

function describe(s: InitStep): string {
  if (s.op === "delay") return `Wait ${s.ms} ms`;
  if (s.op === "write") return `Write ${s.value} to ${s.register}`;
  if (s.op === "update") return `Set ${s.register}.${s.field} to ${s.value}`;
  return `Wait until ${s.register}${s.field ? `.${s.field}` : ""} is ${s.value}, at most ${s.timeout_ms} ms`;
}

export function InitPanel({ map, onChange, onPage }: {
  map: RegisterMap; onChange: (steps: InitStep[]) => void; onPage: (page: number, quote?: string) => void;
}) {
  const steps = map.init_steps;
  return (
    <div className="max-w-3xl space-y-5">
      <h2 className="text-2xl font-semibold tracking-tight">Init steps</h2>
      <p className="max-w-[65ch] text-muted">
        These steps are a proposal. Compare each one with the datasheet. The driver gets an init function only when
        every step in the list is approved.
      </p>
      {steps.length === 0 && <p>No steps. The driver will have no init function.</p>}
      <ol className="border-t border-line">
        {steps.map((s, i) => {
          const problems = checkInitStep(map, s);
          return (
            <li key={i} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-line py-3">
              <span className="font-mono text-muted">{i + 1}</span>
              <div className="min-w-0 flex-1 basis-56">
                <div className="font-semibold wrap-anywhere">{describe(s)}</div>
                {s.note && <div className="text-muted">{s.note}</div>}
                {problems.map((p) => <div key={p} className="text-error">{p}</div>)}
                {s.source && (
                  <button className="text-xs text-muted underline-offset-2 hover:underline max-lg:min-h-11" onClick={() => onPage(s.source!.page, s.source!.quote)}>
                    page {s.source.page}
                  </button>
                )}
              </div>
              <label className="btn focus-within:outline-2 focus-within:outline-offset-2">
                <input type="checkbox" className="size-4 accent-ink outline-none" checked={s.approved} disabled={problems.length > 0}
                  onChange={(e) => onChange(steps.map((x, j) => (j === i ? { ...x, approved: e.target.checked } : x)))} />
                Approve
              </label>
              <button className="btn btn-quiet" onClick={() => onChange(steps.filter((_, j) => j !== i))}>Remove</button>
            </li>
          );
        })}
      </ol>
      {map.init_hints.length > 0 && (
        <section>
          <h3 className="mb-1 font-semibold">Notes from the datasheet</h3>
          <ul className="list-disc space-y-1 pl-5 text-muted">{map.init_hints.map((h, i) => <li key={i}>{h}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
