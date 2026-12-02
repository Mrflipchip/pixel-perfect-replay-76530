// Pure rules for showing an event's real guests on People and choosing who to look up.
// No I/O here so it stays testable; treg.functions.ts loads, looks up and saves.
import type { Guest, GuestStatus } from "./event-home";
import { normaliseLinkedIn } from "./guest-profile";

export type GuestProfile = { role: string | null; company: string | null; field: string | null; wants: string | null; linkedin_url: string | null; field_sources: unknown };
export type GuestRow = {
  id: string;
  name: string;
  email: string;
  approval_status: string | null;
  checked_in: boolean;
  linkedin_url: string | null;
  luma_answers: unknown;
  eventbrite_answers: unknown;
  profiles: GuestProfile | GuestProfile[] | null;
};

const GOING = new Set(["approved", "going", "attending", "accepted", "confirmed", "registered", "checked in"]);
// Mail services anyone can sign up to say nothing about where a person works.
const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com", "hotmail.com", "hotmail.co.uk", "outlook.com", "live.com", "live.co.uk", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.de", "mail.com", "zoho.com", "yandex.com", "qq.com", "163.com", "btinternet.com", "sky.com", "virginmedia.com", "fastmail.com", "hey.com", "tutanota.com"]);

const text = (v: unknown, max = 160) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : null);
export const profileOf = (r: GuestRow): GuestProfile | null => (Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles);

/** True for an address at a company's own domain, the only kind worth a lookup by email. */
export function isWorkEmail(email: string | null | undefined): boolean {
  const m = /^[^@\s]+@([^@\s]+\.[a-z]{2,})$/i.exec(String(email ?? "").trim());
  if (!m) return false;
  const domain = m[1]!.toLowerCase();
  return !FREE_MAIL.has(domain) && !/\.(edu|ac\.[a-z]{2})$/.test(domain);
}

/** Reads a registration answer whose question matches, such as "Company" or "What's your job title?". */
export function answerFor(answers: unknown, pattern: RegExp): string | null {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return null;
  for (const [q, a] of Object.entries(answers as Record<string, unknown>)) {
    if (pattern.test(q)) { const v = text(a); if (v) return v; }
  }
  return null;
}

const COMPANY_Q = /company|organi[sz]ation|employer|business name|where do you work|startup/i;
const ROLE_Q = /job ?title|\brole\b|position|occupation|what do you do/i;
const WANTS_Q = /meet|looking for|hope to|why (are you|do you)/i;
const FIELD_Q = /industry|sector|field/i;

/** Role and company from the guest's own profile first, then from their registration answers. */
export function detailsOf(r: GuestRow): { role: string | null; company: string | null } {
  const p = profileOf(r);
  const answers = [r.luma_answers, r.eventbrite_answers];
  const pick = (own: string | null | undefined, q: RegExp) => text(own) ?? answers.map((a) => answerFor(a, q)).find(Boolean) ?? null;
  return { role: pick(p?.role, ROLE_Q), company: pick(p?.company, COMPANY_Q) };
}

export function statusOf(r: Pick<GuestRow, "approval_status" | "checked_in">): GuestStatus {
  if (r.checked_in) return "checked";
  const s = (r.approval_status ?? "").trim().toLowerCase();
  return !s || GOING.has(s) ? "going" : "invited";
}

/** One imported guest as a row on People. */
export function guestFromRow(r: GuestRow): Guest {
  const p = profileOf(r);
  const { role, company } = detailsOf(r);
  const answers = [r.luma_answers, r.eventbrite_answers];
  return {
    id: r.id,
    name: text(r.name, 120) ?? r.email,
    role: role ?? "",
    company: company ?? "",
    industry: text(p?.field) ?? answers.map((a) => answerFor(a, FIELD_Q)).find(Boolean) ?? "",
    status: statusOf(r),
    vip: false,
    wants: text(p?.wants, 300) ?? answers.map((a) => answerFor(a, WANTS_Q)).find(Boolean) ?? "",
    enriched: !!(role || company),
  };
}

/** Real guests, going and checked in first, then by name. */
export function peopleFromRows(rows: GuestRow[]): Guest[] {
  const rank: Record<GuestStatus, number> = { checked: 0, going: 1, invited: 2, contact: 3 };
  return rows.map(guestFromRow).sort((a, b) => rank[a.status] - rank[b.status] || a.name.localeCompare(b.name));
}

export type LookupPlan = { linkedin: string } | { email: string } | null;

/** How to look a guest up: their LinkedIn link when they gave one, otherwise a work email. Null when nothing is missing or there is nothing to go on. */
export function lookupPlan(r: GuestRow): LookupPlan {
  const { role, company } = detailsOf(r);
  if (role && company) return null;
  const link = normaliseLinkedIn(profileOf(r)?.linkedin_url) || normaliseLinkedIn(r.linkedin_url);
  if (link) return { linkedin: link };
  return isWorkEmail(r.email) ? { email: r.email.trim().toLowerCase() } : null;
}
