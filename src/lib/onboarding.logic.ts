import { z } from "zod";

export const OPEN = "Open";

export const FACT_KEYS = [
  "stage",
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

export const MAX_QUESTIONS = 8;

export const FORK_QUESTION: Question = {
  id: "stage",
  type: "choice",
  text: "Are you planning an event, or already running one?",
  helper: "This shapes the next few questions.",
  choices: ["Planning one", "Already running one"],
  escape: null,
  skippable: false,
};

/** Fields each question id covers. Escape marks these as Open. */
export const GROUPS: Record<string, FactKey[]> = {
  stage: ["stage"],
  kind: ["kind"],
  goals: ["goals"],
  guests: ["guests"],
  name: ["name"],
  when: ["date", "start", "end"],
  where: ["venue"],
  people: ["people"],
  money: ["pricing", "budget"],
  help: ["help"],
};

const FALLBACK: { id: string; isKnown: (f: Facts) => boolean; q: Question }[] = [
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
      choices: ["Workshop", "Networking", "Conference", "Party", "Meetup", "Class"],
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
];

export function fallbackQuestion(facts: Facts): Question | null {
  return FALLBACK.find((s) => !s.isKnown(facts))?.q ?? null;
}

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
  const k = FREE_TEXT_KEY[questionId];
  const t = text.trim();
  if (!k || !t) return {};
  if (k === "pricing") return /free/i.test(t) ? { pricing: "Free" } : /paid|£|\d/i.test(t) ? { pricing: "Paid" } : {};
  return mergeFacts({}, { [k]: t });
}

/** Chat chips for a question, plus the field a chip fills. */
export function chipsFor(q: Question): { chips: string[]; multi: boolean; key: FactKey | null } {
  if (q.id === "stage") return { chips: q.choices ?? [], multi: false, key: "stage" };
  if (q.type === "money") return { chips: ["Free", "Paid"], multi: false, key: "pricing" };
  if (q.type === "upload") return { chips: [], multi: false, key: "guests" };
  const g = GROUPS[q.id];
  const key: FactKey | null = FREE_TEXT_KEY[q.id] ?? (g && g.length === 1 ? (g[0] ?? null) : null);
  if (q.type === "choice" || q.type === "multi" || q.type === "number")
    return { chips: (q.choices ?? []).slice(0, 6), multi: q.type === "multi", key };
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
