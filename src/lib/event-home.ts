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

export type UpNextKind = "approve" | "pay" | "choose" | "crew" | "task";
export type UpNext = { id: string; kind: UpNextKind; title: string; detail: string };

/** At most three things, approvals first, then choices, then gaps; the rest stays out of sight. */
export function upNext(e: Event, done: string[] = [], limit = 3): UpNext[] {
  const items: UpNext[] = [];
  e.actions.filter((a) => a.status === "draft" && a.kind === "email").forEach((a) =>
    items.push({ id: a.id, kind: "approve", title: a.title, detail: a.to ? `To ${a.to}` : "Ready to check" }),
  );
  e.actions.filter((a) => a.status === "draft" && a.kind === "spend").forEach((a) =>
    items.push({ id: a.id, kind: "pay", title: `Pay ${a.title.toLowerCase()}`, detail: a.amount ? `£${a.amount.toLocaleString("en-GB")}, you pay them directly` : "You pay them directly" }),
  );
  if (!e.venue.selected && e.venue.shortlist.length) {
    const top = e.venue.shortlist.slice(0, 2).map((v) => `${v.area} (${v.name})`).join(" or ");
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

/* ---------- Where the event is listed ---------- */

export type ListingStatus = "live" | "draft" | "missing";
export type Listing = { platform: "Luma" | "Eventbrite" | "Partiful"; status: ListingStatus; detail: string };

/** Sample listings for the mockup. Partiful has no open API, so it starts as a pasted link. */
export const SAMPLE_LISTINGS: Listing[] = [
  { platform: "Luma", status: "live", detail: "148 going" },
  { platform: "Eventbrite", status: "live", detail: "34 tickets sold" },
  { platform: "Partiful", status: "missing", detail: "Paste your Partiful link" },
];

/** Accepts only a link on partiful.com, so a typo doesn't show as listed. */
export function isPartifulLink(text: string): boolean {
  try {
    const u = new URL(text.trim());
    return u.protocol === "https:" && (u.hostname === "partiful.com" || u.hostname.endsWith(".partiful.com")) && u.pathname.length > 1;
  } catch {
    return false;
  }
}

export const listedCount = (ls: Listing[]) => ls.filter((l) => l.status === "live").length;

/* ---------- Event look: banner and colour ---------- */

export const EVENT_HUES = [
  { id: "indigo", label: "Indigo", hue: 275 },
  { id: "violet", label: "Violet", hue: 300 },
  { id: "teal", label: "Teal", hue: 190 },
  { id: "amber", label: "Amber", hue: 55 },
] as const;
export type EventHue = (typeof EVENT_HUES)[number]["id"];
export const hueOf = (id: EventHue) => EVENT_HUES.find((h) => h.id === id)?.hue ?? 275;

/* ---------- Goals as targets ---------- */

export type Target = { label: string; target: number; current: number; share: number; met: boolean };

/** Turns goal lines like "250 attendees" into targets measured against what has happened so far. */
export function goalTargets(e: Event, progress: { attendees: number; intros: number; sponsors: number }): Target[] {
  return e.goals.metrics.flatMap((m) => {
    const match = m.match(/(\d[\d,]*)\s+(.+)/);
    if (!match) return [];
    const target = Number(match[1]!.replace(/,/g, ""));
    const label = match[2]!.trim();
    const key = /attend|guest|people/.test(label) ? "attendees" : /intro|meet/.test(label) ? "intros" : /sponsor/.test(label) ? "sponsors" : null;
    if (!key || !target) return [];
    const current = progress[key];
    return [{ label, target, current, share: pulseShare(current, target), met: current >= target }];
  });
}

/* ---------- Money in one card ---------- */

export type Owed = { who: string; what: string; amount: number };
export type MoneySummary = { tickets: number; costs: number; profit: number; owed: Owed[]; owedTotal: number; ifPaid: number };

/**
 * One answer to "am I going to lose money?". Ripple only shows and approves:
 * it never holds or moves money.
 */
export function moneySummary(e: Event, going: number, owed: Owed[]): MoneySummary {
  const tickets = going * (e.money.ticketPrice ?? 0);
  const costs = e.money.costs.reduce((s, c) => s + c.amount, 0);
  const owedTotal = owed.reduce((s, o) => s + o.amount, 0);
  const profit = tickets - costs;
  return { tickets, costs, profit, owed, owedTotal, ifPaid: profit + owedTotal };
}

export const SAMPLE_OWED: Owed[] = [
  { who: "Northwind Bank", what: "Headline sponsor, promised", amount: 1500 },
  { who: "Sara Mensah", what: "Co-host, half of catering", amount: 325 },
];

export const gbp = (n: number) => `${n < 0 ? "-" : ""}£${Math.abs(n).toLocaleString("en-GB")}`;

/* ---------- Venues, location first ---------- */

export type VenueDetail = {
  name: string;
  area: string;
  address: string;
  capacity: number;
  price: number;
  hours: string;
  /** Position on the sample map, in percent from the top left. */
  x: number;
  y: number;
  photos: { label: string; hue: number }[];
};

/** Sample London venues for the mockup. Real ones come from Google Places once keys are set up. */
export const SAMPLE_VENUES: VenueDetail[] = [
  { name: "The Yard", area: "Shoreditch", address: "Shoreditch, London E2", capacity: 300, price: 900, hours: "Open till 1am", x: 72, y: 30, photos: [{ label: "Main room", hue: 275 }, { label: "Bar", hue: 40 }, { label: "Courtyard", hue: 150 }] },
  { name: "Brixton Hall", area: "Brixton", address: "Brixton, London SW9", capacity: 220, price: 700, hours: "Open till midnight", x: 40, y: 78, photos: [{ label: "Hall", hue: 20 }, { label: "Stage", hue: 300 }, { label: "Foyer", hue: 200 }] },
  { name: "Kings Cross Loft", area: "Kings Cross", address: "Kings Cross, London N1", capacity: 260, price: 1100, hours: "Open till 11pm", x: 48, y: 18, photos: [{ label: "Loft", hue: 230 }, { label: "Terrace", hue: 120 }, { label: "Kitchen", hue: 60 }] },
];

/** Shortlist entries with their map details, in shortlist order. Unknown names are left out. */
export function venuesFor(e: Event, details: VenueDetail[] = SAMPLE_VENUES): VenueDetail[] {
  return e.venue.shortlist.flatMap((v) => {
    const d = details.find((x) => x.name === v.name);
    return d ? [{ ...d, area: v.area, capacity: v.capacity, price: v.price }] : [];
  });
}

/* ---------- Guest list you can ask ---------- */

export type GuestStatus = "going" | "invited" | "checked";
export type Guest = { id: string; name: string; role: string; company: string; industry: string; status: GuestStatus; vip: boolean; wants: string };
export type GuestChip = "all" | "going" | "invited" | "checked" | "vip";
export const GUEST_CHIPS: { id: GuestChip; label: string }[] = [
  { id: "all", label: "All" },
  { id: "going", label: "Going" },
  { id: "invited", label: "Not replied" },
  { id: "checked", label: "Checked in" },
  { id: "vip", label: "VIP" },
];

export const SAMPLE_GUESTS: Guest[] = [
  { id: "g1", name: "Amara Okafor", role: "Partnerships lead", company: "Northwind Bank", industry: "Fintech", status: "going", vip: true, wants: "Founders raising a seed round" },
  { id: "g2", name: "Tunde Bello", role: "Founder", company: "Lagos Ventures", industry: "Investing", status: "going", vip: true, wants: "Early fintech and logistics teams" },
  { id: "g3", name: "Sara Mensah", role: "Lawyer", company: "Brightline Legal", industry: "Legal", status: "going", vip: false, wants: "Startups needing legal help" },
  { id: "g4", name: "Kofi Asante", role: "Founder", company: "Paystack Pal", industry: "Fintech", status: "going", vip: false, wants: "Angel investors" },
  { id: "g5", name: "Nia Adeyemi", role: "Product manager", company: "Kora", industry: "Fintech", status: "invited", vip: false, wants: "Other product people" },
  { id: "g6", name: "Yaw Boateng", role: "Founder", company: "FarmLink", industry: "Agritech", status: "going", vip: false, wants: "Distribution partners" },
  { id: "g7", name: "Zainab Musa", role: "Investor", company: "Savanna Capital", industry: "Investing", status: "invited", vip: true, wants: "Climate and agritech founders" },
  { id: "g8", name: "Daniel Osei", role: "Engineer", company: "Flutter Labs", industry: "Software", status: "going", vip: false, wants: "A cofounder" },
  { id: "g9", name: "Ife Johnson", role: "Founder", company: "MedHub", industry: "Health", status: "invited", vip: false, wants: "Hospital partners" },
  { id: "g10", name: "Chidi Eze", role: "Designer", company: "Studio Eze", industry: "Design", status: "going", vip: false, wants: "Startups needing a brand" },
  { id: "g11", name: "Efua Owusu", role: "Founder", company: "SolarBox", industry: "Climate", status: "going", vip: false, wants: "Impact investors" },
  { id: "g12", name: "Musa Bako", role: "Analyst", company: "Lagos Ventures", industry: "Investing", status: "invited", vip: false, wants: "Deal flow" },
];

export const chipMatch = (g: Guest, chip: GuestChip) => (chip === "all" ? true : chip === "vip" ? g.vip : g.status === chip);
export const chipCount = (gs: Guest[], chip: GuestChip) => gs.filter((g) => chipMatch(g, chip)).length;

/**
 * Plain language filter for the guest list. Understands a few common asks
 * ("who hasn't replied", "VIPs", "founders in fintech") and otherwise searches names, roles and companies.
 */
export function askGuests(gs: Guest[], question: string): { guests: Guest[]; label: string } {
  const q = question.toLowerCase().trim();
  if (!q) return { guests: gs, label: "Everyone" };
  let out = gs;
  const said: string[] = [];
  if (/hasn'?t replied|not replied|no reply|haven'?t|waiting|pending/.test(q)) { out = out.filter((g) => g.status === "invited"); said.push("not replied"); }
  else if (/checked in|inside|arrived/.test(q)) { out = out.filter((g) => g.status === "checked"); said.push("checked in"); }
  else if (/\bgoing\b|coming|confirmed/.test(q)) { out = out.filter((g) => g.status === "going"); said.push("going"); }
  if (/\bvip/.test(q)) { out = out.filter((g) => g.vip); said.push("VIP"); }
  const roles = ["founder", "investor", "engineer", "designer", "lawyer", "analyst"];
  const role = roles.find((r) => q.includes(r));
  if (role) { out = out.filter((g) => g.role.toLowerCase().includes(role)); said.push(`${role}s`); }
  const industries = [...new Set(gs.map((g) => g.industry.toLowerCase()))];
  const industry = industries.find((i) => q.includes(i));
  if (industry) { out = out.filter((g) => g.industry.toLowerCase() === industry); said.push(`in ${industry}`); }
  if (!said.length) {
    const words = q.split(/\s+/).filter((w) => w.length > 2 && !["who", "the", "show", "all", "from", "with", "and", "are"].includes(w));
    out = out.filter((g) => words.some((w) => `${g.name} ${g.role} ${g.company} ${g.industry}`.toLowerCase().includes(w)));
    said.push(`matching "${question.trim()}"`);
  }
  return { guests: out, label: said.join(", ") };
}

export const GUEST_ASK_SUGGESTIONS = ["Who hasn't replied?", "Founders in fintech", "Show VIPs"];
