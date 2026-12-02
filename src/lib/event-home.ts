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
    items.push({ id: a.id, kind: "pay", title: `Pay ${a.title.toLowerCase()}`, detail: a.amount ? `${MONEY_SIGN}${a.amount.toLocaleString("en-GB")}, you pay them directly` : "You pay them directly" }),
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

/** What a card answer shows. "draft" keeps the old behaviour: a message to check and send. */
export type TalkShow = "overview" | "countdown" | "listings" | "files" | "next" | "venue" | "people" | "tickets" | "sponsors" | "money" | "timeline" | "crew" | "programme";
export type TalkAnswer = { kind: "draft"; reply: TalkReply } | { kind: "show"; id: string; show: TalkShow; asked: string };

/** Asks that want something written or sent come first, so "remind sponsors" drafts rather than shows. */
const DRAFT = /\b(remind|nudge|chase|follow up|follow-up|enquir|email|message|text|call out|send|hold)\b|\bfind\b.*\b(helpers?|volunteers?|crew|photographer)\b/;
const SHOW: [TalkShow, RegExp][] = [
  ["overview", /what'?s (happening|going on)|overview|catch me up|how('?s| is) (it|everything|my event|the event) going|where are we/],
  ["listings", /\b(luma|eventbrite|partiful|listings?|listed|ticket page|event page)\b/],
  ["programme", /\bprogramme\b|\bprogram\b|running order|line ?up|speakers?|who'?s (on|speaking)/],
  ["files", /\b(agenda|newsletters?|booklets?|brochures?|decks?|files?|documents?|docs)\b|run of show/],
  ["countdown", /\bdays?\b|how long|countdown|how much time|\btill\b|\buntil\b|when is/],
  ["next", /\bnext\b|should i|to ?do|steps?|priorit|what now|on my plate|what'?s left|anything left|still (left|to do|open)|left (to do|before)/],
  ["timeline", /timeline|calendar|schedule|deadlines?|milestones?/],
  ["sponsors", /sponsor|partners?|northwind/],
  ["money", /money|budget|profit|costs?|owe|owed|paid|spend|revenue|break even/],
  ["tickets", /tickets?|sales|how many|going|numbers|sign ?ups?|rsvp/],
  ["crew", /\bcrew\b|volunteers?|helpers?|shifts?/],
  ["venue", /venues?|\broom\b|space|location/],
  ["people", /\bcrm\b|people|guests?|attendees?|contacts?|who'?s coming|faces|profiles?/],
  ["overview", /status|summary|update/],
];

/** Which card to show for what the organiser typed, or null when it is something to draft or keep. */
export function talkShow(text: string): TalkShow | null {
  const q = text.toLowerCase().trim();
  if (!q || DRAFT.test(q)) return null;
  return SHOW.find(([, re]) => re.test(q))?.[0] ?? null;
}

/** The talk bar's answer: a card for questions, a draft for asks that send something. */
export function talkAnswer(text: string, e: Event, seq: number): TalkAnswer {
  const show = talkShow(text);
  return show ? { kind: "show", id: `s${seq}`, show, asked: text.trim() } : { kind: "draft", reply: talkReply(text, e, seq) };
}

export const TALK_SUGGESTIONS = ["What's happening?", "How many days left?", "Remind people who haven't replied", "Bring up my Luma", "What should I do next?", "Bring up my agenda", "Find 2 more door helpers"];

/* ---------- Where the event is listed ---------- */

export type ListingStatus = "live" | "draft" | "missing";
export type Listing = { platform: "Luma" | "Eventbrite" | "Partiful"; status: ListingStatus; detail: string; url?: string };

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
  { id: "blue", label: "Blue", hue: 255, hsl: 215 },
  { id: "indigo", label: "Indigo", hue: 275, hsl: 235 },
  { id: "violet", label: "Violet", hue: 300, hsl: 265 },
  { id: "teal", label: "Teal", hue: 190, hsl: 180 },
  { id: "amber", label: "Amber", hue: 55, hsl: 32 },
] as const;
export type EventHue = (typeof EVENT_HUES)[number]["id"];
export const hueOf = (id: EventHue) => EVENT_HUES.find((h) => h.id === id)?.hue ?? 275;
/** Colour spots for the moving mesh gradient behind the countdown, built from the event colour. */
export const meshColours = (id: EventHue) => meshForHsl(EVENT_HUES.find((x) => x.id === id)?.hsl ?? 215);
/** The same five spots for any HSL hue, so a colour the organiser picks themselves moves the same way. */
export const meshForHsl = (h: number) => {
  const w = (n: number) => (n + 360) % 360;
  return [`hsl(${w(h)}, 95%, 20%)`, `hsl(${w(h)}, 100%, 50%)`, `hsl(${w(h + 32)}, 95%, 42%)`, `hsl(${w(h - 26)}, 100%, 64%)`, `hsl(${w(h + 12)}, 100%, 30%)`];
};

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

let MONEY_SIGN = "£";
/** The sign in front of amounts. Only the demo page changes it, in the browser, before the home shows. */
export const setMoneySign = (sign: string) => { MONEY_SIGN = sign; };
export const moneySign = () => MONEY_SIGN;
export const gbp = (n: number) => `${n < 0 ? "-" : ""}${MONEY_SIGN}${Math.abs(n).toLocaleString("en-GB")}`;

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
  /** Where it is on a real map. */
  lat: number;
  lng: number;
  /** Photos of the place. A url is a real photo; without one a soft colour stands in. */
  photos: { label: string; hue: number; url?: string }[];
};

/** Sample London venues for the mockup. Real ones come from Google Places once keys are set up. */
export const SAMPLE_VENUES: VenueDetail[] = [
  { name: "The Yard", area: "Shoreditch", address: "Shoreditch, London E2", capacity: 300, price: 900, hours: "Open till 1am", x: 72, y: 30, lat: 51.5246, lng: -0.0786, photos: [{ label: "Main room", hue: 275 }, { label: "Bar", hue: 40 }, { label: "Courtyard", hue: 150 }] },
  { name: "Brixton Hall", area: "Brixton", address: "Brixton, London SW9", capacity: 220, price: 700, hours: "Open till midnight", x: 40, y: 78, lat: 51.4613, lng: -0.1156, photos: [{ label: "Hall", hue: 20 }, { label: "Stage", hue: 300 }, { label: "Foyer", hue: 200 }] },
  { name: "Kings Cross Loft", area: "Kings Cross", address: "Kings Cross, London N1", capacity: 260, price: 1100, hours: "Open till 11pm", x: 48, y: 18, lat: 51.5308, lng: -0.1238, photos: [{ label: "Loft", hue: 230 }, { label: "Terrace", hue: 120 }, { label: "Kitchen", hue: 60 }] },
];

/** Invented New York venues, used only by the demo page. */
export const NEW_YORK_SAMPLE_VENUES: VenueDetail[] = [
  { name: "Orchard Street Loft", area: "Lower East Side", address: "Lower East Side, New York", capacity: 120, price: 1800, hours: "Open till midnight", x: 62, y: 46, lat: 40.7195, lng: -73.9897, photos: [{ label: "Loft", hue: 30 }, { label: "Bar", hue: 280 }, { label: "Roof", hue: 160 }] },
  { name: "Mercer Room", area: "SoHo", address: "SoHo, New York", capacity: 90, price: 2200, hours: "Open till 11pm", x: 38, y: 40, lat: 40.7243, lng: -73.9989, photos: [{ label: "Main room", hue: 220 }, { label: "Lounge", hue: 50 }, { label: "Kitchen", hue: 100 }] },
  { name: "Bowery Studio", area: "Bowery", address: "Bowery, New York", capacity: 100, price: 1500, hours: "Open till 1am", x: 52, y: 28, lat: 40.7262, lng: -73.9918, photos: [{ label: "Studio", hue: 330 }, { label: "Stage", hue: 10 }, { label: "Foyer", hue: 190 }] },
];

/** A Mapbox public key, or null when none is set or it is not a public one. Secret keys never belong in the browser. */
export function mapboxToken(raw: string | undefined | null): string | null {
  const t = raw?.trim();
  return t && t.startsWith("pk.") ? t : null;
}

/** Mapbox's Standard map: soft green land and blue water by day, its night light in dark mode. */
export const MAPBOX_STYLE = "mapbox://styles/mapbox/standard";
export function mapboxLight(dark: boolean): "day" | "night" {
  return dark ? "night" : "day";
}

/** The second line under a venue's name on its map pin. */
export function pinCaption(v: Pick<VenueDetail, "area" | "capacity">): string {
  return `${v.area}, fits ${v.capacity}`;
}

/** The corners that fit every venue on the map, with a little room around them. */
export function venueBounds(venues: Pick<VenueDetail, "lat" | "lng">[], pad = 0.01): [[number, number], [number, number]] | null {
  if (!venues.length) return null;
  const lats = venues.map((v) => v.lat);
  const lngs = venues.map((v) => v.lng);
  return [[Math.min(...lngs) - pad, Math.min(...lats) - pad], [Math.max(...lngs) + pad, Math.max(...lats) + pad]];
}

/** Shortlist entries with their map details, in shortlist order. Unknown names are left out. */
export function venuesFor(e: Event, details: VenueDetail[] = [...SAMPLE_VENUES, ...NEW_YORK_SAMPLE_VENUES]): VenueDetail[] {
  return e.venue.shortlist.flatMap((v) => {
    const d = details.find((x) => x.name === v.name);
    return d ? [{ ...d, area: v.area, capacity: v.capacity, price: v.price }] : [];
  });
}

/* ---------- Guest list you can ask ---------- */

export type GuestStatus = "going" | "invited" | "checked" | "contact";
export type SponsorStage = "not-contacted" | "talking" | "confirmed";
export type SponsorLink = { tier: string; stage: SponsorStage; amount: number };
/**
 * One person in the People list. Guests and sponsor contacts live together: a sponsor contact can be
 * a guest too. "contact" means not invited as a guest. Enriched means company and role came from LinkedIn.
 */
export type Guest = { id: string; name: string; role: string; company: string; industry: string; status: GuestStatus; vip: boolean; wants: string; enriched: boolean; sponsor?: SponsorLink; photo?: PhotoSource; photoUrl?: string; found?: FoundDetails };
/** What a sample lookup turns up for someone still missing details. */
export type FoundDetails = { role: string; company: string; industry: string; wants: string; photo?: PhotoSource; photoUrl?: string };
/** Where a face comes from: a LinkedIn profile found by enrichment, or a photo column in the imported CSV. */
export type PhotoSource = "linkedin" | "csv";
export type GuestChip = "all" | "going" | "invited" | "checked" | "vip";
export const GUEST_CHIPS: { id: GuestChip; label: string }[] = [
  { id: "all", label: "All" },
  { id: "going", label: "Going" },
  { id: "invited", label: "Not replied" },
  { id: "checked", label: "Checked in" },
  { id: "vip", label: "VIP" },
];

export const SAMPLE_GUESTS: Guest[] = [
  { id: "g1", name: "Amara Okafor", role: "Partnerships lead", company: "Northwind Bank", industry: "Fintech", status: "going", vip: true, wants: "Founders raising a seed round", enriched: true, photo: "linkedin", sponsor: { tier: "Headline", stage: "talking", amount: 1500 } },
  { id: "g2", name: "Tunde Bello", role: "Founder", company: "Lagos Ventures", industry: "Investing", status: "going", vip: true, wants: "Early fintech and logistics teams", enriched: true, photo: "linkedin" },
  { id: "g3", name: "Sara Mensah", role: "Lawyer", company: "Brightline Legal", industry: "Legal", status: "going", vip: false, wants: "Startups needing legal help", enriched: true, photo: "csv", sponsor: { tier: "Friend", stage: "confirmed", amount: 150 } },
  { id: "g4", name: "Kofi Asante", role: "Founder", company: "Paystack Pal", industry: "Fintech", status: "going", vip: false, wants: "Angel investors", enriched: true, photo: "linkedin" },
  { id: "g5", name: "Nia Adeyemi", role: "Product manager", company: "Kora", industry: "Fintech", status: "invited", vip: false, wants: "Other product people", enriched: false },
  { id: "g6", name: "Yaw Boateng", role: "Founder", company: "FarmLink", industry: "Agritech", status: "going", vip: false, wants: "Distribution partners", enriched: true, photo: "linkedin" },
  { id: "g7", name: "Zainab Musa", role: "Investor", company: "Savanna Capital", industry: "Investing", status: "invited", vip: true, wants: "Climate and agritech founders", enriched: true, photo: "linkedin" },
  { id: "g8", name: "Daniel Osei", role: "Engineer", company: "Flutter Labs", industry: "Software", status: "going", vip: false, wants: "A cofounder", enriched: true, photo: "csv" },
  { id: "g9", name: "Ife Johnson", role: "Founder", company: "MedHub", industry: "Health", status: "invited", vip: false, wants: "Hospital partners", enriched: false },
  { id: "g10", name: "Chidi Eze", role: "Designer", company: "Studio Eze", industry: "Design", status: "going", vip: false, wants: "Startups needing a brand", enriched: true, photo: "csv" },
  { id: "g11", name: "Efua Owusu", role: "Founder", company: "SolarBox", industry: "Climate", status: "going", vip: false, wants: "Impact investors", enriched: true, photo: "linkedin" },
  { id: "g12", name: "Musa Bako", role: "Analyst", company: "Lagos Ventures", industry: "Investing", status: "invited", vip: false, wants: "Deal flow", enriched: false },
  { id: "s1", name: "Grace Danso", role: "Head of brand", company: "Sahel Telecom", industry: "Telecoms", status: "contact", vip: false, wants: "Brand reach with young founders", enriched: true, photo: "linkedin", sponsor: { tier: "Partner", stage: "talking", amount: 500 } },
  { id: "s2", name: "Ade Lawal", role: "Marketing director", company: "Lagos Ventures", industry: "Investing", status: "contact", vip: false, wants: "Deal flow from the room", enriched: true, photo: "linkedin", sponsor: { tier: "Partner", stage: "not-contacted", amount: 500 } },
  { id: "s3", name: "Femi Adesina", role: "", company: "Copper Coffee", industry: "Food and drink", status: "contact", vip: false, wants: "Free coffee in return for the logo on the wall", enriched: false, sponsor: { tier: "Friend", stage: "not-contacted", amount: 150 } },
];

/* ---------- People: guests and sponsor contacts in one list ---------- */

export type PeopleView = "guests" | "sponsors" | "everyone";
export const PEOPLE_VIEWS: { id: PeopleView; label: string }[] = [
  { id: "everyone", label: "All people" },
  { id: "guests", label: "Guests" },
  { id: "sponsors", label: "Sponsors" },
];
export const inView = (p: Guest, v: PeopleView) => (v === "guests" ? p.status !== "contact" : v === "sponsors" ? !!p.sponsor : true);

export type SponsorChip = "all" | SponsorStage;
export const SPONSOR_CHIPS: { id: SponsorChip; label: string }[] = [
  { id: "all", label: "All" },
  { id: "not-contacted", label: "Not contacted" },
  { id: "talking", label: "In talks" },
  { id: "confirmed", label: "Confirmed" },
];
export const SPONSOR_STAGE_LABEL: Record<SponsorStage, string> = { "not-contacted": "Not contacted", talking: "In talks", confirmed: "Confirmed" };
export const sponsorChipMatch = (p: Guest, c: SponsorChip) => !!p.sponsor && (c === "all" || p.sponsor.stage === c);

/** Sponsor money and counts for the People card. Confirmed is counted; in talks is what could come. */
export function sponsorSummary(people: Guest[]) {
  const s = people.filter((p) => p.sponsor).map((p) => p.sponsor as SponsorLink);
  const confirmed = s.filter((x) => x.stage === "confirmed");
  const talking = s.filter((x) => x.stage === "talking");
  return {
    total: s.length,
    confirmed: confirmed.length,
    talking: talking.length,
    notContacted: s.length - confirmed.length - talking.length,
    confirmedAmount: confirmed.reduce((n, x) => n + x.amount, 0),
    possibleAmount: talking.reduce((n, x) => n + x.amount, 0),
  };
}

export const enrichedCount = (people: Guest[]) => people.filter((p) => p.enriched).length;

export const chipMatch = (g: Guest, chip: GuestChip) => g.status !== "contact" && (chip === "all" ? true : chip === "vip" ? g.vip : g.status === chip);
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
  if (/sponsor/.test(q)) { out = out.filter((g) => g.sponsor); said.push("sponsor contacts"); }
  if (/in talks|talking/.test(q)) { out = out.filter((g) => g.sponsor?.stage === "talking"); said.push("in talks"); }
  if (/missing details|not filled|no linkedin/.test(q)) { out = out.filter((g) => !g.enriched); said.push("details missing"); }
  const roles = ["founder", "investor", "engineer", "designer", "lawyer", "analyst"];
  const role = roles.find((r) => q.includes(r));
  if (role) { out = out.filter((g) => g.role.toLowerCase().includes(role)); said.push(`${role}s`); }
  // Someone with no industry yet must not match every question.
  const industries = [...new Set(gs.map((g) => g.industry.toLowerCase()).filter(Boolean))];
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

export const SPONSOR_ASK_SUGGESTIONS = ["Sponsors in talks", "Who is missing details?", "Fintech sponsors"];

/** The industry most of these people share, if any. */
export function topIndustry(people: Guest[]): string | null {
  const counts = new Map<string, number>();
  for (const p of people) if (p.industry) counts.set(p.industry, (counts.get(p.industry) ?? 0) + 1);
  let best: string | null = null;
  for (const [k, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = k;
  return best;
}

/** Questions to offer under the ask box, using the industry these people actually work in. */
export function askSuggestions(view: "guests" | "sponsors" | "everyone", people: Guest[]): string[] {
  const top = topIndustry(view === "sponsors" ? people.filter((p) => p.sponsor) : people);
  if (view === "guests") return ["Who hasn't replied?", top ? `Who's in ${top.toLowerCase()}?` : GUEST_ASK_SUGGESTIONS[1]!, "Show VIPs"];
  if (view === "sponsors") return ["Sponsors in talks", "Who is missing details?", top ? `${top} sponsors` : SPONSOR_ASK_SUGGESTIONS[2]!];
  return ["Who is missing details?", "Show VIPs", top ?? "Fintech"];
}

/* ---------- Timeline: what gets settled when ---------- */

export type MilestoneId = "page" | "invites" | "venue" | "sponsors" | "crew" | "reminder" | "doors";
export type MilestoneStatus = "done" | "late" | "next" | "later";
export type Milestone = { id: MilestoneId; label: string; date: string; status: MilestoneStatus; detail: string };

const MILESTONES: { id: MilestoneId; label: string; offset: number; detail: string }[] = [
  { id: "page", label: "Event page live", offset: -40, detail: "Luma and Eventbrite pages up" },
  { id: "invites", label: "Invites out", offset: -20, detail: "Sent to your community list" },
  { id: "venue", label: "Venue confirmed", offset: -7, detail: "Pick one from your shortlist" },
  { id: "sponsors", label: "Sponsors locked", offset: -5, detail: "Every sponsor confirmed or dropped" },
  { id: "crew", label: "Crew filled", offset: -3, detail: "Every shift has someone" },
  { id: "reminder", label: "Reminder to guests", offset: -2, detail: "Goes out at 9:00" },
  { id: "doors", label: "Doors open", offset: 0, detail: "The night itself" },
];

/** Adds days to a YYYY-MM-DD date, staying on calendar days whatever the time zone. */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + n)).toISOString().slice(0, 10);
}
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Milestones counted back from the event day. The first open one still ahead is "next"; open ones already past are "late". */
export function timelineFor(e: Event, now: Date, done: MilestoneId[]): Milestone[] {
  const today = isoDay(now);
  let nextGiven = false;
  return MILESTONES.map((m) => {
    const date = addDays(e.date, m.offset);
    let status: MilestoneStatus;
    if (done.includes(m.id)) status = "done";
    else if (date < today) status = "late";
    else if (!nextGiven) { status = "next"; nextGiven = true; }
    else status = "later";
    return { id: m.id, label: m.label, date, status, detail: m.detail };
  });
}
/** What the strip under the countdown shows: open milestones, overdue ones first, then the soonest. */
export const upcomingMilestones = (ms: Milestone[], n = 2) => ms.filter((m) => m.status !== "done").slice(0, n);

/** Days from today to a date, in plain words. */
export function dueLabel(date: string, now: Date): string {
  const [y, m, d] = date.split("-").map(Number);
  const n = Math.round((Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n > 1) return `in ${n} days`;
  return n === -1 ? "1 day late" : `${-n} days late`;
}

export const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Month grids (Monday first) covering every month from the first date to the last. */
export function monthGrids(from: string, to: string, maxMonths = 3): { label: string; weeks: (string | null)[][] }[] {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  const out: { label: string; weeks: (string | null)[][] }[] = [];
  let y = fy ?? 1970;
  let m = (fm ?? 1) - 1;
  const endY = ty ?? y;
  const endM = (tm ?? 1) - 1;
  while ((y < endY || (y === endY && m <= endM)) && out.length < maxMonths) {
    const first = new Date(Date.UTC(y, m, 1));
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7;
    const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`)];
    while (cells.length % 7) cells.push(null);
    const weeks: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    out.push({ label: first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }), weeks });
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }
  return out;
}

/* ---------- Crew, its own section ---------- */

export function crewSummary(e: Event) {
  const needed = e.volunteers.roles.reduce((n, r) => n + r.needed, 0);
  const filled = e.volunteers.roles.reduce((n, r) => n + Math.min(r.filled, r.needed), 0);
  return { needed, filled, open: needed - filled, full: needed > 0 && filled >= needed };
}

/* ---------- Filling in people's details, one column at a time ---------- */

export type DetailSource = "LinkedIn" | "Company site";
export type FillResult = { ok: true; role: string; source: DetailSource } | { ok: false; reason: string };

/** The steps a cell shows while it fills, and how it ends. LinkedIn first, the company's own site as backup. */
export function fillPlan(p: Guest, attempt: number): { steps: string[]; result: FillResult } {
  const linkedin = `Searching LinkedIn for ${p.name}`;
  const site = `Checking ${p.company}'s site`;
  if (p.id === "s3" && attempt === 0) return { steps: [linkedin], result: { ok: false, reason: "No LinkedIn profile found" } };
  if (p.id === "s3") return { steps: [site, `Reading ${p.company}'s team page`], result: { ok: true, role: "Owner", source: "Company site" } };
  const company = p.company || p.found?.company;
  return { steps: [linkedin, company ? `Matching ${company}` : "Checking their work email"], result: { ok: true, role: p.role || p.found?.role || "Team member", source: "LinkedIn" } };
}

/** A finished lookup: what it turned up goes on the person, with the role it settled on. */
export function withFound(g: Guest, role: string): Guest {
  const { found, ...rest } = g;
  return { ...rest, ...found, enriched: true, role };
}

export const detailLine = (p: Pick<Guest, "role" | "company">) => (p.role ? `${p.role} at ${p.company}` : p.company);

/** Order to fill a column in: only people missing details, two at a time. */
export const fillQueue = (people: Guest[]) => people.filter((p) => !p.enriched).map((p) => p.id);

/* ---------- Faces: who someone is, at a glance ---------- */

export type PeopleLayout = "faces" | "table" | "list";
export type FaceCue = "vip" | "sponsor" | "missing" | "none";
/** The one cue a face carries on its ring: VIP first, then sponsor, then missing details. */
export const faceCue = (p: Guest): FaceCue => (p.vip ? "vip" : p.sponsor ? "sponsor" : !p.enriched ? "missing" : "none");
/** A steady colour per name, so a stand-in face looks the same every time. */
export const faceHue = (name: string) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/* ---------- The organiser's profile and settings ---------- */

export const EVENT_KINDS = ["Networking", "Conference", "Community", "Party", "Workshop", "Dinner"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const EVENT_SIZES = [
  { id: "s", label: "Under 50" },
  { id: "m", label: "50 to 100" },
  { id: "l", label: "100 to 200" },
  { id: "xl", label: "200 plus" },
] as const;
export type EventSize = (typeof EVENT_SIZES)[number]["id"];
export type Organiser = { name: string; org: string; role: string; city: string; kinds: EventKind[]; size: EventSize; help?: string[] };

export const SAMPLE_ORGANISER: Organiser = { name: "Kemi Adeyemi", org: "Founders Collective", role: "Community lead", city: "London", kinds: ["Networking", "Community"], size: "xl" };

/** Which parts of the event home lead for this organiser, from what they run. The profile is what tailors the app. */
export function homeLeads(o: Pick<Organiser, "kinds" | "size" | "help">): string[] {
  const lead: string[] = [];
  const add = (...s: string[]) => s.forEach((x) => !lead.includes(x) && lead.push(x));
  // What they asked for help with comes first: that's the work they want off their hands.
  for (const h of o.help ?? []) add(HELP_LEAD[h] ?? h);
  for (const k of o.kinds) {
    if (k === "Networking") add("People", "Listings");
    if (k === "Conference") add("Programme", "Sponsors");
    if (k === "Community") add("Crew", "People");
    if (k === "Party") add("Listings", "Crew");
    if (k === "Workshop") add("Programme", "Listings");
    if (k === "Dinner") add("Venue", "People");
  }
  if (o.size === "l" || o.size === "xl") add("Sponsors", "Money");
  return (lead.length ? lead : ["Listings", "People", "Venue"]).slice(0, 4);
}

/** The onboarding help choices, as the part of the home that does that work. */
export const HELP_LEAD: Record<string, string> = {
  "Finding a venue": "Venue",
  "Finding sponsors": "Sponsors",
  "Setting a ticket price": "Money",
  Volunteers: "Crew",
  Programme: "Programme",
  Budget: "Money",
};
const KIND_FROM_ANSWER: Record<string, EventKind> = { meetup: "Community", class: "Workshop", community: "Community", dinner: "Dinner", supper: "Dinner" };
const real = (v?: string) => (v && v.trim() && v !== "Open" ? v.trim() : null);

/** The organiser profile from onboarding answers: what they run, how big, and what they want help with. */
export function organiserFromFacts(f: Partial<Record<"kind" | "people" | "help" | "organiser" | "address", string>>, base: Organiser): Organiser {
  const kindText = real(f.kind)?.toLowerCase() ?? "";
  const kind = EVENT_KINDS.find((k) => kindText.includes(k.toLowerCase())) ?? Object.entries(KIND_FROM_ANSWER).find(([w]) => kindText.includes(w))?.[1];
  const n = Number(real(f.people)?.replace(/[^\d]/g, "") ?? NaN);
  const size: EventSize | null = Number.isFinite(n) && n > 0 ? (n < 50 ? "s" : n < 100 ? "m" : n < 200 ? "l" : "xl") : null;
  const help = (real(f.help) ?? "").split(",").map((h) => h.trim()).filter((h) => h in HELP_LEAD);
  return {
    ...base,
    ...(real(f.organiser) ? { name: real(f.organiser)! } : {}),
    ...(real(f.address) ? { city: real(f.address)! } : {}),
    kinds: kind ? [kind] : base.kinds,
    size: size ?? base.size,
    help,
  };
}
/** True when onboarding said enough to tailor the home. */
export const tailorsHome = (f: Partial<Record<"kind" | "people" | "help", string>>) => !!(real(f.kind) || real(f.help) || real(f.people));

/** The cards below the fold that can move up; the ones that lead go first, the rest keep their order. */
export const MOVABLE_SECTIONS = ["Timeline", "Programme", "People", "Crew", "Targets", "Venue", "Money", "Files"] as const;
export type MovableSection = (typeof MOVABLE_SECTIONS)[number];
const LEAD_SECTION: Record<string, MovableSection> = { People: "People", Sponsors: "People", Crew: "Crew", Venue: "Venue", Money: "Money", Programme: "Programme" };
export function sectionOrder(leads: string[]): MovableSection[] {
  const first: MovableSection[] = [];
  for (const l of leads) { const s = LEAD_SECTION[l]; if (s && !first.includes(s)) first.push(s); }
  return [...first, ...MOVABLE_SECTIONS.filter((s) => !first.includes(s))];
}

export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

export type ConnectionState = "on" | "off";
export type Connection = { id: string; name: string; state: ConnectionState; on: string; off: string };

/** Sample connections for the settings page. Luma and Eventbrite match what the home shows as listed. */
export const SAMPLE_CONNECTIONS: Connection[] = [
  { id: "luma", name: "Luma", state: "on", on: "Guests come in from your Luma link", off: "Bring in guests from your Luma link" },
  { id: "eventbrite", name: "Eventbrite", state: "on", on: "Ticket buyers come in from your export", off: "Bring in ticket buyers from Eventbrite" },
  { id: "gmail", name: "Gmail", state: "off", on: "Invites and reminders go from your own email", off: "Send invites and reminders from your own email" },
  { id: "outlook", name: "Outlook", state: "off", on: "Invites and reminders go from your own email", off: "Send invites and reminders from your own email" },
  { id: "whatsapp", name: "WhatsApp", state: "off", on: "Text your event and your guests", off: "Text your event and your guests" },
];

export const NOTIFY_OPTIONS = [
  { id: "morning", label: "Morning summary", detail: "One message with what needs you today" },
  { id: "signup", label: "New sign ups", detail: "When someone gets a ticket" },
  { id: "sponsor", label: "Sponsor replies", detail: "When a sponsor answers you" },
  { id: "crew", label: "Crew changes", detail: "When someone drops a shift" },
] as const;
export type NotifyId = (typeof NOTIFY_OPTIONS)[number]["id"];

/* ---------- Files: agenda, newsletters, booklets, decks ---------- */

export const FILE_GROUPS = ["Agenda", "Newsletters", "Booklets", "Sponsor decks", "Posters", "Other"] as const;
export type FileGroup = (typeof FILE_GROUPS)[number];
/** Each file says where it turns up, so it reaches the organiser at the moment it is needed. */
export type EventFile = { id: string; name: string; group: FileGroup; size: string; where: string; url?: string };

export const SAMPLE_FILES: EventFile[] = [
  { id: "f1", name: "Founders Night agenda.pdf", group: "Agenda", size: "180 KB", where: "Shows on the night screen" },
  { id: "f2", name: "December newsletter.docx", group: "Newsletters", size: "64 KB", where: "Goes into To send on Tue 8 Dec" },
  { id: "f3", name: "Event booklet.pdf", group: "Booklets", size: "2.4 MB", where: "Goes out with the wrap up" },
  { id: "f4", name: "Sponsor deck.pdf", group: "Sponsor decks", size: "3.1 MB", where: "Attached to sponsor follow ups" },
];

const WHERE: Record<FileGroup, string> = {
  Agenda: "Shows on the night screen",
  Newsletters: "Goes into To send when it's due",
  Booklets: "Goes out with the wrap up",
  "Sponsor decks": "Attached to sponsor follow ups",
  Posters: "Sets your event colour",
  Other: "Kept with your event",
};

/** Sorts a new file by its name, so the organiser doesn't have to file it. */
export const isPosterImage = (name: string, type: string) => type.startsWith("image/") && fileGroupFor(name) === "Posters";
export function fileGroupFor(name: string): FileGroup {
  const n = name.toLowerCase();
  if (/agenda|programme|program|schedule|run of show|running order/.test(n)) return "Agenda";
  if (/newsletter|update|bulletin/.test(n)) return "Newsletters";
  if (/booklet|brochure|guide|handbook|zine/.test(n)) return "Booklets";
  if (/deck|sponsor|partnership|pitch/.test(n)) return "Sponsor decks";
  if (/poster|flyer|cover|artwork|banner/.test(n)) return "Posters";
  return "Other";
}

export const whereFor = (g: FileGroup) => WHERE[g];
/** Files added during onboarding, sorted into the Files card's groups. */
export function filesFromOnboarding(fs: { id: string; name: string; bytes: number }[], urlFor: (id: string) => string | undefined = () => undefined): EventFile[] {
  return fs.map((f) => { const group = fileGroupFor(f.name); const url = urlFor(f.id); return { id: f.id, name: f.name, group, size: fileSize(f.bytes), where: whereFor(group), ...(url ? { url } : {}) }; });
}

export function fileSize(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/** The file group a talk bar question is about, if it names one. */
export function fileAsked(text: string): FileGroup | null {
  const q = text.toLowerCase();
  if (/agenda|programme|schedule|run of show/.test(q)) return "Agenda";
  if (/newsletter/.test(q)) return "Newsletters";
  if (/booklet|brochure/.test(q)) return "Booklets";
  if (/deck/.test(q)) return "Sponsor decks";
  return null;
}

/* ---------- Sponsors page ---------- */

export type TierView = { name: string; amount: number; slots: number; confirmed: Guest[]; talking: Guest[]; open: number };

/** Each tier with who fills its slots. Confirmed take a slot; in talks are shown beside it as possible. */
export function sponsorTiers(e: Event, people: Guest[]): TierView[] {
  return e.sponsors.tiers.map((t) => {
    const inTier = people.filter((p) => p.sponsor?.tier === t.name);
    const confirmed = inTier.filter((p) => p.sponsor?.stage === "confirmed");
    const talking = inTier.filter((p) => p.sponsor?.stage === "talking");
    return { name: t.name, amount: t.amount, slots: t.slots, confirmed, talking, open: Math.max(0, t.slots - confirmed.length) };
  });
}

/** The sponsor target from the event's goals, like "3 sponsors", or null when there isn't one. */
export function sponsorGoal(e: Event): number | null {
  for (const m of e.goals.metrics) {
    const hit = m.match(/(\d+)\s+sponsors?/i);
    if (hit) return Number(hit[1]);
  }
  return null;
}

/** The one next move for a sponsor contact, by stage. */
export const SPONSOR_NEXT: Record<SponsorStage, { label: string; done: string } | null> = {
  "not-contacted": { label: "Mark contacted", done: "Moved to in talks" },
  talking: { label: "Mark confirmed", done: "Marked confirmed" },
  confirmed: null,
};

/* ---------- Crew: who is helping, what they're doing, and what they still need to fill in ---------- */

export type CrewItem = { id: string; label: string; done: boolean };
export type CrewMember = {
  id: string; name: string; role: string; status: "confirmed" | "invited";
  shift: string; doing: string; about: string; from: string; checklist: CrewItem[];
};
const items = (...l: [string, boolean][]): CrewItem[] => l.map(([label, done], i) => ({ id: `c${i}`, label, done }));
export const SAMPLE_CREW: CrewMember[] = [
  { id: "cr1", name: "Amara Osei", role: "Door and check in", status: "confirmed", shift: "17:30 to 19:30", doing: "Scanning passes at the main door", about: "Ran check in at your last two nights", from: "Your crowd, 4 events helped", checklist: items(["Confirm shift", true], ["Add a phone number for the night", true], ["Read the door brief", true]) },
  { id: "cr2", name: "Leo Martins", role: "Door and check in", status: "confirmed", shift: "17:30 to 19:30", doing: "Handing out name badges at the welcome table", about: "First time helping, came to Founders Night in October", from: "Sign up page", checklist: items(["Confirm shift", true], ["Add a phone number for the night", false], ["Pick a T shirt size", false], ["Read the door brief", true]) },
  { id: "cr3", name: "Priya Nair", role: "Hosts", status: "confirmed", shift: "18:00 to 21:00", doing: "Introducing newcomers in the main room", about: "Community lead at a fintech, knows half the room", from: "Your crowd, 6 events helped", checklist: items(["Confirm shift", true], ["Read the host brief", true]) },
  { id: "cr4", name: "Daniel Okafor", role: "Hosts", status: "confirmed", shift: "18:30 to 20:00", doing: "Keeping the fireside chat on time and passing the mic", about: "Hosts a monthly founder breakfast", from: "Crew pool", checklist: items(["Confirm shift", true], ["Read the host brief", false], ["Send a short bio for the welcome", false]) },
  { id: "cr5", name: "Sofia Rossi", role: "Hosts", status: "confirmed", shift: "17:45 to 19:00", doing: "Looking after speakers when they arrive", about: "Used to run speaker care at a conference", from: "Your crowd, 2 events helped", checklist: items(["Confirm shift", true], ["Add a phone number for the night", true]) },
  { id: "cr6", name: "Jonah Feld", role: "Photography", status: "invited", shift: "18:00 to 20:30", doing: "Asked to photograph the room and the speakers", about: "Shoots for a London startup newsletter", from: "Invited by you on Thu", checklist: items(["Confirm shift", false], ["Sign the photo consent form", false], ["Share a portfolio link", true]) },
];
export const crewOpen = (c: CrewMember) => c.checklist.filter((x) => !x.done);
/** How much crew still has to fill in, for the card and the top of the panel. */
export function crewTodoSummary(crew: CrewMember[]) {
  const behind = crew.filter((c) => crewOpen(c).length > 0);
  return { people: behind.length, items: behind.reduce((n, c) => n + crewOpen(c).length, 0), invited: crew.filter((c) => c.status === "invited").length };
}
/** The crew for each of the event's roles. Confirmed people fill a place; someone still invited doesn't yet. */
export function crewByRole(e: Event, crew: CrewMember[]) {
  return e.volunteers.roles.map((r) => {
    const people = crew.filter((c) => c.role === r.role);
    const filled = people.filter((c) => c.status === "confirmed").length;
    return { role: r.role, needed: r.needed, filled, people, open: Math.max(0, r.needed - filled) };
  });
}
/** Shifts filled across every role, counted from the crew themselves. */
export function crewShifts(e: Event, crew: CrewMember[]) {
  const roles = crewByRole(e, crew);
  const needed = roles.reduce((n, r) => n + r.needed, 0);
  const filled = roles.reduce((n, r) => n + Math.min(r.filled, r.needed), 0);
  return { needed, filled, open: needed - filled, full: filled >= needed };
}
/** Tick or untick one item. Ticking "Confirm shift" confirms an invited person. */
export function toggleCrewItem(crew: CrewMember[], personId: string, itemId: string): CrewMember[] {
  return crew.map((c) => {
    if (c.id !== personId) return c;
    const checklist = c.checklist.map((x) => (x.id === itemId ? { ...x, done: !x.done } : x));
    const confirm = checklist.find((x) => x.label === "Confirm shift");
    return { ...c, checklist, status: confirm ? (confirm.done ? "confirmed" : "invited") : c.status };
  });
}
/** The reminder line for one person: what they still need to fill in, in plain words. */
export function crewReminder(c: CrewMember): string | null {
  const open = crewOpen(c).map((x) => x.label.charAt(0).toLowerCase() + x.label.slice(1));
  if (!open.length) return null;
  const list = open.length > 1 ? `${open.slice(0, -1).join(", ")} and ${open[open.length - 1]}` : open[0];
  return `Reminder to ${c.name.split(" ")[0]} to ${list}`;
}

const firstNames = (list: CrewMember[]) => {
  const n = list.map((c) => c.name.split(" ")[0]);
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0] ?? "";
};

/** What the crew still have to fill in, in one line, for the top of the panel and the home card. */
export function crewTodoLine(crew: CrewMember[]): string {
  const t = crewTodoSummary(crew);
  if (!t.items) return "Everyone has filled in what they need";
  const who = firstNames(crew.filter((c) => crewOpen(c).length));
  return `${who} ${t.people === 1 ? "has" : "have"} ${t.items} ${t.items === 1 ? "thing" : "things"} to fill in`;
}

/* ---------- Programme: the night's running order ---------- */

export type SlotKind = "doors" | "talk" | "networking" | "close";
export type ProgrammeSlot = {
  id: string; time: string; end: string; title: string; kind: SlotKind; where: string;
  /** Who is on stage. Empty on a talk means it still needs someone. */
  who: string[];
  /** The crew member looking after this slot, by name. */
  crew?: string;
  checklist: CrewItem[];
};
const slotItems = (id: string, ...l: [string, boolean][]): CrewItem[] => l.map(([label, done], i) => ({ id: `${id}-${i}`, label, done }));
export const SAMPLE_PROGRAMME: ProgrammeSlot[] = [
  { id: "p1", time: "18:00", end: "18:45", title: "Doors open", kind: "doors", where: "Bar", who: [], crew: "Amara Osei", checklist: slotItems("p1", ["Guest list on the door scanner", true], ["Welcome drinks ordered", false]) },
  { id: "p2", time: "18:45", end: "19:00", title: "Welcome", kind: "talk", where: "Main room", who: ["You"], checklist: slotItems("p2", ["Welcome notes written", false], ["Thank the sponsors by name", false]) },
  { id: "p3", time: "19:00", end: "19:45", title: "Fireside chat", kind: "talk", where: "Main room", who: [], crew: "Daniel Okafor", checklist: slotItems("p3", ["Speaker confirmed", false], ["Questions agreed with the speaker", false], ["Mic check at 18:30", false]) },
  { id: "p4", time: "20:00", end: "21:15", title: "Open networking", kind: "networking", where: "Main room and bar", who: [], crew: "Priya Nair", checklist: slotItems("p4", ["Conversation prompts on the screen", false]) },
  { id: "p5", time: "21:15", end: "21:30", title: "Last orders and close", kind: "close", where: "Bar", who: [], checklist: slotItems("p5", ["Group photo before people leave", false]) },
];

export const slotNeedsSpeaker = (s: ProgrammeSlot) => s.kind === "talk" && s.who.length === 0;
export const slotOpen = (s: ProgrammeSlot) => s.checklist.filter((x) => !x.done);

const toMin = (t: string) => { const [h = 0, m = 0] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (n: number) => { const d = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`; };

/** The headline for the programme: when it runs, how many slots, and what still needs a speaker. */
export function programmeSummary(slots: ProgrammeSlot[]) {
  const sorted = [...slots].sort((a, b) => toMin(a.time) - toMin(b.time));
  const speakers = sorted.filter(slotNeedsSpeaker);
  return {
    start: sorted[0]?.time ?? "", end: sorted[sorted.length - 1]?.end ?? "", slots: sorted.length,
    needSpeaker: speakers.map((s) => s.title),
    items: sorted.reduce((n, s) => n + slotOpen(s).length, 0),
  };
}
/** One line for the top of the page and the home card. */
export function programmeLine(slots: ProgrammeSlot[]): string {
  const s = programmeSummary(slots);
  if (s.needSpeaker.length) {
    const t = s.needSpeaker.length > 1 ? `${s.needSpeaker.slice(0, -1).join(", ")} and ${s.needSpeaker[s.needSpeaker.length - 1]}` : s.needSpeaker[0];
    return `${t} still ${s.needSpeaker.length > 1 ? "need" : "needs"} a speaker`;
  }
  return s.items ? `${s.items} ${s.items === 1 ? "thing" : "things"} left to sort` : "Everything is sorted";
}
/** Move a slot and everything after it by some minutes, so the night keeps its gaps. */
export function shiftFrom(slots: ProgrammeSlot[], id: string, minutes: number): ProgrammeSlot[] {
  const from = slots.find((s) => s.id === id);
  if (!from) return slots;
  const at = toMin(from.time);
  return slots.map((s) => (toMin(s.time) >= at ? { ...s, time: toTime(toMin(s.time) + minutes), end: toTime(toMin(s.end) + minutes) } : s));
}
/** Add a slot in time order. A new slot runs 15 minutes until it's changed. */
export function addSlot(slots: ProgrammeSlot[], time: string, title: string): ProgrammeSlot[] {
  const id = `p${Date.now().toString(36)}`;
  const slot: ProgrammeSlot = { id, time, end: toTime(toMin(time) + 15), title: title.trim(), kind: "talk", where: "Main room", who: [], checklist: [] };
  return [...slots, slot].sort((a, b) => toMin(a.time) - toMin(b.time));
}
export function toggleSlotItem(slots: ProgrammeSlot[], slotId: string, itemId: string): ProgrammeSlot[] {
  return slots.map((s) => (s.id === slotId ? { ...s, checklist: s.checklist.map((x) => (x.id === itemId ? { ...x, done: !x.done } : x)) } : s));
}
