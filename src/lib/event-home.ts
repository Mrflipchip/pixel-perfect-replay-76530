import { type Event, buildTodos } from "@/lib/event";

/** The event home's three moments, from the organiser's point of view. */
export type Phase = "before" | "night" | "after";
export const PHASES: { id: Phase; label: string }[] = [
  { id: "before", label: "Before" },
  { id: "night", label: "On the night" },
  { id: "after", label: "After" },
];

const DAY = 86_400_000;

/** Event day in local time, starting at doors (18:00 unless the programme says otherwise). */
export function eventStart(e: Event): Date {
  const doors = e.programme[0]?.time ?? "18:00";
  const [h, m] = doors.split(":").map(Number);
  const d = new Date(`${e.date}T00:00:00`);
  d.setHours(h || 18, m || 0, 0, 0);
  return d;
}

/** Before until the morning of the day, on the night for the day itself, after from the next morning. */
export function phaseFor(e: Event, now: Date): Phase {
  const day = new Date(`${e.date}T00:00:00`).getTime();
  const t = now.getTime();
  if (t < day) return "before";
  if (t < day + DAY + 6 * 3_600_000) return "night";
  return "after";
}

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; past: boolean };
export function countdown(target: Date, now: Date): Countdown {
  const diff = target.getTime() - now.getTime();
  const past = diff <= 0;
  const s = Math.floor(Math.abs(diff) / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, past };
}

/** One stage name per stretch of the run up, so the header says where the organiser is. */
export const STAGES = ["Shape it", "Book it", "Fill the room", "Final week"] as const;
export function stageFor(daysLeft: number): { index: number; name: (typeof STAGES)[number] } {
  const index = daysLeft > 42 ? 0 : daysLeft > 21 ? 1 : daysLeft > 7 ? 2 : 3;
  return { index, name: STAGES[index] };
}

export type UpNextKind = "approve" | "choose" | "crew" | "task";
export type UpNext = { id: string; kind: UpNextKind; title: string; detail: string };

/** At most three things, approvals first, then choices, then gaps; the rest stays out of sight. */
export function upNext(e: Event, done: string[] = [], limit = 3): UpNext[] {
  const items: UpNext[] = [];
  e.actions.filter((a) => a.status === "draft" && a.kind === "email").forEach((a) =>
    items.push({ id: a.id, kind: "approve", title: a.title, detail: a.to ? `To ${a.to}` : "Ready to check" }),
  );
  if (!e.venue.selected && e.venue.shortlist.length) {
    const top = e.venue.shortlist.slice(0, 2).map((v) => v.name).join(" or ");
    items.push({ id: "choose-venue", kind: "choose", title: "Pick your venue", detail: top });
  }
  e.volunteers.roles.filter((r) => r.filled < r.needed).forEach((r) =>
    items.push({ id: `crew-${r.role}`, kind: "crew", title: `${r.needed - r.filled} more for ${r.role.toLowerCase()}`, detail: `${r.filled} of ${r.needed} filled` }),
  );
  buildTodos(e).filter((t) => t.source === "manual" && !t.done).forEach((t) => items.push({ id: t.id, kind: "task", title: t.text, detail: "On your list" }));
  return items.filter((i) => !done.includes(i.id)).slice(0, limit);
}

/** Everything still waiting on the organiser, for the count beside "Up next". */
export const waitingCount = (e: Event, done: string[] = []) => upNext(e, done, Infinity).length;

export type Pulse = { going: number; capacity: number; replied: number; invited: number; profiles: number; newThisWeek: number };
export const pulseShare = (n: number, of: number) => (of > 0 ? Math.min(100, Math.round((n / of) * 100)) : 0);

export type TalkReply = { id: string; title: string; body: string; action: string; done: string };

/**
 * Sample replies for the mockup's talk bar, matched on plain keywords.
 * The real version will come from the organiser's own event data.
 */
export function talkReply(text: string, e: Event, seq: number): TalkReply {
  const q = text.toLowerCase();
  const id = `r${seq}`;
  if (/remind|nudge|chase|reply|replied/.test(q))
    return { id, title: "Reminder to 41 people who haven't replied", body: `Hi, just checking you can still make ${e.name} on 10 December. Tap the link to confirm your spot.`, action: "Send reminder", done: "Reminder queued for 41 people" };
  if (/crew|help|volunteer|door|photo/.test(q))
    return { id, title: "Call out for 2 door helpers and a photographer", body: `We're short on crew for ${e.name}. Can you take a door shift or shoot photos? Reply and I'll send the details.`, action: "Send to your crew list", done: "Call out sent to your crew list" };
  if (/sponsor|northwind|money|fund/.test(q))
    return { id, title: "Follow up with Northwind Bank", body: "Hi Amara, following up on headline partnership for Founders Night. Happy to share last year's numbers.", action: "Send follow up", done: "Follow up queued for Northwind Bank" };
  if (/sales|ticket|how many|numbers|going/.test(q))
    return { id, title: "182 going, 68 spots left", body: "Sales picked up 23 this week. At this pace you fill the room about 4 days before doors.", action: "Share with your team", done: "Update shared with your team" };
  if (/venue|room|space/.test(q))
    return { id, title: "Hold The Yard for 10 December", body: "Hello, we'd like to hold the main room at The Yard for about 250 people on 10 December. Could you confirm it's free?", action: "Send enquiry", done: "Enquiry queued for The Yard" };
  return { id, title: "Added to your list", body: `"${text.trim()}" is on your list. I'll bring it back when it's time.`, action: "Keep it", done: "Kept on your list" };
}

export const TALK_SUGGESTIONS = ["Remind people who haven't replied", "Find 2 more door helpers", "How are ticket sales?"];
