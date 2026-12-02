import { normaliseLinkedIn } from "./guest-profile";

/** What Ripple keeps from a Treg lookup. */
export type Found = { role: string | null; company: string | null; location: string | null };

export const TREG_BASE = "https://treg.to/call";
/** Cheapest hit first; the routed LinkedIn profile is the backup when the first finds nobody. */
export const TREG_ENDPOINTS = { linkedin: "getleadsio.people.enrich.from_linkedin", profile: "treg.linkedin.user.profile", email: "blitzapi.people.email.reverse" } as const;

const str = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Splits a headline like "Head of Product at Northwind | Ex Stripe" into role and company. */
function splitHeadline(headline: string | null): { role: string; company: string } | null {
  const m = headline?.match(/^(.{2,120}?)\s+(?:at|@)\s+([^|,·]{2,120})/i);
  return m ? { role: m[1]!.trim(), company: m[2]!.trim() } : null;
}

/** Reads a GetLeads style answer: { results: [{ success, data: { current_title, current_company_name, ... } }] }. */
export function fromLeads(raw: unknown): Found | null {
  const r = (raw as any)?.output?.results?.[0] ?? (raw as any)?.results?.[0];
  if (!r || r.success === false || !r.data) return null;
  const d = r.data;
  const location = [str(d.location_city), str(d.location_country)].filter(Boolean).join(", ") || null;
  // The headline is what the person chose to lead with, so it beats current_title, which can be a side role like a board seat.
  const lead = splitHeadline(str(d.headline, 300));
  const found = lead ? { ...lead, location } : { role: str(d.current_title), company: str(d.current_company_name), location };
  return found.role || found.company ? found : null;
}

/** Reads a routed LinkedIn profile answer: { output: { full_name, headline, location } }. A headline like "Head of Product at Northwind" splits in two. */
export function fromProfile(raw: unknown): Found | null {
  const o = (raw as any)?.output ?? raw;
  if (!o || !str(o.full_name)) return null;
  const headline = str(o.headline, 300);
  const lead = splitHeadline(headline);
  let role: string | null = lead?.role ?? headline;
  const company: string | null = lead?.company ?? null;
  if (role && role.length > 120) role = null;
  const found = { role, company, location: str(o.location) };
  return found.role || found.company ? found : null;
}

/** Reads a work email lookup: { found, person: { headline, linkedin_url, location, experiences: [{ job_title, company_name, job_is_current }] } }. */
export function fromEmailReverse(raw: unknown): (Found & { linkedin: string | null }) | null {
  const o = (raw as any)?.output ?? raw;
  const p = o?.person;
  if (!o || o.found === false || !p || typeof p !== "object") return null;
  const jobs: any[] = Array.isArray(p.experiences) ? p.experiences : [];
  const now = jobs.find((j) => j && j.job_is_current) ?? jobs[0];
  const lead = splitHeadline(str(p.headline, 300));
  const role = str(now?.job_title) ?? lead?.role ?? null;
  const company = str(now?.company_name) ?? lead?.company ?? null;
  const loc = p.location && typeof p.location === "object" ? [str(p.location.city), str(p.location.country_code)].filter(Boolean).join(", ") || null : str(p.location);
  const linkedin = lookupUrl(str(p.linkedin_url, 300));
  return role || company ? { role, company, location: loc, linkedin: linkedin || null } : null;
}

/**
 * The profile columns to write from a Treg lookup. Fills only what is empty or came from Treg before,
 * so it never overwrites what a guest typed. Returns null when there is nothing new.
 */
export function enrichUpdate(existing: { role?: string | null; company?: string | null; field_sources?: unknown }, found: Found) {
  const sources: Record<string, string> = existing.field_sources && typeof existing.field_sources === "object" && !Array.isArray(existing.field_sources) ? { ...(existing.field_sources as Record<string, string>) } : {};
  const upd: Record<string, unknown> = {};
  const fill = (col: "role" | "company", v: string | null) => {
    if (!v) return;
    const mine = sources[col] === "guest" && !!existing[col];
    if (mine || existing[col] === v) return;
    if (existing[col] && sources[col] !== "treg") return;
    upd[col] = v;
    sources[col] = "treg";
  };
  fill("role", found.role);
  fill("company", found.company);
  if (!Object.keys(upd).length) return null;
  upd["field_sources"] = sources;
  return upd;
}

/** Only real LinkedIn member links are sent to Treg. */
export const lookupUrl = (raw: string | null | undefined) => {
  const n = normaliseLinkedIn(raw);
  return n ? n : null;
};
