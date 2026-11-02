import { OPEN, type Facts } from "@/lib/onboarding.logic";

export type PanelId = "overview" | "goals" | "money" | "venue" | "sponsors" | "volunteers" | "programme" | "todo";
export const PANELS: { id: PanelId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "goals", label: "Goals" },
  { id: "money", label: "Money" },
  { id: "venue", label: "Venue" },
  { id: "sponsors", label: "Sponsors" },
  { id: "volunteers", label: "Volunteers" },
  { id: "programme", label: "Programme" },
  { id: "todo", label: "To do" },
];

export type PendingAction = {
  id: string;
  kind: "email" | "spend";
  panel: PanelId;
  title: string;
  to?: string;
  amount?: number;
  body: string;
  status: "draft" | "approved" | "sent";
};

export type Event = {
  name: string;
  status: "Draft" | "Ready" | "Live";
  date: string;
  city: string;
  headcount: number | null;
  nextDeadline: { label: string; date: string } | null;
  goals: { outcome: string; audience: string; metrics: string[] };
  money: { budget: number | null; ticketPrice: number | null; costs: { label: string; amount: number }[] };
  venue: { shortlist: { name: string; capacity: number; price: number; area: string }[]; selected: string | null };
  sponsors: { tiers: { name: string; amount: number; slots: number }[]; prospects: { company: string; tier: string; contact: string; stage: string }[] };
  volunteers: { roles: { role: string; needed: number; filled: number }[] };
  programme: { time: string; title: string; speaker: string }[];
  todos: { id: string; text: string; panel: PanelId; done: boolean }[];
  actions: PendingAction[];
};

export const SAMPLE_EVENT: Event = {
  name: "Founders Night London",
  status: "Draft",
  date: "2026-12-10",
  city: "London",
  headcount: 250,
  nextDeadline: { label: "Confirm venue", date: "2026-11-14" },
  goals: { outcome: "Meet people", audience: "African founders", metrics: ["250 attendees", "40 intros made", "3 sponsors"] },
  money: {
    budget: 2000,
    ticketPrice: 15,
    costs: [
      { label: "Venue", amount: 900 },
      { label: "Catering", amount: 650 },
      { label: "Marketing", amount: 150 },
    ],
  },
  venue: {
    shortlist: [
      { name: "The Yard", capacity: 300, price: 900, area: "Shoreditch" },
      { name: "Brixton Hall", capacity: 220, price: 700, area: "Brixton" },
      { name: "Kings Cross Loft", capacity: 260, price: 1100, area: "Kings Cross" },
    ],
    selected: null,
  },
  sponsors: {
    tiers: [
      { name: "Headline", amount: 1500, slots: 1 },
      { name: "Partner", amount: 500, slots: 3 },
      { name: "Friend", amount: 150, slots: 6 },
    ],
    prospects: [
      { company: "Northwind Bank", tier: "Headline", contact: "Amara Okafor", stage: "Draft ready" },
      { company: "Lagos Ventures", tier: "Partner", contact: "Tunde Bello", stage: "Not contacted" },
      { company: "Brightline Legal", tier: "Friend", contact: "Sara Mensah", stage: "Not contacted" },
    ],
  },
  volunteers: {
    roles: [
      { role: "Door and check in", needed: 4, filled: 2 },
      { role: "Hosts", needed: 3, filled: 3 },
      { role: "Photography", needed: 1, filled: 0 },
    ],
  },
  programme: [
    { time: "18:00", title: "Doors open", speaker: "" },
    { time: "18:45", title: "Welcome", speaker: "Host" },
    { time: "19:00", title: "Fireside chat", speaker: "" },
    { time: "20:00", title: "Open networking", speaker: "" },
  ],
  todos: [
    { id: "t1", text: "Send ticket link to the community list", panel: "money", done: false },
  ],
  actions: [
    { id: "a1", kind: "email", panel: "venue", title: "Venue enquiry to The Yard", to: "events@theyard.example", body: "Hello, we would love to hold Founders Night London on 10 December for about 250 people. Is the main room free?", status: "draft" },
    { id: "a2", kind: "email", panel: "sponsors", title: "Sponsor outreach to Northwind Bank", to: "amara@northwind.example", body: "Hi Amara, we are hosting 250 African founders in London and would love Northwind as headline partner.", status: "draft" },
    { id: "a3", kind: "spend", panel: "money", title: "Catering deposit", amount: 200, body: "Deposit to hold the caterer for 10 December.", status: "draft" },
    { id: "a4", kind: "email", panel: "volunteers", title: "Volunteer call out", to: "Community list", body: "We need 2 more door helpers and a photographer for Founders Night. Reply if you can help.", status: "draft" },
  ],
};

const val = (v?: string) => (v && v !== OPEN ? v : undefined);
const num = (v?: string) => {
  const n = Number(String(v ?? "").replace(/[^\d.]/g, ""));
  return val(v) && !isNaN(n) && n > 0 ? n : undefined;
};

/** Chat answers win over sample values. */
export function applyFacts(e: Event, f: Facts): Event {
  return {
    ...e,
    name: val(f.name) ?? e.name,
    date: val(f.date) ?? e.date,
    city: val(f.address) ?? e.city,
    headcount: num(f.people) ?? e.headcount,
    goals: { ...e.goals, outcome: val(f.goals) ?? e.goals.outcome, audience: val(f.audience) ?? e.goals.audience },
    money: { ...e.money, budget: num(f.budget) ?? e.money.budget, ticketPrice: num(f.ticket_price) ?? e.money.ticketPrice },
    venue: { ...e.venue, selected: val(f.venue) ?? e.venue.selected },
  };
}

export const spend = (e: Event) => e.money.costs.reduce((s, c) => s + c.amount, 0);
export const breakEven = (e: Event) =>
  e.money.ticketPrice ? Math.ceil(Math.max(0, spend(e) - sponsorIncome(e)) / e.money.ticketPrice) : null;
export const sponsorIncome = (_e: Event) => 0;
export const pendingCount = (e: Event) => e.actions.filter((a) => a.status === "draft").length;

export type Health = "good" | "warn" | "empty";
export function health(e: Event, p: PanelId): Health {
  switch (p) {
    case "goals": return !e.goals.outcome ? "empty" : e.goals.metrics.length ? "good" : "warn";
    case "money": return e.money.budget == null ? "empty" : spend(e) > e.money.budget ? "warn" : "good";
    case "venue": return !e.venue.shortlist.length ? "empty" : e.venue.selected ? "good" : "warn";
    case "sponsors": return !e.sponsors.prospects.length ? "empty" : "warn";
    case "volunteers": return !e.volunteers.roles.length ? "empty" : e.volunteers.roles.some((r) => r.filled < r.needed) ? "warn" : "good";
    case "programme": return !e.programme.length ? "empty" : e.programme.some((b) => !b.speaker) ? "warn" : "good";
    default: return "good";
  }
}

export type TodoItem = { id: string; text: string; panel: PanelId; done: boolean; source: "manual" | "gap" | "approval" };
/** Checklist from empty fields plus pending approvals plus manual todos. */
export function buildTodos(e: Event): TodoItem[] {
  const gaps: TodoItem[] = [];
  const gap = (id: string, text: string, panel: PanelId) => gaps.push({ id, text, panel, done: false, source: "gap" });
  if (!e.date) gap("g-date", "Set the date", "overview");
  if (!e.headcount) gap("g-head", "Set expected headcount", "overview");
  if (e.money.budget == null) gap("g-budget", "Set a budget", "money");
  if (e.money.ticketPrice == null) gap("g-price", "Set a ticket price", "money");
  if (!e.venue.selected) gap("g-venue", "Pick a venue from the shortlist", "venue");
  e.volunteers.roles.filter((r) => r.filled < r.needed).forEach((r) => gap(`g-vol-${r.role}`, `Find ${r.needed - r.filled} more: ${r.role}`, "volunteers"));
  e.programme.filter((b) => !b.speaker).forEach((b) => gap(`g-prog-${b.time}`, `Find a speaker for ${b.title} (${b.time})`, "programme"));
  const approvals: TodoItem[] = e.actions.filter((a) => a.status === "draft").map((a) => ({ id: a.id, text: `Approve: ${a.title}`, panel: a.panel, done: false, source: "approval" }));
  return [...approvals, ...gaps, ...e.todos.map((t) => ({ ...t, source: "manual" as const }))];
}
