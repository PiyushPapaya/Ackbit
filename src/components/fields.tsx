"use client";
import type { Evidence, EvidenceStatus } from "@/lib/evidence/match";

export const STATUS: Record<EvidenceStatus, { text: string; short: string; color: string }> = {
  found: { text: "found in datasheet", short: "found", color: "text-ok" },
  missing: { text: "not found", short: "not found", color: "text-warn" },
  edited: { text: "edited by you", short: "edited", color: "text-muted" },
  unchecked: { text: "no PDF open", short: "no PDF", color: "text-muted" },
};

export function Labeled({ label, evidence, onShow, children }: {
  label: string; evidence?: Evidence | null; onShow?: () => void; children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="block">
        <span className="mb-1 block text-sm text-muted">{label}</span>
        {children}
      </label>
      {evidence && (
        <button type="button" onClick={onShow} title={evidence.reason}
          className={`mt-1 cursor-pointer text-left text-sm underline-offset-2 hover:underline ${STATUS[evidence.status].color}`}>
          {STATUS[evidence.status].text}{evidence.page ? `, page ${evidence.page}` : ""}
        </button>
      )}
      {evidence?.status === "missing" && <p className="text-sm text-warn">{evidence.reason}</p>}
    </div>
  );
}
