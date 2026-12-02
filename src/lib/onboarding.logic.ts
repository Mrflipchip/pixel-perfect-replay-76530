import { z } from "zod";

export const OPEN = "Open";

export const FACT_KEYS = [
  "stage",
  "source",
  "kind",
  "goals",
  "name",
  "date",
  "start",
  "end",
  "timezone",
  "format",
  "venue",
  "address",
  "link",
  "people",
  "people_range",
  "pricing",
  "ticket_price",
  "budget",
  "help",
  "organiser",
  "website",
  "guests",
  "audience",
  "sponsors",
  "volunteers",
  "programme",
  "files",
] as const;
export type FactKey = (typeof FACT_KEYS)[number];
export type Facts = Partial<Record<FactKey, string>>;

export const QUESTION_TYPES = [
  "choice",
  "multi",
  "text",
  "when",
  "place",
  "number",
  "money",
  "upload",
] as const;

export const questionSchema = z.object({
  id: z.string().min(1).max(40),
  type: z.enum(QUESTION_TYPES),
  text: z.string().min(2).max(90),
  helper: z.string().max(140).nullable().optional(),
  choices: z.array(z.string().min(1).max(40)).max(6).nullable().optional(),
  escape: z.string().max(30).nullable().optional(),
  skippable: z.boolean().optional(),
});
export type Question = z.infer<typeof questionSchema>;

export type AnswerPayload = { text: string; fields?: Facts; escaped?: boolean; skipped?: boolean };

/** What the user entered on a screen, so Back can restore it. */
export type Draft = Record<string, unknown>;

export type StepResult = {
  question: Question | null;
  understood: string[];
  progress: number;
  done: boolean;
  facts: Facts;
  source: "model" | "fallback" | "start";
};

export const MAX_QUESTIONS = 14;

export const FORK_QUESTION: Question = {
  id: "stage",
  type: "choice",
  text: "Are you planning an event, or already running one?",
  helper: "This shapes the next few questions.",
  choices: ["Planning one", "Already running one"],
  escape: "Not sure",
  skippable: false,
};

/** Fields each question id covers. Escape marks these as Open. */
export const GROUPS: Record<string, FactKey[]> = {
  stage: ["stage"],
  source: ["source"],
  kind: ["kind"],
  goals: ["goals"],
  guests: ["guests"],
  name: ["name"],
  when: ["date", "start", "end"],
  where: ["venue"],
  people: ["people"],
  money: ["pricing", "budget"],
  help: ["help"],
  files: ["files"],
};

/** Where the event is listed. Website means any other event page the organiser pasted. */
export const SOURCES = ["Luma", "Eventbrite", "Website", "Neither"] as const;
export type ImportSource = "Luma" | "Eventbrite" | "Website";
const IMPORTED: readonly string[] = ["Luma", "Eventbrite", "Website"];

/** Every kind of event offered as a chip. Organisers can still type their own. */
export const EVENT_KINDS = [
  "Networking", "Party", "Workshop", "Conference", "Meetup", "Talk", "Panel", "Dinner",
  "Class", "Hackathon", "Launch", "Festival", "Concert", "Fundraiser", "Retreat", "Sports",
] as const;

const FALLBACK: { id: string; isKnown: (f: Facts) => boolean; q: Question }[] = [
  { id: "source", isKnown: (f) => (SOURCES as readonly string[]).includes(f.source ?? ""),
    q: { id: "source", type: "choice", text: "Paste your event link, or tell us where it is listed", helper: "Any event page link fills in most of this for you.", choices: ["Luma", "Eventbrite"], escape: "Neither" } },
  {
    id: "guests",
    isKnown: (f) => f.stage !== "Running" || !!f.guests,
    q: {
      id: "guests",
      type: "upload",
      text: "Add your guest list",
      helper: "A spreadsheet saved as CSV. We will only ask about gaps.",
      escape: "Not now",
    },
  },
  {
    id: "kind",
    isKnown: (f) => !!f.kind,
    q: {
      id: "kind",
      type: "choice",
      text: "What kind of event is it?",
      choices: [...EVENT_KINDS],
      escape: "Still deciding",
    },
  },
  {
    id: "goals",
    isKnown: (f) => !!f.goals,
    q: {
      id: "goals",
      type: "multi",
      text: "What should people get out of it?",
      choices: ["Meet people", "Learn something", "Find investors", "Find customers", "Build a community"],
      escape: "Not sure",
    },
  },
  {
    id: "name",
    isKnown: (f) => !!f.name,
    q: { id: "name", type: "text", text: "What is it called?", escape: "No name yet" },
  },
  {
    id: "when",
    isKnown: (f) => !!f.date,
    q: { id: "when", type: "when", text: "When is it?", escape: "Still deciding" },
  },
  {
    id: "where",
    isKnown: (f) => !!(f.venue || f.link || f.format === "Online"),
    q: { id: "where", type: "place", text: "Where will it happen?", escape: "No venue yet" },
  },
  {
    id: "people",
    isKnown: (f) => !!f.people,
    q: {
      id: "people",
      type: "number",
      text: "How many people do you expect?",
      choices: ["20", "50", "100", "250"],
      escape: "Not sure",
    },
  },
  {
    id: "money",
    isKnown: (f) => !!(f.pricing || f.budget),
    q: { id: "money", type: "money", text: "Is it free or paid?", escape: "Not sure" },
  },
  {
    id: "help",
    isKnown: (f) => !!f.help,
    q: {
      id: "help",
      type: "multi",
      text: "What can we take off your hands?",
      choices: ["Finding a venue", "Finding sponsors", "Setting a ticket price", "Volunteers", "Programme", "Budget"],
      escape: "Not sure",
    },
  },
  {
    id: "files",
    isKnown: (f) => !!f.files,
    q: {
      id: "files",
      type: "upload",
      text: "Any files for the event?",
      helper: "An agenda, newsletter, booklet or sponsor deck. They get sorted for you.",
      escape: "Not now",
    },
  },
];

/** A reassuring line behind the info icon, by question id. Keyed by id so model-written questions get it too. */
export const QUESTION_INFO: Record<string, string> = {
  kind: "Don't worry if you haven't planned it yet. Pick the closest one, or choose Still deciding and we'll plan it together.",
  goals: "Not sure yet? That's fine. This only helps us suggest the right tools, and you can change it later.",
  name: "No name yet is fine. We can come up with one together later.",
  when: "A rough date is enough for now. You can move it any time.",
  where: "No venue yet? We can help you find one once you're set up.",
  people: "A rough guess is fine. It helps us size the venue and the budget.",
  money: "Not decided? We can help you set a ticket price later.",
  help: "Pick anything you'd like a hand with. You can add more later.",
  files: "Nothing to add yet? Skip it. You can add files any time from your event home.",
};
export const infoFor = (id: string | null | undefined) => (id ? QUESTION_INFO[id] ?? null : null);

/** Steps whose answers come from a fixed list. A model question for one of them always keeps these chips. */
const FIXED_CHOICES: Record<string, { type: Question["type"]; choices: string[] }> = {
  kind: { type: "choice", choices: [...EVENT_KINDS] },
  goals: { type: "multi", choices: ["Meet people", "Learn something", "Find investors", "Find customers", "Build a community"] },
  help: { type: "multi", choices: ["Finding a venue", "Finding sponsors", "Setting a ticket price", "Volunteers", "Programme", "Budget"] },
};
/** Puts the fixed chips back on a question that arrived without them, keeping its wording. */
export function withChoices(q: Question): Question {
  const fixed = FIXED_CHOICES[q.id];
  if (!fixed) return q;
  const extra = q.type === fixed.type ? (q.choices ?? []).filter((c) => !fixed.choices.some((f) => f.toLowerCase() === c.toLowerCase())) : [];
  return { ...q, type: fixed.type, choices: [...fixed.choices, ...extra].slice(0, 20) };
}

export function fallbackQuestion(facts: Facts): Question | null {
  const q = FALLBACK.find((s) => !s.isKnown(facts))?.q ?? null;
  return q ? withName(q, facts) : null;
}

/** True when a planned step is already answered or Open. */
export function stepKnown(id: string, f: Facts): boolean {
  if (id === "stage") return !!f.stage;
  const s = FALLBACK.find((x) => x.id === id);
  return s ? s.isKnown(f) : true;
}

/** Event name when it is a real value. */
export function eventName(f: Facts): string | null {
  return f.name && f.name !== OPEN ? f.name : null;
}

const NAMED: Record<string, (n: string) => string> = {
  when: (n) => `When is ${n}?`,
  where: (n) => `Where will ${n} happen?`,
  people: (n) => `How many people do you expect at ${n}?`,
  money: (n) => `Is ${n} free or paid?`,
};
/** Reuse the event name in the question text when known. */
export function withName(q: Question, f: Facts): Question {
  const n = eventName(f);
  const t = n ? NAMED[q.id] : undefined;
  return t && n ? { ...q, text: t(n) } : q;
}

/** The standard question for a step, used when jumping back to edit it. */
export function questionFor(id: string, f: Facts): Question | null {
  if (id === "stage") return FORK_QUESTION;
  const s = FALLBACK.find((x) => x.id === id);
  return s ? withName(s.q, f) : null;
}

/** Splits text so the event name can be shown in italics. */
export function splitName(text: string, name: string | null): { text: string; em: boolean }[] {
  const i = name ? text.indexOf(name) : -1;
  if (!name || i < 0) return [{ text, em: false }];
  return [
    { text: text.slice(0, i), em: false },
    { text: name, em: true },
    { text: text.slice(i + name.length), em: false },
  ].filter((p) => p.text);
}

/** Steps still to ask, in order, including the opening fork. */
export function remainingSteps(f: Facts): number {
  return (f.stage ? 0 : 1) + FALLBACK.filter((s) => !s.isKnown(f)).length;
}
export function countdownLabel(f: Facts, done: boolean): string {
  if (done) return "All set";
  const n = remainingSteps(f);
  return n <= 1 ? "Last one" : `${n} more`;
}

export const STEP_ORDER = ["stage", "source", "guests", "kind", "goals", "name", "when", "where", "people", "money", "help", "files"] as const;
export const STEP_LABEL: Record<string, string> = {
  stage: "Stage", source: "Source", guests: "Guests", kind: "Type", goals: "Goals", name: "Name",
  when: "When", where: "Where", people: "People", money: "Price", help: "Help", files: "Files",
};

/** Short display for an ISO date, e.g. Sat 28 Nov. */
export function shortDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
}

/** Value shown in an answer pill for a step, or null when not answered yet. */
export function pillValue(id: string, f: Facts): string | null {
  const v = (() => {
    switch (id) {
      case "when": return f.date ? shortDate(f.date) : null;
      case "where": return f.venue ?? (f.format === "Online" ? "Online" : f.link ?? null);
      case "people": return f.people_range ?? f.people ?? null;
      case "money": return f.pricing ?? f.budget ?? null;
      default: { const k = GROUPS[id]?.[0]; return k ? (f[k] ?? null) : null; }
    }
  })();
  return v && v.trim() ? v : null;
}

export const HEADCOUNT_STOPS = [
  { label: "Under 20", value: "20" },
  { label: "20\u201350", value: "50" },
  { label: "50\u2013100", value: "100" },
  { label: "100\u2013250", value: "250" },
  { label: "250\u2013500", value: "500" },
  { label: "500+", value: "500" },
] as const;

const known = (v?: string) => !!v && v.trim() !== "";

/** Done when every step in the order is known or Open, or after the question limit. */
export function isDone(facts: Facts, questionCount: number): boolean {
  if (questionCount >= MAX_QUESTIONS) return true;
  return fallbackQuestion(facts) === null;
}

export function progressOf(facts: Facts, done: boolean): number {
  if (done) return 1;
  const steps = FALLBACK.filter((s) => s.id !== "guests");
  const n = steps.filter((s) => s.isKnown(facts)).length;
  return Math.min(0.95, 0.06 + n / steps.length);
}

/** Merge new facts in. Empty values never overwrite; real values replace Open. */
export function mergeFacts(base: Facts, incoming: Partial<Record<string, unknown>>): Facts {
  const out: Facts = { ...base };
  for (const key of FACT_KEYS) {
    const v = incoming[key];
    if (typeof v !== "string") continue;
    const t = v.trim();
    if (!t || /^(null|unknown|n\/a)$/i.test(t)) continue;
    if (t === OPEN && known(out[key]) && out[key] !== OPEN) continue;
    if (key === "people" && t !== OPEN) {
      const n = t.replace(/,/g, "").match(/\d+/);
      out[key] = n ? n[0] : t;
      continue;
    }
    out[key] = t;
  }
  return out;
}

export function markOpen(facts: Facts, questionId: string): Facts {
  if (questionId === "source") return { ...facts, source: "Neither" };
  const keys = GROUPS[questionId] ?? [];
  const out = { ...facts };
  for (const k of keys) if (!known(out[k])) out[k] = OPEN;
  return out;
}

const BANNED = /\b(ai|assistant|bot|chatbot|smart|magic)\b/i;
const DASHES = /[\u2012\u2013\u2014\u2015]|\s-\s/;
const FIRST_PERSON = /\b(I|I'm|I'll|I've|me|my)\b/;

export function copyProblem(s: string | null | undefined): string | null {
  if (!s) return null;
  if (BANNED.test(s)) return "banned word";
  if (DASHES.test(s)) return "dash";
  if (FIRST_PERSON.test(s)) return "first person";
  return null;
}

/** Validates a model question; returns null if it must be rejected. */
export function validateQuestion(raw: unknown, facts: Facts): Question | null {
  const parsed = questionSchema.safeParse(raw);
  if (!parsed.success) return null;
  const q = parsed.data;
  for (const s of [q.text, q.helper, q.escape, ...(q.choices ?? [])]) {
    if (copyProblem(s)) return null;
  }
  if (["choice", "multi"].includes(q.type) && (!q.choices || q.choices.length < 2)) return null;
  // Never ask about something already known (including Open).
  const keys = GROUPS[q.id];
  if (keys && keys.every((k) => known(facts[k]))) return null;
  return q;
}

/** Which single field a free typed answer fills when the model cannot help. */
const FREE_TEXT_KEY: Record<string, FactKey> = {
  kind: "kind",
  goals: "goals",
  name: "name",
  when: "date",
  where: "venue",
  people: "people",
  money: "pricing",
  help: "help",
};
export function freeTextFields(questionId: string, text: string): Facts {
  if (questionId === "source") {
    const source = SOURCES.find((v) => v.toLowerCase() === text.trim().toLowerCase());
    return source ? { source } : {};
  }
  const k = FREE_TEXT_KEY[questionId];
  const t = text.trim();
  if (!k || !t) return {};
  if (k === "pricing") return /free/i.test(t) ? { pricing: "Free" } : /paid|£|\d/i.test(t) ? { pricing: "Paid" } : {};
  return mergeFacts({}, { [k]: t });
}

/** Chat chips for a question, plus the field a chip fills. */
export function chipsFor(question: Question): { chips: string[]; multi: boolean; key: FactKey | null } {
  const q = withChoices(question);
  const max = FIXED_CHOICES[q.id] ? 20 : 6;
  if (q.id === "stage") return { chips: q.choices ?? [], multi: false, key: "stage" };
  if (q.type === "money") return { chips: ["Free", "Paid"], multi: false, key: "pricing" };
  if (q.type === "upload") return { chips: [], multi: false, key: q.id === "files" ? "files" : "guests" };
  const g = GROUPS[q.id];
  const key: FactKey | null = FREE_TEXT_KEY[q.id] ?? (g && g.length === 1 ? (g[0] ?? null) : null);
  if (q.type === "choice" || q.type === "multi" || q.type === "number")
    return { chips: (q.choices ?? []).slice(0, max), multi: q.type === "multi", key };
  return { chips: [], multi: false, key };
}

const OPEN_LABELS: [FactKey, string][] = [
  ["kind", "kind of event"],
  ["name", "name"],
  ["date", "date"],
  ["venue", "venue"],
  ["people", "numbers"],
  ["pricing", "ticket price"],
  ["budget", "budget"],
  ["goals", "goals"],
];
/** One closing line that points to what is still open. */
export function doneLine(f: Facts): string {
  const open = OPEN_LABELS.filter(([k]) => !known(f[k]) || f[k] === OPEN).map(([, l]) => l);
  if (!open.length) return "All done. Everything is on your dashboard.";
  const list = open.length > 1 ? open.slice(0, -1).join(", ") + " and " + open[open.length - 1] : open[0];
  return `All done for now. Still open: ${list}.`;
}

/** Goals stated by the kind itself: a networking event is for meeting people. */
export function statedGoals(f: Facts): Facts {
  if (!f.goals && f.kind && /network/i.test(f.kind)) return { ...f, goals: "Meet people" };
  return f;
}

/** Import facts are explicit screen answers, never model guesses. */
export type ImportedEvent = { name: string; date: string; venue: string; city: string; capacity: string; link: string };
export function importedEventFacts(source: ImportSource, event: ImportedEvent, guestCount?: number): Facts {
  return mergeFacts({}, { source, name: event.name, date: event.date.slice(0, 10), start: event.date.slice(11, 16), venue: event.venue, address: event.city, people: event.capacity, link: event.link,
    ...(source === "Website" ? { website: event.link } : {}),
    ...(guestCount === undefined ? {} : { guests: `${guestCount} guests from ${source}` }) });
}
export function mergeLockedFacts(model: Facts, locked: Facts): Facts {
  return mergeFacts(model, locked);
}
export function nextOnboardingQuestion(facts: Facts, modelQuestion: Question | null): Question | null {
  const next = fallbackQuestion(facts);
  const model = modelQuestion ? withChoices(modelQuestion) : null;
  if (!stepKnown("source", facts) || IMPORTED.includes(facts.source ?? "")) {
    return model?.id === next?.id ? model : next;
  }
  return model ?? next;
}
export function importCookieKey(cookie: string | undefined, eventId: string): string | null {
  const parts = cookie?.split(":");
  const key = parts?.[0] === eventId && parts.length === 2 ? parts[1] : null;
  return key && /^[a-f0-9]{32}$/.test(key) ? key : null;
}
export function importedLine(f: Facts): string {
  const details = [f.name, f.date ? shortDate(f.date) : null, f.people ? `${f.people} people` : null].filter(Boolean).join(", ");
  return `Got it from ${f.source === "Website" ? "your event page" : f.source}: ${details}.`;
}

/** Which listing site a pasted event link belongs to, so the import can start straight from it. */
export function detectEventLink(text: string): "Luma" | "Eventbrite" | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  let host: string;
  try { host = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`).hostname.toLowerCase(); } catch { return null; }
  if (host === "lu.ma" || host === "luma.com" || host.endsWith(".luma.com") || host.endsWith(".lu.ma")) return "Luma";
  if (/(^|\.)eventbrite\.[a-z.]+$/.test(host)) return "Eventbrite";
  return null;
}

/** One part of the event home that onboarding answers unlock, shown while the chat runs. */
export type HomePreviewItem = { id: string; label: string; unlocked: boolean; hint: string };

/**
 * What the organiser is building: parts of the event home that light up as answers arrive.
 * It looks ahead (what each answer unlocks) instead of repeating answers, which the pills already show.
 * An "Open" answer does not unlock anything, because nothing is known yet.
 */
export function homePreview(f: Facts): HomePreviewItem[] {
  const has = (...keys: FactKey[]) => keys.some((k) => !!f[k] && f[k] !== OPEN);
  return [
    { id: "countdown", label: "Countdown", unlocked: has("date"), hint: "Add a date" },
    { id: "venue", label: "Venue shortlist", unlocked: has("venue", "address", "link", "format"), hint: "Say where" },
    { id: "guests", label: "Guest list", unlocked: has("guests", "people", "people_range"), hint: "Say who is coming" },
    { id: "tickets", label: "Tickets and budget", unlocked: has("pricing", "ticket_price", "budget"), hint: "Add pricing" },
    { id: "invites", label: "Invites and passes", unlocked: has("name") && has("date"), hint: "Name it and date it" },
    { id: "crew", label: "Crew rota", unlocked: has("help", "volunteers"), hint: "Say what help you need" },
  ];
}

/** Each answer moves the bar this much straight away; each chip click a little. */
export const PROGRESS_NUDGE = { answer: 0.05, click: 0.015 } as const;

/**
 * The progress bar the organiser sees: it moves the moment they answer or click, before the server replies,
 * and never goes backwards. Nudges run at most 0.1 ahead of real progress and stop short of full until done.
 */
export function nudgeProgress(shown: number, real: number, amount = 0): number {
  const base = Math.max(shown, real);
  return Math.min(0.97, Math.max(base, Math.min(base + amount, real + 0.1)));
}
