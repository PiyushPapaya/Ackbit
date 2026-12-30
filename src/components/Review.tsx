"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CodePanel, save } from "@/components/CodePanel";
import { CommandMenu, ShortcutHelp, type Command } from "@/components/CommandMenu";
import { DevicePanel } from "@/components/DevicePanel";
import { InitPanel } from "@/components/InitPanel";
import { PdfPane, type PdfTarget } from "@/components/PdfPane";
import { RegisterDetail } from "@/components/RegisterDetail";
import { Summary } from "@/components/Summary";
import { ThemeToggle, toggleTheme } from "@/components/ThemeToggle";
import { Icon, Mark } from "@/components/icons";
import { count } from "@/lib/count";
import { mapEvidence, type Evidence } from "@/lib/evidence/match";
import type { LoadedPdf } from "@/lib/evidence/pdf";
import { generateFiles } from "@/lib/generate/generateFiles";
import { deviceSlug } from "@/lib/generate/sanitize";
import { editField, editRegister, setApproved } from "@/lib/review/edit";
import { change, redo, undo, type History } from "@/lib/review/history";
import { findBlocker, reviewOrder } from "@/lib/review/order";
import { parseExport } from "@/lib/review/storage";
import { validateMap } from "@/lib/validate/validateMap";
import type { Register, RegisterMap } from "@/lib/schema/registerMap";
import type { GenFile } from "@/lib/zip";

type View = number | "device" | "init" | "code" | "done";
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
  const [field, setField] = useState<number | null>(() => (map.registers[order[0]]?.fields.length ? 0 : null));
  const [pane, setPane] = useState<Pane>("detail");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<{ text: string; undo?: boolean } | null>(null);
  const [dialog, setDialog] = useState<"commands" | "shortcuts" | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  /** Counts approvals, so that the mark dips once for each. */
  const [acks, setAcks] = useState(0);
  const [files, setFiles] = useState<GenFile[]>([]);
  const [target, setTarget] = useState<PdfTarget | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const detail = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const selected = typeof view === "number" ? map.registers[view] : undefined;
  const selectedEvidence = typeof view === "number" ? evidence[view] : undefined;
  const open = map.registers.filter((r) => !r.approved).length;
  const q = query.trim().toLowerCase();
  const matches = order.filter((i) => {
    const r = map.registers[i];
    return !q || [r.name, r.address, ...r.fields.map((f) => f.name)].some((s) => s.toLowerCase().includes(q));
  });
  const own = (i: number) => issues.filter((x) => x.register === i);
  const errors = (i: number) => own(i).filter((x) => x.severity === "error").length;
  const groupOf = (i: number) => {
    if (errors(i)) return "Needs attention";
    if (map.registers[i].approved) return "Approved";
    return evidence[i].overall === "missing" || own(i).length ? "Needs attention" : "To review";
  };
  const groups = ["Needs attention", "To review", "Approved"].map((name) => ({ name, items: matches.filter((i) => groupOf(i) === name) }));
  const visible = groups.flatMap((g) => g.items);

  const edit = (make: (m: RegisterMap) => RegisterMap, key?: string) => {
    setNotice(null);
    onHistory((h) => change(h, make(h.map), key));
  };
  function travel(move: typeof undo) {
    setNotice(null);
    onHistory(move);
    // The summary and the generated files describe the map as it was before this step.
    const next = move(history).map;
    if (next !== map && (view === "code" || view === "done")) {
      const at = next.registers.findIndex((r) => !r.approved);
      go(at < 0 ? "done" : at);
    }
  }

  function go(next: View, nextField: number | null = null) {
    // Open the first field, so that the proof is on screen without another click.
    const first = typeof next === "number" && map.registers[next]?.fields.length ? 0 : null;
    setView(next); setField(nextField ?? first); setHovered(null); setTarget(null); setNotice(null); setPane("detail");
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
      setNotice({ text: "Fix the errors in this register before you approve it." });
      return;
    }
    edit((m) => setApproved(m, view, !r.approved));
    if (!r.approved) {
      setAcks((n) => n + 1);
      const at = visible.indexOf(view);
      const next = [...visible.slice(at + 1), ...visible.slice(0, Math.max(at, 0)), ...order].find((i) => i !== view && !map.registers[i].approved);
      if (next !== undefined) go(next);
      else { go("done"); count("review_finished", map); }
    }
  }
  function generate() {
    const blocker = findBlocker(issues, map.registers.map((r) => r.approved));
    if (blocker) {
      go(blocker.register ?? (issues.some((i) => i.step !== undefined && i.message === blocker.message) ? "init" : "device"));
      setNotice({ text: blocker.message });
      return;
    }
    const slug = deviceSlug(map.device.name);
    setFiles([...generateFiles(map), { name: `${slug}.ackbit.json`, content: JSON.stringify(map, null, 2) }]);
    go("code");
  }
  function saveMap() {
    const json = JSON.stringify(map, null, 2);
    if (parseExport(json)) save(`${deviceSlug(map.device.name)}.ackbit.json`, json);
    else setNotice({ text: "Fix the values with a wrong format first. Ackbit could not open this file again." });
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

  function addField() {
    if (typeof view !== "number") return;
    const r = map.registers[view];
    const used = new Set(r.fields.map((x) => x.name));
    let n = 1; while (used.has(`FIELD${n}`)) n++;
    edit((m) => editRegister(m, view, { fields: [...r.fields, { name: `FIELD${n}`, bits: "0", access: r.access, reset: "0", description: "", edited: true }] }));
    setField(r.fields.length);
  }
  function removeField() {
    if (typeof view !== "number" || field === null) return;
    const r = map.registers[view];
    edit((m) => editRegister(m, view, { fields: r.fields.filter((_, k) => k !== field) }));
    setField(null);
    setNotice({ text: `Removed the field ${r.fields[field].name}.`, undo: true });
  }
  function removeRegister() {
    if (typeof view !== "number") return;
    const { name } = map.registers[view];
    edit((m) => ({ ...m, registers: m.registers.filter((_, i) => i !== view) }));
    go("device");
    setNotice({ text: `Removed the register ${name}.`, undo: true });
  }
  const pickField = (f: number | null) => { setField(f); setTarget(null); };
  function stepField(by: 1 | -1) {
    const n = selected?.fields.length ?? 0;
    if (n) pickField(((field ?? (by === 1 ? -1 : n)) + by + n) % n);
  }
  function editName() {
    (document.querySelector<HTMLElement>('[data-edit="field"]') ?? document.querySelector<HTMLElement>('[data-edit="register"]'))?.click();
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      const el = e.target as HTMLElement;
      const typing = el.matches("input:not([type=checkbox]), select, textarea");
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "k") { e.preventDefault(); setDialog("commands"); return; }
      if (dialog) return;
      if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        // Text that is being typed has its own undo.
        if (typing) return;
        e.preventDefault();
        travel(key === "y" || e.shiftKey ? redo : undo);
        return;
      }
      if (e.key === "Escape" && typing) { el.blur(); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      const action: Record<string, () => void> = {
        // Holding the key down must not approve registers nobody has looked at.
        n: () => step(1), p: () => step(-1), a: () => { if (!e.repeat) approve(); },
        e: editName, "?": () => setDialog("shortcuts"),
        // The list is hidden on a small screen until this update is drawn.
        "/": () => { setPane("list"); setTimeout(() => search.current?.focus()); },
        ...(!el.closest("[data-scroll]") && { arrowleft: () => stepField(-1), arrowright: () => stepField(1) }),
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
  // Without an explicit choice the datasheet follows the selection.
  const auto = useMemo<PdfTarget>(() => {
    if (!selected || !selectedEvidence) return { page: 0 };
    const f = field === null ? undefined : selected.fields[field];
    const e = f && selectedEvidence.fields[field!].page ? selectedEvidence.fields[field!] : selectedEvidence.address;
    return { page: e.page ?? 1, items: e.items, quote: f?.source?.quote ?? selected.source.quote };
  }, [selected, selectedEvidence, field]);

  const now = selectedEvidence && (field === null ? selectedEvidence.address : selectedEvidence.fields[field]);
  const gap = !target && now && now.status !== "found" ? now.reason ?? (now.status === "edited" ? "You edited this value, so there is no passage for it." : undefined) : undefined;

  const total = map.registers.length;
  const deviceIssues = issues.filter((i) => i.register === undefined && i.step === undefined);
  const commands: Command[] = dialog !== "commands" ? [] : [
    ...(selected ? [
      { label: selected.approved ? "Withdraw approval" : "Approve register", hint: selected.name, keys: "A", run: approve },
      { label: "Edit name", keys: "E", run: editName },
      { label: "Add field", hint: selected.name, run: addField },
      ...(field !== null ? [{ label: "Remove field", hint: selected.fields[field]?.name, run: removeField }] : []),
      { label: "Remove register", hint: selected.name, run: removeRegister },
    ] : []),
    { label: "Next register", keys: "N", run: () => step(1) },
    { label: "Previous register", keys: "P", run: () => step(-1) },
    { label: "Generate C", run: generate },
    { label: "Save map as JSON", run: saveMap },
    { label: "Open PDF", run: () => picker.current?.click() },
    { label: "Undo", keys: "Ctrl Z", run: () => travel(undo) },
    { label: "Redo", keys: "Ctrl Y", run: () => travel(redo) },
    { label: "Add register", run: addRegister },
    { label: "Switch between light and dark", run: toggleTheme },
    { label: "Keyboard shortcuts", keys: "?", run: () => setDialog("shortcuts") },
    { label: "Device", run: () => go("device") },
    { label: "Init steps", run: () => go("init") },
    { label: "Back to the start page", run: onClose },
    ...map.registers.map((r, i) => ({ label: r.name, hint: r.address, run: () => go(i) })),
    ...map.registers.flatMap((r, i) => r.fields.map((f, j) => ({ label: f.name, hint: `${r.name}, bits ${f.bits}`, run: () => go(i, j) }))),
  ];

  const paneClass = (p: Pane) => `min-h-0 min-w-0 ${pane === p ? "" : "max-lg:hidden"}`;
  const status = (i: number) => {
    const n = errors(i);
    const fields = map.registers[i].fields.length;
    if (n) return { icon: "error", text: n === 1 ? "1 error" : `${n} errors`, color: "text-error" } as const;
    if (map.registers[i].approved) return { icon: "approved", text: "approved", color: "text-ok" } as const;
    if (evidence[i].overall === "missing") return { icon: "warning", text: "not found", color: "text-warn" } as const;
    if (own(i).length) return { icon: "warning", text: "check", color: "text-warn" } as const;
    return { icon: "open", text: fields === 1 ? "1 field" : fields ? `${fields} fields` : "no fields", color: "text-muted" } as const;
  };
  const bar = selected && (
    <div className="flex shrink-0 items-center gap-2 border-t border-line bg-panel px-4 py-3 lg:px-7">
      <button className="btn btn-main max-lg:flex-1" onClick={approve}>{selected.approved ? "Withdraw approval" : "Approve"} <kbd className="kbd">A</kbd></button>
      <button className="btn max-lg:flex-1" onClick={() => step(1)}>Next <kbd className="kbd">N</kbd></button>
      <button className="btn max-lg:hidden" onClick={editName}>Edit <kbd className="kbd">E</kbd></button>
      <span className="ml-auto text-muted max-lg:hidden">{total - open} of {total} approved</span>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col">
      <h1 className="sr-only">Review of {map.device.name}</h1>
      <p className="sr-only" aria-live="polite">{total - open} of {total} registers approved</p>
      <input ref={picker} type="file" accept="application/pdf" className="hidden" aria-label="Open PDF"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onOpenPdf(f); }} />

      <header className="flex h-12 shrink-0 items-center gap-2 px-4 max-lg:h-14 max-sm:px-2">
        <button className="flex items-center gap-2 text-lg font-bold tracking-tight max-lg:h-11 max-sm:px-2" onClick={onClose} title="Back to the start page">
          <Mark key={acks} className={`size-6 ${acks ? "animate-dip" : ""}`} /><span className="max-sm:sr-only">Ackbit</span>
        </button>
        <span aria-hidden className="px-1 text-control max-sm:hidden">/</span>
        <span className="truncate font-semibold">{map.device.name}</span>
        <span className="truncate text-muted max-md:hidden">{[map.device.vendor, map.device.bus === "I2C" ? "I²C" : "SPI", `${map.device.word_size_bits}-bit`].filter(Boolean).join(", ")}</span>
        <button className="btn ml-auto justify-start font-normal text-muted max-lg:w-11 max-lg:justify-center max-lg:px-0 lg:w-62" aria-label="Find or run a command" onClick={() => setDialog("commands")}>
          <Icon name="search" /><span className="max-lg:hidden">Find or run a command</span><kbd className="kbd ml-auto">Ctrl K</kbd>
        </button>
        <button className="btn btn-icon" aria-label="Undo" disabled={history.past.length === 0} onClick={() => travel(undo)}><Icon name="undo" /></button>
        <button className="btn btn-icon max-sm:hidden" aria-label="Redo" disabled={history.future.length === 0} onClick={() => travel(redo)}><Icon name="redo" /></button>
        <ThemeToggle className="max-sm:hidden" />
        <button className="btn btn-main" onClick={generate}>Generate C</button>
      </header>

      {/* The list offers the same targets to keyboards and screen readers. */}
      <div aria-hidden className={`flex shrink-0 border-b border-line px-4 ${total > 32 ? "gap-px sm:gap-0.5" : "gap-0.75"}`}>
        {map.registers.map((r, i) => (
          <button key={i} tabIndex={-1} title={`${r.address} ${r.name}, ${status(i).text}`} onClick={() => go(i)} className="group flex h-6 min-w-0 flex-1 items-center">
            <i className={`w-full rounded-full group-hover:h-2 ${view === i ? "h-2" : "h-1"} ${
              { error: "bg-error", approved: "bg-ok", warning: "bg-warn", open: view === i ? "bg-ink" : "bg-control/45" }[status(i).icon]}`} />
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)_minmax(320px,392px)] 2xl:grid-cols-[288px_minmax(0,1fr)_minmax(320px,36%)]">
        <nav aria-label="Registers" className={`${paneClass("list")} flex flex-col border-line lg:border-r`}>
          <div className="relative p-3 pb-1">
            <input ref={search} type="search" className="input" placeholder="Search registers and fields" aria-label="Search registers"
              value={query} onChange={(e) => setQuery(e.target.value)} />
            {!query && <kbd className="kbd absolute top-5 right-5">/</kbd>}
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
            <button className="row" aria-current={view === "device"} onClick={() => go("device")}>
              <Icon name="device" className="text-muted" /><span>Device</span>
              {deviceIssues.length > 0 && <span className="text-xs font-normal text-error">needs a decision</span>}
            </button>
            <button className="row" aria-current={view === "init"} onClick={() => go("init")}>
              <Icon name="steps" className="text-muted" /><span>Init steps</span>
              <span className="text-xs font-normal text-muted">{map.init_steps.filter((s) => s.approved).length} of {map.init_steps.length}</span>
            </button>
            {open === 0 && (
              <button className="row" aria-current={view === "done"} onClick={() => go("done")}><Icon name="approved" className="text-ok" /><span>Summary</span></button>
            )}
            {groups.filter((g) => g.items.length > 0).map((g) => (
              <section key={g.name} aria-label={g.name}>
                <h2 className="flex justify-between px-2 pt-4 pb-1.5 text-xs font-medium text-muted"><span>{g.name}</span><span>{g.items.length}</span></h2>
                <ul>
                  {g.items.map((i) => {
                    const s = status(i);
                    return (
                      <li key={i}>
                        <button className="row" aria-current={view === i} onClick={() => go(i)}>
                          <Icon name={s.icon} className={s.color} />
                          <span className="truncate"><span className="mr-2 inline-block min-w-9.5 font-mono text-xs font-normal text-muted">{map.registers[i].address}</span>{map.registers[i].name}</span>
                          <span className={`text-xs font-normal ${s.color}`}>{s.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {visible.length === 0 && <p className="p-2 pt-4 text-muted">Nothing matches “{query}”.</p>}
            <button className="row mt-3 text-muted" onClick={addRegister}><Icon name="plus" /><span>Add register</span></button>
          </div>
        </nav>

        <main className={`${paneClass("detail")} flex flex-col bg-panel`}>
          {notice && (
            <p role="alert" className={`flex shrink-0 items-center gap-3 border-b border-line px-4 py-2 lg:px-7 ${notice.undo ? "bg-raised" : "text-error"}`}>
              {!notice.undo && <Icon name="error" />}{notice.text}
              {notice.undo && <button className="font-semibold underline underline-offset-2 max-lg:min-h-11" onClick={() => travel(undo)}>Undo</button>}
            </p>
          )}
          <section ref={detail} aria-label={selected?.name ?? "Details"} className="min-h-0 flex-1 overflow-auto">
            <div key={view} className="animate-enter p-4 lg:h-full lg:px-7 lg:pt-5">
              {typeof view === "number" && (
                <RegisterDetail map={map} index={view} field={field} hovered={hovered} issues={issues} evidence={evidence[view]}
                  onField={pickField} onHover={setHovered} onShow={show}
                  onRegister={(patch) => edit((m) => editRegister(m, view, patch))}
                  onEditField={(j, patch) => edit((m) => editField(m, view, j, patch))}
                  onAddField={addField} onRemoveField={removeField} onRemove={removeRegister} />
              )}
              {view === "device" && <DevicePanel device={map.device} issues={deviceIssues} onChange={(patch) => edit((m) => ({ ...m, device: { ...m.device, ...patch } }))} />}
              {view === "init" && (
                <InitPanel map={map} onChange={(init_steps) => edit((m) => ({ ...m, init_steps }))}
                  onPage={(page, quote) => { setTarget({ page, quote }); setPane("source"); }} />
              )}
              {view === "done" && <Summary map={map} evidence={evidence} onOpen={go} onInit={() => go("init")} onGenerate={generate} />}
              {view === "code" && <CodePanel files={files} zipName={`${deviceSlug(map.device.name)}-driver.zip`} onDownload={() => count("code_downloaded", map)} />}
            </div>
          </section>
          {bar}
        </main>

        <aside aria-label="Datasheet" className={`${paneClass("source")} flex flex-col border-line lg:border-l`}>
          <div className="min-h-0 flex-1">
            <PdfPane pdf={pdf} target={target ?? auto} gap={gap} device={map.device.name} register={selected} evidence={selectedEvidence} field={field} hovered={hovered}
              onField={pickField} onHover={setHovered} onOpen={() => picker.current?.click()} error={pdfError} onPage={(page) => setTarget({ page })} />
          </div>
          <div className="lg:hidden">{bar}</div>
        </aside>
      </div>

      <div role="group" aria-label="Views" className="grid shrink-0 grid-cols-3 border-t border-line bg-panel lg:hidden">
        {([["list", "Registers"], ["detail", view === "code" ? "Code" : "Check"], ["source", "Datasheet"]] as const).map(([p, label]) => (
          <button key={p} aria-pressed={pane === p} onClick={() => setPane(p)}
            className={`min-h-12 border-t-2 -outline-offset-2 ${pane === p ? "border-ink font-semibold" : "border-transparent text-muted"}`}>{label}</button>
        ))}
      </div>

      {dialog === "commands" && <CommandMenu commands={commands} onClose={() => setDialog((d) => (d === "commands" ? null : d))} />}
      {dialog === "shortcuts" && <ShortcutHelp onClose={() => setDialog(null)} />}
    </div>
  );
}
