import type { Facts } from "@/lib/onboarding.logic";

const KEY = "ripple.facts";

export function saveFacts(f: Facts) {
  try { sessionStorage.setItem(KEY, JSON.stringify(f)); } catch { /* ignore */ }
}
export function loadFacts(): Facts {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Facts; } catch { return {}; }
}

const EVENT_KEY = "ripple.imported-event";
export function saveImportedEventId(id: string | null) {
  try { if (id) sessionStorage.setItem(EVENT_KEY, id); else sessionStorage.removeItem(EVENT_KEY); } catch { /* cache only */ }
}
export function loadImportedEventId(): string | null {
  try { return sessionStorage.getItem(EVENT_KEY); } catch { return null; }
}

/**
 * An event waiting to be saved once the organiser signs in. Kept in localStorage because
 * the sign in link usually opens in a new tab, where sessionStorage starts empty.
 */
export type PendingSave = { facts: Facts; importedEventId: string | null; sessionId: string | null; at: number };
const PENDING_KEY = "ripple.pending-save";
const PENDING_TTL = 2 * 86_400_000;
export function savePendingSave(p: Omit<PendingSave, "at">) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ ...p, at: Date.now() })); } catch { /* best effort */ }
}
export function loadPendingSave(now = Date.now()): PendingSave | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null") as PendingSave | null;
    return p && typeof p.at === "number" && now - p.at < PENDING_TTL && p.facts && typeof p.facts === "object" ? p : null;
  } catch { return null; }
}
export function clearPendingSave() {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* best effort */ }
}
