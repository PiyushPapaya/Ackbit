"use client";
import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import type { Evidence, EvidenceStatus } from "@/lib/evidence/match";
import type { Issue } from "@/lib/validate/validateMap";

export const STATUS: Record<EvidenceStatus, { text: string; color: string; icon?: IconName }> = {
  found: { text: "found", color: "text-ok", icon: "approved" },
  missing: { text: "not found", color: "text-warn", icon: "warning" },
  edited: { text: "edited by you", color: "text-muted" },
  // Said once in the datasheet pane, so only the page number is shown next to the value.
  unchecked: { text: "", color: "text-muted" },
};

export function EvidenceLink({ evidence, onShow }: { evidence?: Evidence | null; onShow: (e: Evidence) => void }) {
  if (!evidence) return null;
  const { text, color, icon } = STATUS[evidence.status];
  const label = [text, evidence.page && `page ${evidence.page}`].filter(Boolean).join(", ");
  const body = <>{icon && <Icon name={icon} className="size-3.5 self-center" />}{label}</>;
  const look = `inline-flex items-baseline gap-1 text-xs font-normal ${color}`;
  if (!label) return null;
  return evidence.page
    ? <button type="button" title={evidence.reason} onClick={() => onShow(evidence)} className={`${look} underline-offset-2 hover:underline max-lg:min-h-11`}>{body}</button>
    : <span title={evidence.reason} className={look}>{body}</span>;
}

export function Findings({ issues }: { issues: Pick<Issue, "severity" | "message">[] }) {
  if (issues.length === 0) return null;
  return (
    <ul aria-label="Findings" className="space-y-1">
      {issues.map((i, n) => (
        <li key={n} className={`flex gap-2 ${i.severity === "error" ? "text-error" : "text-warn"}`}>
          <Icon name={i.severity} className="mt-0.5" />
          <span className="min-w-0 wrap-anywhere">{i.severity === "error" ? "Error: " : "Check: "}{i.message}</span>
        </li>
      ))}
    </ul>
  );
}

/** Text that turns into an input in the same place. Enter or leaving confirms, Escape restores. */
export function Value({ value, label, onChange, empty = "empty", className = "", editKey }: {
  value: string; label: string; onChange: (value: string) => void; empty?: string; className?: string;
  /** Lets the E shortcut find this value. */
  editKey?: "register" | "field";
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  function close(save: boolean) {
    if (save && draft !== null && draft.trim() !== value) onChange(draft.trim());
    setDraft(null);
  }
  if (draft === null) {
    return (
      <button ref={button} type="button" data-edit={editKey} aria-label={`${label}: ${value || empty}. Edit`} onClick={() => setDraft(value)}
        className={`value ${className} ${value ? "" : "text-muted"}`}>{value || empty}</button>
    );
  }
  return (
    <input autoFocus aria-label={label} value={draft} size={Math.max(draft.length, 3)}
      onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value)} onBlur={() => close(true)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        close(e.key === "Enter");
        // The button is back after this update.
        setTimeout(() => button.current?.focus());
      }}
      className={`value field-sizing-content border-control bg-bg outline-2 outline-offset-0 outline-ink max-lg:text-lg ${className}`} />
  );
}

/** The same for a fixed set of values. */
export function Choice<T extends string>({ value, label, options, onChange }: {
  value: T; label: string; options: [T, string][]; onChange: (value: T) => void;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)} className="value field-sizing-content appearance-none pr-2.5 max-lg:text-lg">
      {options.map(([v, text]) => <option key={v} value={v} className="bg-panel">{text}</option>)}
    </select>
  );
}
