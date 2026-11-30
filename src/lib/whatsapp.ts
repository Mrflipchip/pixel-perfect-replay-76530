import type { Event } from "@/lib/event";

/**
 * Organiser texting over WhatsApp: pure rules only, so they stay testable.
 * The organiser texts the Ripple number, Ripple reads one change out of the text,
 * asks them to tap Confirm, and only then touches the event.
 */

export const CHANGE_KINDS = ["start_time", "date", "venue", "capacity", "note"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type ProposedChange = { kind: ChangeKind; value: string };
export type ChangeStatus = "pending" | "confirmed" | "cancelled" | "expired";

/** Digits only, with the country code. Returns null for anything WhatsApp could not deliver to. */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let s = raw.trim().replace(/[\s().\-]/g, "");
  if (s.startsWith("+")) s = s.slice(1);
  else if (s.startsWith("00")) s = s.slice(2);
  return /^[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** Only the last four digits, so a phone never shows in full on a shared screen. */
export function maskPhone(phone: string | null): string | null {
  return phone ? `+${"•".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}` : null;
}

/** A tap to chat link with the message already typed. */
export function waLink(number: string, text = ""): string {
  const n = normalisePhone(number) ?? "";
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function formatTime(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDay(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace(",", "");
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utcDay = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

function validDate(y: number, m: number, d: number): Date | null {
  const out = new Date(Date.UTC(y, m, d));
  return out.getUTCFullYear() === y && out.getUTCMonth() === m && out.getUTCDate() === d ? out : null;
}

/** A day in the future from a phrase like "12 Dec", "December 12th", "friday", "tomorrow" or "2026-12-12". */
export function parseDay(phrase: string, now: Date): string | null {
  const p = phrase.toLowerCase().replace(/[,]/g, " ").replace(/\s+/g, " ").trim();
  const today = utcDay(now);
  const isoMatch = p.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const d = validDate(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return d && d >= today ? iso(d) : null;
  }
  if (/\btomorrow\b/.test(p)) return iso(new Date(today.getTime() + 86_400_000));
  if (/\btoday\b|\btonight\b/.test(p)) return iso(today);
  const monthName = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
  const dayFirst = p.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${monthName}(?: (\\d{4}))?\\b`));
  const monthFirst = p.match(new RegExp(`\\b${monthName} (\\d{1,2})(?:st|nd|rd|th)?(?: (\\d{4}))?\\b`));
  const parts = dayFirst ? { d: Number(dayFirst[1]), m: dayFirst[2] ?? "", y: dayFirst[3] } : monthFirst ? { d: Number(monthFirst[2]), m: monthFirst[1] ?? "", y: monthFirst[3] } : null;
  if (parts) {
    const m = MONTHS.indexOf(parts.m.slice(0, 3));
    if (parts.y) {
      const d = validDate(+parts.y, m, parts.d);
      return d && d >= today ? iso(d) : null;
    }
    const thisYear = validDate(today.getUTCFullYear(), m, parts.d);
    if (thisYear && thisYear >= today) return iso(thisYear);
    const nextYear = validDate(today.getUTCFullYear() + 1, m, parts.d);
    return nextYear ? iso(nextYear) : null;
  }
  const weekday = p.match(/\b(next )?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*\b/);
  if (weekday) {
    const target = DAYS.findIndex((d) => d.startsWith((weekday[2] ?? "").slice(0, 3)));
    let ahead = (target - today.getUTCDay() + 7) % 7 || 7;
    if (weekday[1] && ahead < 7) ahead += 7;
    return iso(new Date(today.getTime() + ahead * 86_400_000));
  }
  return null;
}

/** "7:30", "7.30pm", "19:30", "7pm". Hours without am or pm from 1 to 11 are read as evening, which the Confirm step lets the organiser catch. */
export function parseClock(hour: string, minute: string | undefined, suffix: string | undefined): string | null {
  let h = Number(hour);
  const m = minute ? Number(minute) : 0;
  if (!Number.isInteger(h) || m > 59) return null;
  const s = suffix?.replace(/\./g, "").toLowerCase();
  if (s === "am" || s === "pm") {
    if (h < 1 || h > 12) return null;
    if (s === "am") h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
  } else {
    if (h > 23) return null;
    if (h >= 1 && h <= 11) h += 12;
  }
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const clean = (s: string) => s.trim().replace(/^["'“‘]+|["'”’]+$/g, "").replace(/[.!\s]+$/, "").trim();

/** Reads one change out of what the organiser texted. Returns null when it isn't sure. */
export function parseOrganiserText(text: string, now: Date): ProposedChange | null {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || t.length > 600) return null;

  const note = t.match(/^(?:tell|let|message|text|remind) (?:everyone|everybody|all|all guests|guests|the guests|attendees|people)(?: know)?(?: that)?[\s:,]+(.{3,500})$/i)
    ?? t.match(/^(?:announce|announcement|note for guests|note)\s*[:\-]?\s+(.{3,500})$/i);
  if (note) return { kind: "note", value: clean(note[1] ?? "") };

  const venue = t.match(/\bvenue\b(?: is| will be| now| has)?(?: changed| moved| moving| changing)?(?: to| is| :|:)?\s+(?:now\s+)?(.{2,120})$/i);
  if (venue) {
    const v = clean((venue[1] ?? "").replace(/^(?:to|is)\s+/i, ""));
    if (v.length >= 2) return { kind: "venue", value: v };
  }

  const time = t.match(/\b(?:start(?:s|ing)?(?: time)?|kick(?:s|ing)? ?off|doors(?: open)?|begin(?:s|ning)?)\b[^0-9]{0,20}?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?![\d])(?!\s*(?:st|nd|rd|th)?\s*(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i);
  if (time) {
    const at = parseClock(time[1] ?? "", time[2], time[3]);
    if (at) return { kind: "start_time", value: at };
  }

  const cap = t.match(/\b(?:cap(?:acity)?|limit|max(?:imum)?|headcount|numbers?)\b[^0-9]{0,15}(\d{1,5})\b/i)
    ?? t.match(/\b(?:make it|room for|space for|up to)\s+(\d{1,5})\s*(?:people|guests|spots|places|tickets)?\b/i);
  if (cap) {
    const n = Number(cap[1]);
    if (n >= 1 && n <= 20000) return { kind: "capacity", value: String(n) };
  }

  const move = t.match(/\b(?:date|move|moving|moved|push|pushing|change|reschedule|postpone|start(?:s|ing)?|happen(?:s|ing)?)\b.*?\b(?:to|for|on|until)\b\s+(.+)$/i);
  if (move) {
    const day = parseDay(move[1] ?? "", now);
    if (day) return { kind: "date", value: day };
  }
  return null;
}

/** One line naming the change, as the event home and the replies show it. */
export function changeSummary(c: ProposedChange): string {
  switch (c.kind) {
    case "start_time": return `Start time ${formatTime(c.value)}`;
    case "date": return `Date ${formatDay(c.value)}`;
    case "venue": return `Venue ${c.value}`;
    case "capacity": return `Capacity ${c.value} people`;
    case "note": return `Note for guests: "${c.value}"`;
  }
}

/** The question Ripple sends back before changing anything. */
export function confirmQuestion(c: ProposedChange, eventName: string): string {
  const lead = (() => {
    switch (c.kind) {
      case "start_time": return `Change the start time of ${eventName} to ${formatTime(c.value)}?`;
      case "date": return `Move ${eventName} to ${formatDay(c.value)}?`;
      case "venue": return `Change the venue for ${eventName} to ${c.value}?`;
      case "capacity": return `Set ${eventName} to ${c.value} people?`;
      case "note": return `Save this note for the guests of ${eventName}?\n\n"${c.value}"\n\nIt won't be sent to anyone yet.`;
    }
  })();
  return `${lead}\n\nNothing changes until you tap Confirm.`;
}

export function doneReply(c: ProposedChange): string {
  return c.kind === "note"
    ? "Saved. It's on your event home, and no guest gets it until you send it."
    : `Done. ${changeSummary(c)} is now on your event home.`;
}

export const HELP_TEXT = [
  "Text me a change to your event and I'll check it with you first. For example:",
  "• Move the start to 7:30pm",
  "• Move it to Friday 12 Dec",
  "• Venue is The Yard, Shoreditch",
  "• Capacity 120",
  "• Tell everyone doors open at 7",
].join("\n");

export const NOT_LINKED_TEXT = "This number isn't linked to an event on Ripple yet. Open your event home and add it under Text your event.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const buttonId = (action: "confirm" | "cancel", changeId: string) => `${action}:${changeId}`;
export function parseButtonId(id: string | undefined): { action: "confirm" | "cancel"; changeId: string } | null {
  const m = id?.match(/^(confirm|cancel):(.+)$/);
  const changeId = m?.[2] ?? "";
  return m && UUID.test(changeId) ? { action: m[1] as "confirm" | "cancel", changeId } : null;
}

export const isHelp = (text: string) => /^\s*(help|hi|hey|hello|start|menu|\?)\s*[!.?]*\s*$/i.test(text);

export type Inbound = { id: string; from: string; name: string | null } & (
  | { type: "text"; text: string }
  | { type: "button"; buttonId: string }
  | { type: "other" }
);

/** Every message in one webhook delivery. Status updates and anything malformed are skipped. */
export function parseWebhook(body: unknown): Inbound[] {
  const out: Inbound[] = [];
  const b = body as { object?: string; entry?: { changes?: { field?: string; value?: { contacts?: { wa_id?: string; profile?: { name?: string } }[]; messages?: Record<string, unknown>[] } }[] }[] };
  if (b?.object !== "whatsapp_business_account" || !Array.isArray(b.entry)) return out;
  for (const entry of b.entry) {
    for (const change of entry?.changes ?? []) {
      if (change?.field !== "messages") continue;
      const contacts = change.value?.contacts ?? [];
      for (const raw of change.value?.messages ?? []) {
        const m = raw as { id?: unknown; from?: unknown; type?: unknown; text?: { body?: unknown }; interactive?: { type?: unknown; button_reply?: { id?: unknown } }; button?: { payload?: unknown } };
        const from = typeof m.from === "string" ? normalisePhone(m.from) : null;
        if (typeof m.id !== "string" || !from || m.id.length > 200) continue;
        const name = contacts.find((c) => c.wa_id === m.from)?.profile?.name ?? null;
        const base = { id: m.id, from, name: typeof name === "string" ? name.slice(0, 100) : null };
        if (m.type === "text" && typeof m.text?.body === "string") out.push({ ...base, type: "text", text: m.text.body.slice(0, 2000) });
        else if (m.type === "interactive" && m.interactive?.type === "button_reply" && typeof m.interactive.button_reply?.id === "string") out.push({ ...base, type: "button", buttonId: m.interactive.button_reply.id });
        else if (m.type === "button" && typeof m.button?.payload === "string") out.push({ ...base, type: "button", buttonId: m.button.payload });
        else out.push({ ...base, type: "other" });
      }
    }
  }
  return out;
}

export type LinkedEvent = { id: string; name: string; event_date: string | null };

/** When one phone runs several events, texts go to the soonest upcoming one, else the latest past one. */
export function pickEvent<T extends LinkedEvent>(events: T[], now: Date): T | null {
  const today = iso(utcDay(now));
  const day = (e: T) => e.event_date?.slice(0, 10) ?? null;
  const upcoming = events.filter((e) => !day(e) || (day(e) as string) >= today).sort((a, b) => (day(a) ?? "9999").localeCompare(day(b) ?? "9999"));
  if (upcoming[0]) return upcoming[0];
  return [...events].sort((a, b) => (day(b) ?? "").localeCompare(day(a) ?? ""))[0] ?? null;
}

/** The column a confirmed change writes. Notes are kept on the change row only, since sending them comes later. */
export type EventUpdate = { start_time?: string; event_date?: string; venue?: string; capacity?: number };
export function eventUpdateFor(c: ProposedChange): EventUpdate | null {
  switch (c.kind) {
    case "start_time": return { start_time: c.value };
    case "date": return { event_date: c.value };
    case "venue": return { venue: c.value.slice(0, 160) };
    case "capacity": return { capacity: Number(c.value) };
    case "note": return null;
  }
}

export type LiveEvent = { name: string; event_date: string | null; venue: string | null; city: string | null; capacity: number | null; start_time: string | null };

/** Puts a real event's texted details over the sample home, so a confirmed text shows up straight away. */
export function applyLiveEvent(e: Event, live: LiveEvent): Event {
  const date = live.event_date?.slice(0, 10);
  const first = e.programme[0];
  const programme = live.start_time
    ? first ? [{ ...first, time: live.start_time }, ...e.programme.slice(1)] : [{ time: live.start_time, title: "Doors open", speaker: "" }]
    : e.programme;
  return {
    ...e,
    name: live.name || e.name,
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : e.date,
    city: live.city || e.city,
    headcount: live.capacity ?? e.headcount,
    programme,
    venue: live.venue ? { ...e.venue, selected: live.venue } : e.venue,
  };
}
