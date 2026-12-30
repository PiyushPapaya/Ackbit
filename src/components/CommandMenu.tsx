"use client";
import { useEffect, useRef, useState } from "react";

export interface Command { label: string; hint?: string; keys?: string; run: () => void; }

/** Opens as a modal when mounted. Registers and fields appear next to the actions. */
export function CommandMenu({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  useEffect(() => { dialog.current?.showModal(); }, []);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = commands.filter((c) => words.every((w) => `${c.label} ${c.hint ?? ""}`.toLowerCase().includes(w))).slice(0, 60);
  const run = (c?: Command) => { if (c) { dialog.current?.close(); c.run(); } };
  const move = (to: number) => {
    const next = (to + hits.length) % Math.max(hits.length, 1);
    setActive(next);
    document.getElementById(`command-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-label="Commands"
      className="menu mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden backdrop:bg-black/45">
      <input autoFocus role="combobox" aria-expanded aria-controls="commands" aria-activedescendant={hits.length ? `command-${active}` : undefined}
        aria-label="Find a register, a field or a command" placeholder="Find a register, a field or a command" value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(active + (e.key === "ArrowDown" ? 1 : -1)); }
          if (e.key === "Enter") { e.preventDefault(); run(hits[active]); }
        }}
        className="h-12 w-full border-b border-line bg-transparent px-4 text-lg outline-none placeholder:text-muted" />
      <ul id="commands" role="listbox" aria-label="Results" className="max-h-[min(50vh,400px)] overflow-auto p-1.5">
        {hits.map((c, i) => (
          <li key={i} id={`command-${i}`} role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={() => run(c)}
            className={`flex h-9 cursor-pointer items-center gap-3 rounded-control px-2.5 max-lg:h-11 ${i === active ? "bg-raised" : ""}`}>
            <span className="truncate">{c.label}</span>
            {c.hint && <span className="truncate text-xs text-muted">{c.hint}</span>}
            {c.keys && <kbd className="kbd ml-auto shrink-0">{c.keys}</kbd>}
          </li>
        ))}
      </ul>
      {hits.length === 0 && <p className="px-4 pb-4 text-muted">Nothing matches “{query}”.</p>}
    </dialog>
  );
}

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const keys = [
    ["Approve and go to the next register", "A"], ["Next register", "N"], ["Previous register", "P"], ["Previous or next bit field", "← →"],
    ["Edit the name, then Tab to other values", "E"], ["Search the list", "/"], ["Find or run a command", "Ctrl K"], ["Undo", "Ctrl Z"], ["Redo", "Ctrl Y"], ["Show this list", "?"],
  ];
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="shortcuts"
      className="menu m-auto w-[calc(100%-2rem)] max-w-md backdrop:bg-black/45">
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between"><h2 id="shortcuts" className="text-lg font-semibold">Keyboard shortcuts</h2>
          <button className="btn" onClick={() => dialog.current?.close()}>Close</button></div>
        <dl>{keys.map(([text, key]) => <div key={key} className="flex justify-between gap-4 border-b border-line py-2 last:border-0"><dt>{text}</dt><dd><kbd className="font-mono text-xs">{key}</kbd></dd></div>)}</dl>
      </div>
    </dialog>
  );
}
