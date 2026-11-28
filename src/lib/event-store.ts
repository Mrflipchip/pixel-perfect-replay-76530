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
