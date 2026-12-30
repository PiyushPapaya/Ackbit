"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CodePanel } from "@/components/CodePanel";
import { DevicePanel } from "@/components/DevicePanel";
import { InitPanel } from "@/components/InitPanel";
import { PdfPane, type PdfTarget } from "@/components/PdfPane";
import { RegisterDetail } from "@/components/RegisterDetail";
import { STATUS } from "@/components/fields";
import { ThemeToggle } from "@/components/ThemeToggle";
import { count } from "@/lib/count";
import { mapEvidence, type Evidence } from "@/lib/evidence/match";
import type { LoadedPdf } from "@/lib/evidence/pdf";
import { generateFiles } from "@/lib/generate/generateFiles";
import { deviceSlug } from "@/lib/generate/sanitize";
import { editField, editRegister, setApproved } from "@/lib/review/edit";
import { change, redo, undo, type History } from "@/lib/review/history";
import { findBlocker, reviewOrder } from "@/lib/review/order";
import { validateMap } from "@/lib/validate/validateMap";
import type { Register, RegisterMap } from "@/lib/schema/registerMap";
import type { GenFile } from "@/lib/zip";

type View = number | "device" | "init" | "code";
type Pane = "list" | "detail" | "source";

export function Review({ history, onHistory, pdf, onOpenPdf, pdfError, onClose }: {
  history: History; onHistory: (update: (h: History) => History) => void;
  pdf: LoadedPdf | null; onOpenPdf: (f: File) => void; pdfError?: string; onClose: () => void;
}) {
  const { map } = history;
  const issues = useMemo(() => validateMap(map), [map]);
  const evidence = useMemo(() => mapEvidence(pdf?.text ?? null, map), [pdf, map]);
  const order = useMemo(() => reviewOrder(evidence, issues), [evidence, issues]);

  const [chosen, setView] = useState<View>(() => order[0]);
  // Undo can remove the register that is on screen.
  const view: View = typeof chosen === "number" && !map.registers[chosen] ? "device" : chosen;
  const [field, setField] = useState<number | null>(null);
  const [pane, setPane] = useState<Pane>("list");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [files, setFiles] = useState<GenFile[]>([]);
  const [target, setTarget] = useState<PdfTarget | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const detail = useRef<HTMLElement>(null);

  const open = map.registers.filter((r) => !r.approved).length;
  const q = query.trim().toLowerCase();
  const visible = order.filter((i) => {
    const r = map.registers[i];
    return !q || [r.name, r.address, ...r.fields.map((f) => f.name)].some((s) => s.toLowerCase().includes(q));
  });

  const edit = (make: (m: RegisterMap) => RegisterMap, key?: string) => {
    setNotice("");
    onHistory((h) => change(h, make(h.map), key));
  };

  function go(next: View) {
    setView(next); setField(null); setTarget(null); setNotice(""); setPane("detail");
    detail.current?.scrollTo(0, 0);
  }
  function step(by: 1 | -1) {
    if (visible.length === 0) return;
    const at = typeof view === "number" ? visible.indexOf(view) : -1;
    go(visible[(at + by + visible.length) % visible.length]);
  }
  function approve() {
    if (typeof view !== "number") return;
    const r = map.registers[view];
    if (!r.approved && issues.some((i) => i.register === view && i.severity === "error")) {
      setNotice("Fix the errors in this register before you approve it.");
      return;
    }
    edit((m) => setApproved(m, view, !r.approved));
    if (!r.approved) {
      const next = order.find((i) => i !== view && !map.registers[i].approved);
      if (next !== undefined) go(next);
      else count("review_finished", map);
    }
  }
  function generate() {
    const blocker = findBlocker(issues, map.registers.map((r) => r.approved));
    if (blocker) {
      go(blocker.register ?? (issues.some((i) => i.step !== undefined && i.message === blocker.message) ? "init" : "device"));
      setNotice(blocker.message);
      return;
    }
    const slug = deviceSlug(map.device.name);
    setFiles([...generateFiles(map), { name: `${slug}.ackbit.json`, content: JSON.stringify(map, null, 2) }]);
    go("code");
  }
  function addRegister() {
    const names = new Set(map.registers.map((r) => r.name));
    const used = new Set(map.registers.map((r) => parseInt(r.address, 16)));
    let n = 1; while (names.has(`REG${n}`)) n++;
    let a = 0; while (used.has(a)) a++;
    const r: Register = {
      name: `REG${n}`, address: `0x${a.toString(16).toUpperCase().padStart(2, "0")}`, access: "RW", reset_value: null,
      description: "", source: { page: target?.page || 1 }, fields: [], edited: true, reset_edited: true, approved: false,
    };
    edit((m) => ({ ...m, registers: [...m.registers, r] }));
    setQuery("");
    go(map.registers.length);
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      const el = e.target as HTMLElement;
      const typing = el.matches("input:not([type=checkbox]), select, textarea");
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        e.preventDefault();
        onHistory(key === "y" || e.shiftKey ? redo : undo);
        return;
      }
      if (e.key === "Escape" && typing) { el.blur(); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      const action: Record<string, () => void> = {
        n: () => step(1), p: () => step(-1), a: approve,
        e: () => document.getElementById("register-name")?.focus(), "/": () => { setPane("list"); search.current?.focus(); },
      };
      if (action[key]) { e.preventDefault(); action[key](); }
    };
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  function show(e: Evidence, quote?: string) {
    if (e.page) { setTarget({ page: e.page, items: e.items, quote }); setPane("source"); }
  }
  const selected = typeof view === "number" ? map.registers[view] : undefined;
  const selectedEvidence = typeof view === "number" ? evidence[view] : undefined;
  // Without an explicit choice the datasheet follows the selection.
  const auto = useMemo<PdfTarget>(() => {
    if (!selected || !selectedEvidence) return { page: 0 };
    const f = field === null ? undefined : selected.fields[field];
    const e = f && selectedEvidence.fields[field!].page ? selectedEvidence.fields[field!] : selectedEvidence.address;
    return { page: e.page ?? 1, items: e.items, quote: f?.source?.quote ?? selected.source.quote };
  }, [selected, selectedEvidence, field]);

  const row = (active: boolean) =>
    `grid w-full cursor-pointer gap-x-3 border-b border-line px-4 py-2.5 text-left ${active ? "bg-select" : "hover:bg-panel"}`;
  const paneClass = (p: Pane) => `min-h-0 min-w-0 ${pane === p ? "" : "max-lg:hidden"}`;

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2">
        <button className="cursor-pointer font-bold underline-offset-2 hover:underline" onClick={onClose}>Ackbit</button>
        <span className="truncate">{map.device.name}</span>
        <span className="ml-auto text-muted tabular-nums" aria-live="polite">
          {open === 0 ? "All approved" : `${open} of ${map.registers.length} left to review`}
        </span>
        <div className="flex gap-2 max-sm:w-full">
          <button className="btn px-2" aria-label="Undo" disabled={history.past.length === 0} onClick={() => onHistory(undo)}>↶</button>
          <button className="btn px-2" aria-label="Redo" disabled={history.future.length === 0} onClick={() => onHistory(redo)}>↷</button>
          <ThemeToggle />
          <button className="btn btn-main max-sm:flex-1" onClick={generate}>Generate C</button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_minmax(320px,34%)]">
        <nav aria-label="Registers" className={`${paneClass("list")} flex flex-col border-line lg:border-r`}>
          <div className="border-b border-line p-3">
            <input ref={search} type="search" className="input" placeholder="Search name, address or field ( / )" aria-label="Search registers"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <button className={row(view === "device")} onClick={() => go("device")}>
              <span className="flex justify-between gap-2"><b className="font-semibold">Device</b>
                {issues.some((i) => i.register === undefined && i.step === undefined) && <span className="text-sm text-error">needs a decision</span>}</span>
            </button>
            <button className={row(view === "init")} onClick={() => go("init")}>
              <span className="flex justify-between gap-2"><b className="font-semibold">Init steps</b>
                <span className="text-sm text-muted">{map.init_steps.filter((s) => s.approved).length} of {map.init_steps.length} approved</span></span>
            </button>
            <ul>
              {visible.map((i) => {
                const r = map.registers[i];
                const own = issues.filter((x) => x.register === i);
                const errors = own.filter((x) => x.severity === "error").length;
                const s = errors ? { text: errors === 1 ? "1 error" : `${errors} errors`, color: "text-error" }
                  : r.approved ? { text: "approved", color: "text-ok" }
                  : evidence[i].overall !== "missing" && own.length ? { text: "check", color: "text-warn" }
                  : { text: STATUS[evidence[i].overall].short, color: STATUS[evidence[i].overall].color };
                return (
                  <li key={i}>
                    <button className={`${row(view === i)} grid-cols-[3.2rem_minmax(0,1fr)_auto] items-baseline`} aria-current={view === i} onClick={() => go(i)}>
                      <span className="font-mono text-sm text-muted">{r.address}</span>
                      <span className="truncate font-semibold">{r.name}</span>
                      <span className={`text-sm ${s.color}`}>{s.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {visible.length === 0 && <p className="p-4 text-muted">Nothing matches “{query}”.</p>}
            <div className="p-3"><button className="btn w-full" onClick={addRegister}>Add register</button></div>
          </div>
        </nav>

        <main ref={detail} className={`${paneClass("detail")} flex flex-col overflow-auto`}>
          <div className="flex-1 p-4 sm:p-6">
            {notice && <p role="alert" className="mb-4 border border-error px-3 py-2 text-error">{notice}</p>}
            {typeof view === "number" && (
              <RegisterDetail map={map} index={view} field={field} issues={issues} evidence={evidence[view]}
                onField={(f) => { setField(f); setTarget(null); }} onShow={show}
                onRegister={(patch, key) => edit((m) => editRegister(m, view, patch), key && `r${view}${key}`)}
                onEditField={(j, patch, key) => edit((m) => editField(m, view, j, patch), `f${view}.${j}${key}`)}
                onRemove={() => { edit((m) => ({ ...m, registers: m.registers.filter((_, i) => i !== view) })); go("device"); }} />
            )}
            {view === "device" && (
              <DevicePanel device={map.device} issues={issues.filter((i) => i.register === undefined && i.step === undefined)}
                onChange={(patch, key) => edit((m) => ({ ...m, device: { ...m.device, ...patch } }), `d${key}`)} />
            )}
            {view === "init" && (
              <InitPanel map={map} onChange={(init_steps) => edit((m) => ({ ...m, init_steps }))}
                onPage={(page, quote) => { setTarget({ page, quote }); setPane("source"); }} />
            )}
            {view === "code" && <CodePanel files={files} zipName={`${deviceSlug(map.device.name)}-driver.zip`} onDownload={() => count("code_downloaded", map)} />}
          </div>
          {selected && (
            <div className="sticky bottom-0 flex gap-2 border-t border-line bg-bg px-4 py-3 sm:px-6">
              <button className="btn btn-main max-sm:flex-1" onClick={approve}>{selected.approved ? "Withdraw approval" : "Approve"} <span className="kbd">A</span></button>
              <button className="btn max-sm:flex-1" onClick={() => step(1)}>Next <span className="kbd">N</span></button>
              <button className="btn max-md:hidden" onClick={() => document.getElementById("register-name")?.focus()}>Edit <span className="kbd">E</span></button>
            </div>
          )}
        </main>

        <aside aria-label="Datasheet" className={`${paneClass("source")} border-line bg-panel lg:border-l`}>
          <PdfPane pdf={pdf} target={target ?? auto} onOpen={onOpenPdf} error={pdfError} onPage={(page) => setTarget({ page })} />
        </aside>
      </div>

      <div role="group" aria-label="Views" className="grid grid-cols-3 border-t border-line lg:hidden">
        {([["list", "Registers"], ["detail", view === "code" ? "Code" : "Check"], ["source", "Datasheet"]] as const).map(([p, label]) => (
          <button key={p} aria-pressed={pane === p} onClick={() => setPane(p)}
            className={`min-h-12 cursor-pointer font-semibold ${pane === p ? "bg-ink text-bg" : ""}`}>{label}</button>
        ))}
      </div>
    </div>
  );
}
