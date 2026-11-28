import { z } from "zod";

type EntryEvent = { source?: string | null; luma_url?: string | null; luma_event_id?: string | null; eventbrite_event_id?: string | null };
export function usesExternalEntry(event: EntryEvent): boolean {
  return event.source === "luma" || event.source === "eventbrite" || Boolean(event.luma_url || event.luma_event_id || event.eventbrite_event_id);
}
export const EXTERNAL_ENTRY_MESSAGE = "This event uses its own check in at the door.";

export const doorKeySchema = z.string().trim().regex(/^[a-f0-9]{32}$/);
export function parsePass(raw: string): string | null {
  const token = raw.trim().replace(/^RPL1:/, "");
  return /^[a-f0-9]{32}$/.test(token) ? token : null;
}
export function maskEmail(email: string): string {
  const [local, domain] = email.trim().split("@");
  return local && domain ? `${local.slice(0, 1)}***@${domain}` : "***";
}
export function localTime(time: string): string {
  return new Date(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
export type CheckInResult =
  | { status: "ok" | "already"; id: string; name: string; time: string }
  | { status: "unknown" | "not_found" };
export const INVALID_SCANNER = "This scanner link isn't valid. Open it again from your dashboard.";
export function resultMessage(result: CheckInResult): string {
  if (result.status === "ok") return "Checked in";
  if (result.status === "already") return `Already checked in at ${localTime(result.time)}`;
  if (result.status === "not_found") return INVALID_SCANNER;
  return "Not on the list";
}
export function searchName(name: string, query: string): boolean {
  const normalise = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return normalise(name).includes(normalise(query.trim()));
}
export const SCAN_COOLDOWN_MS = 10000;
export function isRepeatScan(text: string, previous: { text: string; at: number } | null, now: number): boolean {
  return previous !== null && text === previous.text && now - previous.at < SCAN_COOLDOWN_MS;
}