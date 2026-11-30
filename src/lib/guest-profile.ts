import { z } from "zod";

// Chip keys defined by the attendee app (src/components/join/attendee-app.ts). Keep in sync.
export const TYPE_KEYS = ["founder", "investor", "operator", "engineer", "creative", "recruiter", "student", "mentor"] as const;
export const FIELD_KEYS = ["finance", "fintech", "ai", "software", "design", "marketing", "media", "health", "climate", "property", "education", "consumer"] as const;
export const GOAL_KEYS = ["raise", "invest", "hire", "job", "clients", "buy", "cofounder", "advice", "advise", "peers"] as const;
export const SLOT_KEYS = ["arrival", "r1", "r2", "late"] as const;

export const inviteCodeSchema = z.string().trim().min(4).max(40).regex(/^[A-Za-z0-9_-]+$/);
export const isInviteCode = (v: unknown) => inviteCodeSchema.safeParse(v).success;

/** Returns a clean https://www.linkedin.com/in/... URL, "" for empty input, or null when invalid. */
export function normaliseLinkedIn(raw: string | null | undefined): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  if (u.protocol !== "https:" && !/^http:\/\//i.test(s)) return null;
  if (u.protocol === "http:") return null;
  const host = u.hostname.toLowerCase();
  if (host !== "linkedin.com" && host !== "www.linkedin.com") return null;
  if (u.username || u.password || u.port) return null;
  const path = u.pathname.replace(/\/+$/, "");
  if (!/^\/in\/[A-Za-z0-9_%-]+$/.test(path)) return null;
  return `https://www.linkedin.com${path}`;
}

const goalKey = z.union([z.enum(GOAL_KEYS), z.string().regex(/^x:.{1,58}$/).max(60)]);
const linkedIn = z.string().max(300).transform((v, ctx) => {
  const n = normaliseLinkedIn(v);
  if (n === null) { ctx.addIssue({ code: "custom", message: "Check your LinkedIn link." }); return z.NEVER; }
  return n;
});

export const answersSchema = z.object({
  name: z.string().trim().min(1).max(200),
  role: z.string().trim().max(200).default(""),
  co: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(60).default(""),
  linkedin: linkedIn.default(""),
  type: z.enum(TYPE_KEYS).or(z.literal("")).default(""),
  field: z.enum(FIELD_KEYS).or(z.literal("")).default(""),
  goals: z.array(goalKey).max(2).default([]),
  want: z.array(z.enum(TYPE_KEYS)).max(3).default([]),
  scope: z.enum(["field", "open"]).default("open"),
  slots: z.array(z.enum(SLOT_KEYS)).max(SLOT_KEYS.length).default([]),
  line: z.string().trim().max(90).default(""),
  optin: z.boolean().nullable().default(null),
});
export type Answers = z.infer<typeof answersSchema>;

export const saveInputSchema = z.object({ inviteCode: inviteCodeSchema, answers: answersSchema });

export const isComplete = (a: Answers) =>
  !!(a.name.trim() && a.type && a.field && a.goals.length >= 1 && a.want.length >= 1 && a.slots.length >= 1);

const uniq = <T,>(xs: T[]) => xs.filter((x, i) => xs.indexOf(x) === i);

/** Profile row keyed on the guest row's email, never one sent by the browser. */
export function toProfileRow(guestEmail: string, a: Answers) {
  const row: Record<string, unknown> = {
    email: guestEmail.trim().toLowerCase(),
    name: a.name,
    role: a.role || null,
    company: a.co || null,
    linkedin_url: a.linkedin || null,
    field: a.field || null,
    time_slots: uniq(a.slots),
    person_type: a.type || null,
    goals: uniq(a.goals),
    want_types: uniq(a.want),
    field_scope: a.scope,
    intro_line: a.line || null,
    matchmaking_opt_in: a.optin,
  };
  const sources: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === "email") continue;
    if (v === null || (Array.isArray(v) && v.length === 0)) continue;
    sources[k] = "guest";
  }
  row["field_sources"] = sources;
  return row;
}

/** Converts saved profile columns back to attendee app answers (for resuming on another device). */
export function fromProfileRow(p: Record<string, any> | null) {
  if (!p) return null;
  const pick = <T,>(schema: z.ZodType<T>, v: unknown, fb: T): T => { const r = schema.safeParse(v); return r.success ? r.data : fb; };
  const list = <T,>(schema: z.ZodType<T>, v: unknown, max: number): T[] =>
    (Array.isArray(v) ? v : []).filter((x) => schema.safeParse(x).success).slice(0, max) as T[];
  return {
    name: p["name"] ?? "", role: p["role"] ?? "", co: p["company"] ?? "", linkedin: normaliseLinkedIn(p["linkedin_url"]) ?? "",
    type: pick(z.enum(TYPE_KEYS), p["person_type"], "" as const), field: pick(z.enum(FIELD_KEYS), p["field"], "" as const),
    goals: list(goalKey, p["goals"], 2), want: list(z.enum(TYPE_KEYS), p["want_types"], 3),
    scope: pick(z.enum(["field", "open"]), p["field_scope"], "open" as const), slots: list(z.enum(SLOT_KEYS), p["time_slots"], SLOT_KEYS.length),
    line: String(p["intro_line"] ?? "").slice(0, 90), optin: typeof p["matchmaking_opt_in"] === "boolean" ? p["matchmaking_opt_in"] : null,
  };
}

const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * Merges a guest's save into the stored profile. A blank answer never wipes a value that came from
 * somewhere else (like Treg); it only clears a value the guest gave themselves. Sources are merged, not replaced.
 */
export function mergeProfileRow(existing: Record<string, any> | null, row: Record<string, unknown>) {
  if (!existing) return row;
  const before: Record<string, string> = existing["field_sources"] && typeof existing["field_sources"] === "object" && !Array.isArray(existing["field_sources"]) ? { ...existing["field_sources"] } : {};
  const incoming = (row["field_sources"] ?? {}) as Record<string, string>;
  const out: Record<string, unknown> = {};
  const sources: Record<string, string> = { ...before };
  for (const [k, v] of Object.entries(row)) {
    if (k === "field_sources") continue;
    if (k === "email") { out[k] = v; continue; }
    const keepTheirs = isEmpty(v) && !isEmpty(existing[k]) && before[k] !== undefined && before[k] !== "guest";
    if (keepTheirs) continue;
    out[k] = v;
    if (incoming[k]) sources[k] = incoming[k];
    else if (isEmpty(v) && sources[k] === "guest") delete sources[k];
  }
  out["field_sources"] = sources;
  return out;
}
