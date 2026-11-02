import type { Facts } from "@/lib/onboarding.logic";

const KEY = "ripple.facts";

export function saveFacts(f: Facts) {
  try { sessionStorage.setItem(KEY, JSON.stringify(f)); } catch { /* ignore */ }
}
export function loadFacts(): Facts {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Facts; } catch { return {}; }
}
