import type { RegisterEvidence } from "@/lib/evidence/match";
import type { Issue } from "@/lib/validate/validateMap";

/** Register indices, most urgent first: errors, values without evidence, warnings, the rest. */
export function reviewOrder(evidence: RegisterEvidence[], issues: Issue[]): number[] {
  const rank = evidence.map((e, i) => {
    const own = issues.filter((x) => x.register === i);
    if (own.some((x) => x.severity === "error")) return 0;
    if (e.overall === "missing") return 1;
    return own.length ? 2 : 3;
  });
  return rank.map((_, i) => i).sort((a, b) => rank[a] - rank[b] || a - b);
}

export interface Blocker { register?: number; message: string; }

/** What still stops code generation. Warnings are settled by approving the register. */
export function findBlocker(issues: Issue[], approved: boolean[]): Blocker | null {
  const error = issues.find((i) => i.severity === "error");
  if (error) return { register: error.register, message: error.message };
  const warning = issues.find((i) => i.register !== undefined && !approved[i.register]);
  return warning ? { register: warning.register, message: `Approve or fix: ${warning.message}` } : null;
}
