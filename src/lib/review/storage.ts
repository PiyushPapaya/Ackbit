import { useSyncExternalStore } from "react";
import { RegisterMapSchema, type RegisterMap } from "@/lib/schema/registerMap";

const KEY = "ackbit:review";
const listeners = new Set<() => void>();

/** Returns false if the browser refuses to store it (private mode, quota). */
export function saveReview(map: RegisterMap): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
    listeners.forEach((l) => l());
    return true;
  } catch { return false; }
}

export function parseReview(raw: string | null): RegisterMap | null {
  try {
    // A map saved while a value was half typed is still worth restoring, so only its shape is checked.
    const map = JSON.parse(raw ?? "null");
    return map?.device && Array.isArray(map.registers) && Array.isArray(map.init_steps) ? map : null;
  } catch { return null; }
}

/** Reads a file exported by Ackbit. */
export function parseExport(text: string): RegisterMap | null {
  try { return RegisterMapSchema.safeParse(JSON.parse(text)).data ?? null; } catch { return null; }
}

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useSavedReview(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
