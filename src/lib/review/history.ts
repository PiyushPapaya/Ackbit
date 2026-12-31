import type { RegisterMap } from "@/lib/schema/registerMap";

export interface History { map: RegisterMap; past: RegisterMap[]; future: RegisterMap[]; lastKey?: string; }

const LIMIT = 200;

export const startHistory = (map: RegisterMap): History => ({ map, past: [], future: [] });

/** Changes with the same key (typing in one input) become a single undo step. */
export function change(h: History, map: RegisterMap, key?: string): History {
  if (key && key === h.lastKey) return { ...h, map, future: [] };
  return { map, past: [...h.past, h.map].slice(-LIMIT), future: [], lastKey: key };
}

export function undo(h: History): History {
  const map = h.past.at(-1);
  return map ? { map, past: h.past.slice(0, -1), future: [h.map, ...h.future] } : h;
}

export function redo(h: History): History {
  const [map, ...future] = h.future;
  return map ? { map, past: [...h.past, h.map], future } : h;
}
