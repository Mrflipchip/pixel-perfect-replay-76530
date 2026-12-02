// Pure rules for event home on a real event: the saved event, its guests, crew, venues and connections
// turned into what the home shows. No I/O here so it stays testable; home.functions.ts loads the rows.
import type { Event } from "./event";
import type { Connection, CrewMember, Listing, Organiser, Pulse } from "./event-home";
import type { Role, Shift, Volunteer } from "./volunteers";

export type SavedEvent = {
  id: string; name: string; date: string | null; city: string | null; venue: string | null; capacity: number | null;
  source: string; lumaUrl: string | null; lumaEventId: string | null; eventbriteId: string | null;
};
export type GuestStatRow = { name: string | null; approval_status: string | null; checked_in: boolean | null; profile_id: string | null; created_at: string };
export type GuestStats = { total: number; going: number; declined: number; checkedIn: number; profiles: number; newThisWeek: number; recent: string[] };
export type HomeVenue = { name: string; area: string; status: string; website: string | null };
export type HomeMail = { provider: string; from: string | null };
export type CrewRows = { roles: Role[]; shifts: Shift[]; volunteers: Volunteer[] };
export type HomeData = { event: SavedEvent; stats: GuestStats; crew: CrewRows | null; mail: HomeMail | null; venues: HomeVenue[] };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** An event with nothing made up in it. The date sits a month out until one is set, so the countdown still has something to count to. */
export function blankEvent(today = new Date()): Event {
  const d = new Date(today); d.setDate(d.getDate() + 30);
  return {
    name: "Your event", status: "Draft", date: iso(d), city: "", headcount: null, nextDeadline: null,
    goals: { outcome: "", audience: "", metrics: [] },
    money: { budget: null, ticketPrice: null, costs: [] },
    venue: { shortlist: [], selected: null },
    sponsors: { tiers: [], prospects: [] },
    volunteers: { roles: [] },
    programme: [], todos: [], actions: [],
  };
}

/** The saved event's own details win over what was typed in onboarding. Crew roles come from the real crew. */
export function liveEvent(base: Event, saved: SavedEvent | null, crew: CrewRows | null = null): Event {
  const roles = crew ? crewRoles(crew) : base.volunteers.roles;
  if (!saved) return { ...base, volunteers: { roles } };
  const date = saved.date?.slice(0, 10);
  return {
    ...base,
    name: saved.name?.trim() || base.name,
    date: date && VALID_DATE.test(date) ? date : base.date,
    city: saved.city?.trim() || base.city,
    headcount: saved.capacity ?? base.headcount,
    venue: { ...base.venue, selected: saved.venue?.trim() || base.venue.selected },
    volunteers: { roles },
  };
}

const GOING = new Set(["approved", "going", "attending", "accepted", "confirmed", "registered", "checked in"]);
const DECLINED = new Set(["declined", "not_going", "not going", "rejected", "cancelled", "canceled", "refunded"]);

/** Head counts for the home from the guest rows. A guest with no status counts as going, as on import. */
export function guestStats(rows: GuestStatRow[], now = new Date()): GuestStats {
  const weekAgo = now.getTime() - 7 * 86_400_000;
  let going = 0, declined = 0, checkedIn = 0, profiles = 0, newThisWeek = 0;
  for (const r of rows) {
    const s = (r.approval_status ?? "").trim().toLowerCase();
    if (r.checked_in) { checkedIn++; going++; }
    else if (DECLINED.has(s)) declined++;
    else if (!s || GOING.has(s)) going++;
    if (r.profile_id) profiles++;
    if (Date.parse(r.created_at) >= weekAgo) newThisWeek++;
  }
  const recent = [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((r) => r.name?.trim()).filter((n): n is string => !!n).slice(0, 4);
  return { total: rows.length, going, declined, checkedIn, profiles, newThisWeek, recent };
}

/** The numbers on the People card. Spots are the event's capacity, or the guest list when none is set. */
export function pulseFrom(s: GuestStats, capacity: number | null): Pulse {
  return { going: s.going, capacity: capacity && capacity > 0 ? capacity : Math.max(s.total, s.going), replied: s.going + s.declined, invited: s.total, profiles: s.profiles, newThisWeek: s.newThisWeek };
}

/** The event's own page on each platform. Only links the organiser gave are shown, never a made up address. */
export function listingsFrom(e: SavedEvent | null, s: GuestStats | null, partiful: string | null = null): Listing[] {
  const going = s ? `${s.going} going` : "Link added";
  const luma = e?.lumaUrl ?? null;
  const eb = e?.eventbriteId ? `https://www.eventbrite.com/e/${e.eventbriteId}` : null;
  return [
    luma ? { platform: "Luma", status: "live", detail: e?.source === "luma" ? going : "Link added", url: luma } : { platform: "Luma", status: "missing", detail: "Paste your Luma link" },
    eb ? { platform: "Eventbrite", status: "live", detail: e?.source === "eventbrite" ? going : "Link added", url: eb } : { platform: "Eventbrite", status: "missing", detail: "Paste your Eventbrite link" },
    partiful ? { platform: "Partiful", status: "live", detail: "Link added", url: partiful } : { platform: "Partiful", status: "missing", detail: "Paste your Partiful link" },
  ];
}

/** The page whose cover becomes the poster: the Luma link first, then Eventbrite. */
export function posterPage(e: SavedEvent | null): string | null {
  if (e?.lumaUrl) return e.lumaUrl;
  return e?.eventbriteId ? `https://www.eventbrite.com/e/${e.eventbriteId}` : null;
}

const SOURCE_NAME: Record<string, string> = { luma: "Luma", eventbrite: "Eventbrite", csv: "your guest list", website: "your event page" };

export type InHandItem = { kind: "guests" | "mail" | "crew" | "venue" | "listing"; text: string };
/** What is already done, read from the real event. Nothing is listed that hasn't happened. */
export function inHandFrom(d: HomeData | null): InHandItem[] {
  if (!d) return [];
  const out: InHandItem[] = [];
  const from = SOURCE_NAME[d.event.source];
  if (d.stats.total) out.push({ kind: "guests", text: `${d.stats.total} ${d.stats.total === 1 ? "guest" : "guests"} on your list${from ? `, brought in from ${from}` : ""}` });
  if (d.event.lumaUrl || d.event.eventbriteId) out.push({ kind: "listing", text: `Ticket page linked on ${[d.event.lumaUrl && "Luma", d.event.eventbriteId && "Eventbrite"].filter(Boolean).join(" and ")}` });
  if (d.mail) out.push({ kind: "mail", text: `Emails go from ${d.mail.from ?? `your ${d.mail.provider === "outlook" ? "Outlook" : "Gmail"}`}` });
  const confirmed = d.crew?.volunteers.filter((v) => v.status === "confirmed").length ?? 0;
  if (confirmed) out.push({ kind: "crew", text: `${confirmed} crew confirmed` });
  const booked = d.venues.find((v) => v.status === "booked");
  if (booked) out.push({ kind: "venue", text: `${booked.name} booked` });
  return out;
}

const time = (isoTime: string, timeZone?: string) => new Date(isoTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...(timeZone ? { timeZone } : {}) });
const FROM: Record<string, string> = { signup: "Sign up page", pool: "Crew pool", manual: "Added by you", paste: "Added by you", invite: "Invited by you" };

/** Each crew role with the places its shifts need and the people confirmed for it. */
export function crewRoles(c: CrewRows): Event["volunteers"]["roles"] {
  return c.roles.map((r) => {
    const shifts = c.shifts.filter((s) => s.role_id === r.id);
    const ids = new Set(shifts.map((s) => s.id));
    const filled = c.volunteers.filter((v) => v.status === "confirmed" && ((v.shift_id && ids.has(v.shift_id)) || (!v.shift_id && v.preferred_role_id === r.id))).length;
    return { role: r.name, needed: shifts.reduce((n, s) => n + s.needed, 0), filled };
  }).filter((r) => r.needed > 0 || r.filled > 0);
}

/** The real crew as the home's crew rows. People who said no are left out. */
export function crewFromRows(c: CrewRows, timeZone?: string): CrewMember[] {
  return c.volunteers.filter((v) => v.status !== "declined").map((v) => {
    const shift = c.shifts.find((s) => s.id === v.shift_id) ?? null;
    const role = c.roles.find((r) => r.id === (shift?.role_id ?? v.preferred_role_id)) ?? null;
    const confirmed = v.status === "confirmed";
    return {
      id: v.id, name: v.name.trim() || v.email, role: role?.name ?? "Crew", status: confirmed ? "confirmed" : "invited",
      shift: shift ? `${time(shift.starts_at, timeZone)} to ${time(shift.ends_at, timeZone)}` : "No shift yet",
      doing: role?.brief?.trim() || (v.status === "applied" ? "Applied, waiting for your yes" : "Role to agree"),
      about: v.availability?.trim() || "",
      from: FROM[v.source] ?? "Added by you",
      checklist: [
        { id: "c0", label: "Confirm shift", done: confirmed },
        { id: "c1", label: "Pick a shift", done: !!shift },
        ...(v.checked_in_at ? [{ id: "c2", label: "Checked in on the night", done: true }] : []),
      ],
    };
  });
}

export type LiveConnection = Connection & { href: string | null };
/** Connected apps from what the event really has. Each one opens the page where it is set up. */
export function connectionsFrom(e: SavedEvent | null, mail: HomeMail | null, links: { emails: string | null; events: string }): LiveConnection[] {
  const mailOn = (p: string) => mail?.provider === p;
  return [
    { id: "luma", name: "Luma", state: e?.lumaUrl || e?.lumaEventId ? "on" : "off", on: "Guests came in from your Luma link", off: "Bring in guests from your Luma link", href: links.events },
    { id: "eventbrite", name: "Eventbrite", state: e?.eventbriteId ? "on" : "off", on: "Ticket buyers came in from Eventbrite", off: "Bring in ticket buyers from Eventbrite", href: links.events },
    { id: "gmail", name: "Gmail", state: mailOn("gmail") ? "on" : "off", on: `Emails go from ${mail?.from ?? "your Gmail"}`, off: "Send invites and reminders from your own email", href: links.emails },
    { id: "outlook", name: "Outlook", state: mailOn("outlook") ? "on" : "off", on: `Emails go from ${mail?.from ?? "your Outlook"}`, off: "Send invites and reminders from your own email", href: links.emails },
  ];
}

/** The event's own status line under its name. */
export function savedNote(e: SavedEvent | null, signedIn: boolean): string {
  if (!e) return signedIn ? "Not saved yet. Finish onboarding to save it" : "Sign in to save your event";
  const from = SOURCE_NAME[e.source];
  return from && e.source !== "csv" ? `Brought in from ${from}` : "Saved to your account";
}

/** The organiser before they've filled in a profile: a name read from their sign in address, nothing else assumed. */
export function blankOrganiser(email: string | null = null): Organiser {
  const local = email?.split("@")[0]?.replace(/[._-]+/g, " ").replace(/\d+/g, "").trim() ?? "";
  const name = local ? local.split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : "You";
  return { name, org: "", role: "", city: "", kinds: [], size: "m" };
}
