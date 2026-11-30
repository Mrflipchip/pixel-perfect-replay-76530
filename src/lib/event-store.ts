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

/**
 * Files added during onboarding. The names and sizes are kept for the session; the files themselves
 * stay in this tab only, so the home can open them without uploading anything yet.
 */
export type OnboardingFile = { id: string; name: string; bytes: number };
const FILES_KEY = "ripple.files";
const fileUrls = new Map<string, string>();
export function saveOnboardingFiles(files: File[]): OnboardingFile[] {
  const kept = files.slice(0, 12).map((f, i) => {
    const id = `of-${Date.now().toString(36)}-${i}`;
    try { fileUrls.set(id, URL.createObjectURL(f)); } catch { /* opening is best effort */ }
    return { id, name: f.name.slice(0, 120), bytes: f.size };
  });
  try { sessionStorage.setItem(FILES_KEY, JSON.stringify([...loadOnboardingFiles(), ...kept].slice(-12))); } catch { /* best effort */ }
  return kept;
}
export function loadOnboardingFiles(): OnboardingFile[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(FILES_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((f): f is OnboardingFile => !!f && typeof f.id === "string" && typeof f.name === "string" && typeof f.bytes === "number") : [];
  } catch { return []; }
}
export const onboardingFileUrl = (id: string) => fileUrls.get(id);
export function clearOnboardingFiles() {
  try { sessionStorage.removeItem(FILES_KEY); } catch { /* best effort */ }
}
