import { OPEN, type Facts } from "@/lib/onboarding.logic";

/** An event as the organiser sees it on My events. Keys only ever reach the owner. */
export type MyEvent = {
  id: string;
  name: string;
  date: string | null;
  city: string | null;
  venue: string | null;
  capacity: number | null;
  source: string;
  organiserKey: string;
  doorKey: string;
  guests: number;
  usesRippleDoor: boolean;
  /** The code in the crew sign up link, when the event has one. */
  crewCode?: string | null;
};

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

const val = (s: string | undefined) => {
  const t = s?.trim();
  return t && t !== OPEN ? t : null;
};

/** The row onboarding writes when an organiser saves their event. Blank or skipped answers stay empty. */
export function eventRowFromFacts(f: Facts) {
  const date = val(f.date);
  const people = Number(val(f.people)?.replace(/[^\d.]/g, ""));
  return {
    name: (val(f.name) ?? "My event").slice(0, 120),
    event_date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    venue: val(f.venue)?.slice(0, 160) ?? null,
    city: val(f.address)?.slice(0, 160) ?? null,
    capacity: Number.isFinite(people) && people > 0 ? Math.round(people) : null,
  };
}

/** Fill only what an imported event is missing, so the import always wins. */
export function gapsOnly(existing: Partial<ReturnType<typeof eventRowFromFacts>>, fromFacts: ReturnType<typeof eventRowFromFacts>) {
  const out: Partial<ReturnType<typeof eventRowFromFacts>> = {};
  if (!existing.event_date && fromFacts.event_date) out.event_date = fromFacts.event_date;
  if (!existing.venue && fromFacts.venue) out.venue = fromFacts.venue;
  if (!existing.city && fromFacts.city) out.city = fromFacts.city;
  if (!existing.capacity && fromFacts.capacity) out.capacity = fromFacts.capacity;
  return out;
}

/** Upcoming soonest first, then undated, then past most recent first. */
export function splitEvents(events: MyEvent[], now: Date) {
  const today = now.toISOString().slice(0, 10);
  const upcoming = events.filter((e) => !e.date || e.date >= today).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const past = events.filter((e) => e.date && e.date < today).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return { upcoming, past };
}

export function daysUntil(date: string | null, now: Date): number | null {
  if (!date) return null;
  const d = new Date(`${date}T00:00:00`);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - start.getTime()) / 86_400_000);
}

export function whenLabel(date: string | null, now: Date): string {
  const n = daysUntil(date, now);
  if (n == null) return "No date yet";
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n > 1) return `In ${n} days`;
  return n === -1 ? "Yesterday" : `${-n} days ago`;
}

/** Where each tool lives for one event. The private keys travel inside the owner's own links. */
export function eventLinks(e: Pick<MyEvent, "id" | "organiserKey" | "doorKey" | "usesRippleDoor">) {
  const key = encodeURIComponent(e.organiserKey);
  return {
    emails: `/emails?key=${key}`,
    crew: `/crew?key=${key}`,
    venues: `/venues?event=${encodeURIComponent(e.id)}&key=${key}`,
    ...(e.usesRippleDoor ? { door: `/checkin?key=${encodeURIComponent(e.doorKey)}` } : {}),
  };
}

/** Only same site paths, so a sign in link can never send someone elsewhere. */
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(next) ? next : "/events";
}
