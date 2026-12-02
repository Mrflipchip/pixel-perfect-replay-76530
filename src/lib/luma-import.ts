// Pure rules for importing a Luma event and its guest CSV. No I/O here so it stays testable.
import Papa from "papaparse";

export const MAX_ROWS = 2000;
export const MAX_BYTES = 2 * 1024 * 1024;
const HOSTS = new Set(["lu.ma", "www.lu.ma", "luma.com", "www.luma.com"]);

/** Event pages turn away fetches that do not look like a browser, so page reads send ordinary browser headers. */
export const PAGE_HEADERS = {
  "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-GB,en;q=0.9",
} as const;

/** Returns a normalised https URL for a Luma event page, or null if the host is not Luma. */
export function validateLumaUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password || u.port) return null;
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;
  const slug = u.pathname.replace(/^\/+|\/+$/g, "");
  if (!slug || !/^[A-Za-z0-9_-]+$/.test(slug)) return null;
  return `https://${u.hostname.toLowerCase()}/${slug}`;
}

export type LumaEvent = {
  name: string | null;
  startAt: string | null;
  timezone: string | null;
  venue: string | null;
  address: string | null;
  city: string | null;
  capacity: number | null;
  lumaEventId: string | null;
  missing: string[];
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};
const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

function findEventLd(node: unknown): any {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) { const f = findEventLd(n); if (f) return f; }
    return null;
  }
  const o = node as Record<string, any>;
  const t = o["@type"];
  if (t === "Event" || (Array.isArray(t) && t.includes("Event")) || (typeof t === "string" && t.endsWith("Event"))) return o;
  return findEventLd(o["@graph"]);
}

/** Reads event details from a Luma page: JSON LD first, then __NEXT_DATA__, then og:title. */
export function parseLumaPage(html: string): LumaEvent {
  const out: LumaEvent = { name: null, startAt: null, timezone: null, venue: null, address: null, city: null, capacity: null, lumaEventId: null, missing: [] };
  const fill = <K extends keyof LumaEvent>(k: K, v: LumaEvent[K] | null) => { if (out[k] == null && v != null) out[k] = v; };

  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const ev = findEventLd(JSON.parse(m[1]!));
      if (!ev) continue;
      fill("name", str(ev.name));
      fill("startAt", str(ev.startDate));
      const loc = Array.isArray(ev.location) ? ev.location[0] : ev.location;
      if (loc && typeof loc === "object") {
        fill("venue", str(loc.name));
        const a = loc.address;
        if (typeof a === "string") fill("address", str(a));
        else if (a && typeof a === "object") {
          fill("address", [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode, a.addressCountry?.name ?? a.addressCountry].map(str).filter(Boolean).join(", ") || null);
          fill("city", str(a.addressLocality));
        }
      }
      fill("capacity", num(ev.maximumAttendeeCapacity));
      break;
    } catch { /* ignore bad JSON */ }
  }

  const nd = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nd) {
    try {
      const init = JSON.parse(nd[1]!)?.props?.pageProps?.initialData;
      const ev = init?.data?.event ?? init?.event;
      if (ev) {
        fill("name", str(ev.name));
        fill("startAt", str(ev.start_at));
        fill("timezone", str(ev.timezone));
        fill("lumaEventId", str(ev.api_id));
        const g = ev.geo_address_info;
        if (g) {
          fill("venue", str(g.address));
          fill("address", str(g.full_address) ?? str(g.short_address));
          fill("city", str(g.city) ?? str(g.city_state));
        }
        fill("capacity", num(ev.capacity ?? init?.data?.capacity));
      }
    } catch { /* ignore */ }
  }

  if (!out.name) {
    const og = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["']/i);
    if (og) fill("name", str(decode(og[1]!)));
  }
  const labels: [keyof LumaEvent, string][] = [["name", "name"], ["startAt", "date and time"], ["venue", "venue"], ["city", "city"], ["capacity", "capacity"]];
  out.missing = labels.filter(([k]) => out[k] == null).map(([, l]) => l);
  return out;
}

export type MappedGuest = {
  name: string;
  email: string;
  phone: string | null;
  approval_status: string | null;
  registered_at: string | null;
  linkedin_url: string | null;
  luma_answers: Record<string, string>;
};
export type MapResult = { guests: MappedGuest[]; skipped: { duplicate: number; notApproved: number; noEmail: number } };

const DROP = new Set(["qr_code_url", "amount", "currency", "eth_address", "solana_address"]);
const MAPPED = new Set(["name", "first_name", "last_name", "email", "phone_number", "approval_status", "created_at"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Only these approval statuses may ever be imported; anything else (declined, invited, empty, unknown) is skipped.
const IMPORT_STATUSES = new Set(["approved"]);
const IMPORT_STATUSES_WITH_WAITLIST = new Set(["approved", "waitlist", "pending_approval", "pending"]);
// Other spellings of a confirmed guest, from hand made lists and other ticket exports.
const GOING = new Set(["going", "registered", "attending", "confirmed", "accepted", "yes", "checked_in", "checked in", "paid", "complete", "completed"]);
// Column names from other guest lists, mapped to the Luma export's own names.
const ALIASES: Record<string, string> = {
  e_mail: "email", email_address: "email", emailaddress: "email", attendee_email: "email", guest_email: "email", mail: "email",
  full_name: "name", guest_name: "name", attendee_name: "name", your_name: "name", guest: "name",
  firstname: "first_name", first: "first_name", given_name: "first_name",
  lastname: "last_name", last: "last_name", surname: "last_name", family_name: "last_name",
  phone: "phone_number", mobile: "phone_number", phone_no: "phone_number", telephone: "phone_number",
  status: "approval_status", rsvp: "approval_status", rsvp_status: "approval_status", attendee_status: "approval_status",
  registered_at: "created_at", registration_date: "created_at", date_registered: "created_at", order_date: "created_at",
};
/** Lowercases a column name, joins its words with underscores and maps it to the Luma name. */
export function columnKey(raw: string): string {
  const k = raw.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  return ALIASES[k] ?? k;
}

export function normaliseLinkedin(v: string): string {
  const s = v.trim();
  const m = s.match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com(\/.*)?$/i);
  if (m) return `https://www.linkedin.com${m[1] ?? ""}`;
  return s;
}

export function parseCsv(text: string): Record<string, string>[] {
  const r = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: "greedy" });
  return r.data;
}

/** Maps Luma export rows to guests. Duplicates within the file are skipped by email. */
export function mapLumaRows(rows: Record<string, string>[], opts: { includeWaitlist?: boolean } = {}): MapResult {
  const skipped = { duplicate: 0, notApproved: 0, noEmail: 0 };
  const seen = new Set<string>();
  const guests: MappedGuest[] = [];
  for (const row of rows) {
    const f: Record<string, string> = {};
    const answers: Record<string, string> = {};
    let linkedin: string | null = null;
    for (const [rawKey, rawVal] of Object.entries(row)) {
      const val = typeof rawVal === "string" ? rawVal.trim() : "";
      const key = rawKey.trim();
      const k = columnKey(key);
      if (!val || !key) continue;
      if (DROP.has(k)) continue;
      if (MAPPED.has(k)) f[k] = val;
      else if (k.includes("linkedin")) linkedin ??= normaliseLinkedin(val);
      else answers[key] = val;
    }
    const email = (f["email"] ?? "").toLowerCase();
    if (!EMAIL.test(email)) { skipped.noEmail++; continue; }
    // A plain guest list with no status column at all counts everyone on it as going.
    const hasStatus = Object.keys(row).some((c) => columnKey(c) === "approval_status");
    const rawStatus = hasStatus ? (f["approval_status"]?.toLowerCase() ?? null) : "approved";
    const status = rawStatus && GOING.has(rawStatus) ? "approved" : rawStatus;
    const allowed = opts.includeWaitlist ? IMPORT_STATUSES_WITH_WAITLIST : IMPORT_STATUSES;
    if (!status || !allowed.has(status)) { skipped.notApproved++; continue; }
    if (seen.has(email)) { skipped.duplicate++; continue; }
    seen.add(email);
    const reg = f["created_at"] && !Number.isNaN(Date.parse(f["created_at"])) ? new Date(f["created_at"]).toISOString() : null;
    guests.push({
      name: f["name"] || [f["first_name"], f["last_name"]].filter(Boolean).join(" ") || email,
      email,
      phone: f["phone_number"] ?? null,
      approval_status: status,
      registered_at: reg,
      linkedin_url: linkedin,
      luma_answers: answers,
    });
  }
  return { guests, skipped };
}

/** Joins a venue name and its address without repeating the venue or the same part twice in a row. */
export function venueLine(venue: string | null | undefined, address: string | null | undefined): string {
  const v = venue?.trim() ?? "";
  const a = address?.trim() ?? "";
  const base = !v ? a : !a ? v : a.toLowerCase().includes(v.toLowerCase()) ? a : `${v}, ${a}`;
  const parts: string[] = [];
  for (const p of base.split(",").map((s) => s.trim()).filter(Boolean)) {
    if (p.toLowerCase() !== parts[parts.length - 1]?.toLowerCase()) parts.push(p);
  }
  return parts.join(", ");
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I, L
export function inviteCode(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let out = "";
  while (out.length < 8) {
    for (const b of rand(16)) {
      if (b < 248 && out.length < 8) out += ALPHABET[b % ALPHABET.length]; // 248 = 31*8, unbiased
    }
  }
  return out;
}
