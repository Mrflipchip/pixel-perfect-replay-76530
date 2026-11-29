import { z } from "zod";
import { displayEmailDate, escapeHtml, eventTimezone, isTestAddress, PUBLIC_ORIGIN, type EmailEvent, type RenderedEmail } from "./guest-emails";

// Pure volunteer rules: role drafts, rota maths, emails, sign up checks and pool matching.
// Server functions only load and save rows, so everything here stays testable.

export const VOLUNTEER_STATUSES = ["invited", "applied", "confirmed", "declined"] as const;
export type VolunteerStatus = typeof VOLUNTEER_STATUSES[number];
export const VOLUNTEER_SOURCES = ["own_crowd", "signup", "pool"] as const;
export type VolunteerSource = typeof VOLUNTEER_SOURCES[number];
export const VOLUNTEER_EMAIL_KINDS = ["invite", "nudge", "accepted", "declined", "shift"] as const;
export type VolunteerEmailKind = typeof VOLUNTEER_EMAIL_KINDS[number];
export const VOLUNTEER_EMAIL_LABELS: Record<VolunteerEmailKind, string> = { invite: "Invite", nudge: "Nudge", accepted: "You're in", declined: "Roles filled", shift: "Your shift" };
export const VOLUNTEER_EMAIL_TIMING: Record<VolunteerEmailKind, string> = {
  invite: "When you invite someone you know",
  nudge: "3 days after an invite with no reply",
  accepted: "When you confirm an applicant",
  declined: "When you say no to an applicant",
  shift: "2 days before the event, to everyone confirmed",
};
export const STATUS_LABELS: Record<VolunteerStatus, string> = { invited: "Invited", applied: "Applied", confirmed: "Confirmed", declined: "Declined" };
export const SOURCE_LABELS: Record<VolunteerSource, string> = { own_crowd: "Your crowd", signup: "Sign up page", pool: "Crew pool" };
export const PERK = "Help for an hour and get in free";

export const volunteerTokenSchema = z.string().trim().regex(/^[a-f0-9]{32}$/);
export const volunteerCodeSchema = z.string().trim().regex(/^[a-f0-9]{16}$/);
const text = (max: number) => z.string().trim().max(max);
export const roleInputSchema = z.object({ name: text(60).min(1, "Give the role a name"), brief: text(600).default("") });
export const shiftInputSchema = z.object({
  role_id: z.string().uuid(), starts_at: z.string().datetime({ offset: true }), ends_at: z.string().datetime({ offset: true }),
  needed: z.number().int().min(1).max(50), location: text(200).default(""),
}).refine(s => new Date(s.ends_at) > new Date(s.starts_at), { message: "The shift must end after it starts", path: ["ends_at"] });
export const personInputSchema = z.object({ name: text(100).min(1), email: z.string().trim().toLowerCase().email().max(254) });
export const signupInputSchema = z.object({
  code: volunteerCodeSchema, name: text(100).min(1, "Add your name"), email: z.string().trim().toLowerCase().email("Add a valid email").max(254),
  role_id: z.string().uuid().nullable().default(null), availability: text(300).default(""), pool_opt_in: z.boolean().default(false),
  website: z.string().max(0).default(""), // Hidden field. Bots fill it, people do not.
});
export const briefSettingsSchema = z.object({ contact: text(200).default(""), meeting_point: text(200).default("") });

export type Role = { id: string; name: string; brief: string; sort: number };
export type Shift = { id: string; role_id: string; starts_at: string; ends_at: string; needed: number; location: string | null };
export type Volunteer = { id: string; name: string; email: string; source: string; status: string; preferred_role_id: string | null; shift_id: string | null; availability: string | null; token: string; pool_opt_in: boolean; responded_at: string | null; checked_in_at: string | null; created_at: string };
export type VolunteerEvent = EmailEvent & { capacity?: number | null; volunteer_contact?: string | null; volunteer_meeting_point?: string | null };
export type EmailLog = { volunteer_id: string; kind: string; status: string; created_at: string; sent_at: string | null };
export type PoolMember = { id: string; name: string; email: string; city: string | null; roles: string[]; shifts_done: number; opted_in: boolean };
export type Club = { id: string; city: string; name: string; kind: string; focus: string; size_band: string; best_time: string; contact_label: string; tags: string[]; is_sample: boolean };

/** Starter roles drafted from the plan (F15). Counts scale with the expected headcount. */
export function draftRoles(headcount: number | null | undefined): { name: string; brief: string; needed: number; offsetMinutes: number; minutes: number }[] {
  const people = headcount && headcount > 0 ? headcount : 60;
  const per = (n: number) => Math.max(1, Math.ceil(people / n));
  return [
    { name: "Setup", brief: "Arrive before doors to lay out chairs, signs and the welcome table. Pack away at the end if you can stay.", needed: per(50), offsetMinutes: -90, minutes: 75 },
    { name: "Check in", brief: "Greet guests at the door, find their name on the list or scan their pass, and point them inside.", needed: per(60), offsetMinutes: -30, minutes: 90 },
    { name: "Greeter", brief: "Welcome people as they arrive, introduce newcomers to someone and keep the room friendly.", needed: per(40), offsetMinutes: 0, minutes: 90 },
    { name: "Door", brief: "Keep an eye on the entrance, help late arrivals and make sure the room stays at a safe number.", needed: 1, offsetMinutes: 0, minutes: 120 },
    { name: "Photos", brief: "Take photos of the room, speakers and people talking. Share them with the organiser the next day.", needed: 1, offsetMinutes: 0, minutes: 90 },
  ];
}
export function draftShiftTimes(eventDate: string | null, offsetMinutes: number, minutes: number): { starts_at: string; ends_at: string } | null {
  if (!eventDate) return null;
  const start = new Date(new Date(eventDate).getTime() + offsetMinutes * 60000);
  if (Number.isNaN(start.getTime())) return null;
  return { starts_at: start.toISOString(), ends_at: new Date(start.getTime() + minutes * 60000).toISOString() };
}

export type ShiftSummary = Shift & { role: string; filled: number; checkedIn: number; open: number; people: { id: string; name: string; checkedIn: boolean }[] };
/** Confirmed volunteers on each shift, with gaps. Only confirmed people fill a place. */
export function rota(roles: Role[], shifts: Shift[], volunteers: Volunteer[]) {
  const byRole = new Map(roles.map(r => [r.id, r]));
  const sorted = [...shifts].sort((a, b) => (byRole.get(a.role_id)?.sort ?? 0) - (byRole.get(b.role_id)?.sort ?? 0) || a.starts_at.localeCompare(b.starts_at));
  const summaries: ShiftSummary[] = sorted.map(shift => {
    const people = volunteers.filter(v => v.shift_id === shift.id && v.status === "confirmed");
    return { ...shift, role: byRole.get(shift.role_id)?.name ?? "Role", filled: people.length, checkedIn: people.filter(p => p.checked_in_at).length, open: Math.max(0, shift.needed - people.length), people: people.map(p => ({ id: p.id, name: p.name, checkedIn: Boolean(p.checked_in_at) })) };
  });
  const needed = summaries.reduce((s, x) => s + x.needed, 0);
  const filled = summaries.reduce((s, x) => s + Math.min(x.filled, x.needed), 0);
  const confirmed = volunteers.filter(v => v.status === "confirmed");
  return {
    shifts: summaries, needed, filled, short: Math.max(0, needed - filled), full: needed > 0 && filled >= needed,
    unassigned: confirmed.filter(v => !v.shift_id || !shifts.some(s => s.id === v.shift_id)).length,
    arrived: confirmed.filter(v => v.checked_in_at).length, confirmed: confirmed.length,
    waiting: volunteers.filter(v => v.status === "applied").length, invited: volunteers.filter(v => v.status === "invited").length,
  };
}
/** Roles that still have open places, for the public sign up page. */
export function openRoles(roles: Role[], shifts: Shift[], volunteers: Volunteer[]) {
  const r = rota(roles, shifts, volunteers);
  return [...roles].sort((a, b) => a.sort - b.sort).map(role => {
    const roleShifts = r.shifts.filter(s => s.role_id === role.id);
    return { id: role.id, name: role.name, brief: role.brief, open: roleShifts.reduce((s, x) => s + x.open, 0), shifts: roleShifts.map(s => ({ starts_at: s.starts_at, ends_at: s.ends_at, open: s.open })) };
  }).filter(role => role.open > 0);
}

/** Allowed status moves. Organisers confirm or decline; volunteers answer their own invite. */
export function canMove(from: string, to: VolunteerStatus, by: "organiser" | "volunteer"): boolean {
  if (from === to) return false;
  if (by === "volunteer") return from === "invited" && (to === "confirmed" || to === "declined");
  if (to === "invited") return false;
  if (to === "applied") return false;
  return from === "invited" || from === "applied" || (from === "confirmed" && to === "declined") || (from === "declined" && to === "confirmed");
}

/** Hide pool members' addresses from organisers until they accept, because they joined the pool, not this event. */
export function visibleEmail(v: Pick<Volunteer, "email" | "source" | "status">): string {
  if (v.source !== "pool" || v.status === "confirmed") return v.email;
  const [user = "", domain = ""] = v.email.split("@");
  return `${user.slice(0, 1)}•••@${domain}`;
}

export function shiftLink(token: string, origin = PUBLIC_ORIGIN) { return `${origin}/shift?t=${encodeURIComponent(token)}`; }
export function signupLink(code: string, origin = PUBLIC_ORIGIN) { return `${origin}/join-crew?code=${encodeURIComponent(code)}`; }

export function displayTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(value));
}
export function displayShift(shift: Pick<Shift, "starts_at" | "ends_at">, timezone: string) {
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date(shift.starts_at));
  return `${day}, ${displayTime(shift.starts_at, timezone)} to ${displayTime(shift.ends_at, timezone)}`;
}
/** Volunteers arrive 15 minutes before their shift starts. */
export function arriveBy(shift: Pick<Shift, "starts_at">) { return new Date(new Date(shift.starts_at).getTime() - 15 * 60000).toISOString(); }
/** The shift email goes 2 days before the event, in the event's own time zone. */
export function shiftEmailDate(eventDate: string | null): string | null {
  return eventDate ? new Date(new Date(eventDate).getTime() - 2 * 86400000).toISOString() : null;
}

export function skipReason(kind: VolunteerEmailKind, v: Volunteer, log: EmailLog[], now: string): string | null {
  if (isTestAddress(v.email)) return "test address";
  if (!z.string().email().safeParse(v.email).success) return "invalid email";
  const sent = log.filter(l => l.volunteer_id === v.id);
  if (sent.some(l => l.kind === kind)) return "already sent";
  if (kind === "invite" && v.status !== "invited") return "not invited";
  if (kind === "nudge") {
    if (v.status !== "invited") return "already replied";
    const invite = sent.find(l => l.kind === "invite" && l.status === "sent");
    if (!invite?.sent_at) return "invite not sent";
    if (new Date(now).getTime() - new Date(invite.sent_at).getTime() < 3 * 86400000) return "too soon";
  }
  if (kind === "accepted" && v.status !== "confirmed") return "not confirmed";
  if (kind === "accepted" && v.source !== "signup") return "only for sign ups";
  if (kind === "declined" && (v.status !== "declined" || v.source !== "signup")) return "only for declined sign ups";
  if (kind === "shift" && v.status !== "confirmed") return "not confirmed";
  if (kind === "shift" && !v.shift_id) return "no shift yet";
  return null;
}

type EmailContext = { event: VolunteerEvent; volunteer: Pick<Volunteer, "name" | "token">; role?: Pick<Role, "name" | "brief"> | null; shift?: Pick<Shift, "starts_at" | "ends_at" | "location"> | null; organiser: string; origin?: string };
export function buildVolunteerEmail(kind: VolunteerEmailKind, ctx: EmailContext): RenderedEmail {
  const zone = eventTimezone(ctx.event);
  const first = ctx.volunteer.name.trim().split(/\s+/)[0] || "there";
  const link = shiftLink(ctx.volunteer.token, ctx.origin);
  const when = displayEmailDate(ctx.event.event_date, zone);
  const where = ctx.shift?.location || ctx.event.volunteer_meeting_point || ctx.event.venue || ctx.event.city || "the venue, to be confirmed";
  const roleName = ctx.role?.name ?? "Crew";
  const shiftLine = ctx.shift ? `${displayShift(ctx.shift, zone)} (please arrive by ${displayTime(arriveBy(ctx.shift), zone)})` : "a time we will confirm";
  const contact = ctx.event.volunteer_contact || ctx.organiser || "your organiser";
  const content: Record<VolunteerEmailKind, { subject: string; text: string }> = {
    invite: { subject: `Could you help at ${ctx.event.name}?`, text: `Hi ${first},\n\nI'm running ${ctx.event.name} on ${when} and would love you on the crew${ctx.role ? ` for ${ctx.role.name.toLowerCase()}` : ""}. ${PERK}.\n\nYou can say yes or no here, it takes a few seconds:\n${link}` },
    nudge: { subject: `Still keen to help at ${ctx.event.name}?`, text: `Hi ${first},\n\nJust checking in on my note about helping at ${ctx.event.name} on ${when}. No pressure at all, a quick yes or no here helps me plan:\n${link}` },
    accepted: { subject: `You're in for ${ctx.event.name}`, text: `Hi ${first},\n\nThanks for offering to help. You're on the crew for ${roleName.toLowerCase()}.\n\nWhen: ${shiftLine}\nWhere: ${where}\n\nYour crew page has everything you need:\n${link}` },
    declined: { subject: `Thanks for offering to help at ${ctx.event.name}`, text: `Hi ${first},\n\nThank you for offering to help. The crew for ${ctx.event.name} is now full, so I won't need you this time. I really appreciate you putting your hand up.` },
    shift: { subject: `Your shift at ${ctx.event.name}`, text: `Hi ${first},\n\nHere are your shift details.\n\nRole: ${roleName}\nWhen: ${shiftLine}\nWhere: ${where}\nContact on the day: ${contact}\n\n${ctx.role?.brief ? `What you'll do: ${ctx.role.brief}\n\n` : ""}Open your crew page on the day and tap I'm here when you arrive:\n${link}` },
  };
  const body_text = `${content[kind].text}\n\nThank you,\n${ctx.organiser || "Your organiser"}`;
  const body_html = body_text.split("\n\n").map(p => `<p>${escapeHtml(p).replace(/\n/g, "<br>").replace(escapeHtml(link), `<a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`)}</p>`).join("");
  return { subject: content[kind].subject, body_text, body_html, link };
}

/** Text for Ripple to post the roles (F17). Organiser approves before anything is shared. */
export function rolePost(event: VolunteerEvent, roles: { name: string; open: number }[], link: string): string {
  const when = displayEmailDate(event.event_date, eventTimezone(event));
  const list = roles.filter(r => r.open > 0).map(r => `${r.name} (${r.open} ${r.open === 1 ? "place" : "places"})`).join(", ");
  return `Crew wanted for ${event.name}, ${when}${event.city ? `, ${event.city}` : ""}.\n\nRoles: ${list || "general help"}.\n${PERK}.\n\nSign up here: ${link}`;
}
/** Note to a club lead (F16). Copied by the organiser and sent from their own inbox. */
export function clubNote(event: VolunteerEvent, club: Pick<Club, "name" | "contact_label">, roles: { name: string; open: number }[], link: string, organiser: string): string {
  const when = displayEmailDate(event.event_date, eventTimezone(event));
  const list = roles.filter(r => r.open > 0).map(r => r.name.toLowerCase()).join(", ");
  return `Hi,\n\nI'm organising ${event.name} on ${when}${event.city ? ` in ${event.city}` : ""} and I'm looking for a few people to join the crew${list ? ` for ${list}` : ""}. ${PERK}, and it's a good way to meet people.\n\nWould you be happy to share this with ${club.name}? People can sign up here:\n${link}\n\nThank you,\n${organiser || "The organiser"}`;
}

const words = (value: string) => value.toLowerCase().split(/[^a-z]+/).filter(Boolean);
/** Best five clubs for this event's city and open roles (F16). */
export function bestClubs(clubs: Club[], city: string | null, roles: string[], limit = 5): Club[] {
  const place = (city ?? "").trim().toLowerCase();
  const nyc = /new york|nyc|brooklyn|manhattan/.test(place);
  const wanted = new Set(roles.flatMap(words));
  return clubs
    .filter(c => !place || c.city.toLowerCase() === place || (nyc && c.city.toLowerCase() === "new york"))
    .map(c => ({ c, score: c.tags.flatMap(words).filter(t => wanted.has(t)).length }))
    .sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name))
    .slice(0, limit).map(x => x.c);
}
/** Pool members in the event's city, best role match first, never anyone already on the event (F18). */
export function poolMatches(pool: PoolMember[], city: string | null, roles: string[], existingEmails: string[], limit = 10) {
  const place = (city ?? "").trim().toLowerCase();
  const taken = new Set(existingEmails.map(e => e.toLowerCase()));
  const wanted = new Set(roles.map(r => r.toLowerCase()));
  return pool
    .filter(p => p.opted_in && !taken.has(p.email.toLowerCase()) && (!place || (p.city ?? "").trim().toLowerCase() === place))
    .map(p => ({ p, score: p.roles.filter(r => wanted.has(r.toLowerCase())).length }))
    .sort((a, b) => b.score - a.score || b.p.shifts_done - a.p.shifts_done || a.p.name.localeCompare(b.p.name))
    .slice(0, limit)
    .map(({ p }) => ({ id: p.id, firstName: p.name.trim().split(/\s+/)[0] ?? p.name, roles: p.roles, shifts_done: p.shifts_done }));
}
/** Parse "Name, email" lines pasted by the organiser (F15). Skips blanks and duplicates. */
export function parsePeople(input: string): { people: { name: string; email: string }[]; invalid: string[] } {
  const people: { name: string; email: string }[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const found = line.match(/[^\s,;<>]+@[^\s,;<>]+/)?.[0] ?? "";
    const email = found.toLowerCase();
    const name = line.replace(found, "").replace(/[<>,;\t]+/g, " ").replace(/\s+/g, " ").trim() || email.split("@")[0] || "";
    const parsed = personInputSchema.safeParse({ name, email });
    if (!parsed.success) { invalid.push(line); continue; }
    if (seen.has(parsed.data.email)) continue;
    seen.add(parsed.data.email); people.push(parsed.data);
  }
  return { people, invalid };
}
/** The volunteer's page shows check in from 3 hours before their shift until it ends. */
export function canCheckIn(v: Pick<Volunteer, "status" | "checked_in_at">, shift: Pick<Shift, "starts_at" | "ends_at"> | null, now: string): boolean {
  if (v.status !== "confirmed" || v.checked_in_at || !shift) return false;
  const t = new Date(now).getTime();
  return t >= new Date(shift.starts_at).getTime() - 3 * 3600000 && t <= new Date(shift.ends_at).getTime();
}
/** Joining the pool is offered once the event has started, or after the volunteer checked in. */
export function canJoinPool(v: Pick<Volunteer, "status" | "checked_in_at">, eventDate: string | null, now: string): boolean {
  if (v.status !== "confirmed") return false;
  return Boolean(v.checked_in_at) || Boolean(eventDate && new Date(now) >= new Date(eventDate));
}
