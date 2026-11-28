import Papa from "papaparse";
import { MAX_BYTES, MAX_ROWS, normaliseLinkedin } from "./luma-import";

export { MAX_BYTES, MAX_ROWS };
export type EventbriteGuest = {
  name: string; email: string; phone: string | null; approval_status: string | null;
  registered_at: string | null; linkedin_url: string | null; eventbrite_attendee_id: string | null;
  eventbrite_answers: Record<string, string>;
};
export type EventbriteSkip = "missing details" | "not attending";
export type EventbriteMapped = { guest: EventbriteGuest; skip: null } | { guest: null; skip: EventbriteSkip };
export type EventbriteResult = { guests: EventbriteGuest[]; skipped: { missingDetails: number; notAttending: number; duplicate: number } };
export function normaliseHeader(header: string): string { return header.trim().toLowerCase().replace(/#/g, " number ").replace(/[^a-z0-9]/g, ""); }
const ALIASES = {
  email: ["Email", "Email Address", "Attendee Email"], first: ["First Name"], last: ["Last Name"], name: ["Name", "Attendee Name"],
  phone: ["Cell Phone", "Mobile Phone", "Phone", "Work Phone"], status: ["Attendee Status", "Status"],
  order: ["Order #", "Order Number", "Order ID"], attendee: ["Attendee #", "Attendee ID", "Ticket #"],
  date: ["Order Date", "Date"], ticket: ["Ticket Type", "Ticket Class"],
};
type HeaderField = keyof typeof ALIASES;
const HEADER_FIELDS = new Map<string, HeaderField>(Object.entries(ALIASES).flatMap(([field, headers]) => headers.map(h => [normaliseHeader(h), field as HeaderField] as const)));
const SYSTEM = new Set(["Quantity", "Group", "Order Type", "Barcode", "Ticket Barcode", "Check In Date", "Check In Time", "Checked In", "Event Name", "Event ID", "Event Date", "Event Start", "Event End", "Ticket ID", "Ticket Number", "Attendee Number", "Attendee ID", "Order Status", "Delivery Method", "Promo Code", "Discount Code", "Purchaser Email", "Purchaser Name", "Buyer Email", "Buyer Name", "Home Address", "Work Address", "Billing Address", "Shipping Address", "Address", "Address 1", "Address 2", "City", "State", "Province", "Zip", "Zip Code", "Postal Code", "Country"].map(normaliseHeader));
// Financial columns are always excluded, even when an export uses a new label.
export function isMoneyHeader(header: string): boolean { return /currency|amount|price|paid|fees?|tax|payment|refund|revenue|cost|discountamount|subtotal|total|crypto|wallet/.test(normaliseHeader(header)); }
function isSystemHeader(header: string): boolean {
  const h = normaliseHeader(header);
  return SYSTEM.has(h) || /address|postalcode|zipcode/.test(h) || /^(billing|shipping|home|work)(city|state|country|province|zip|postal)/.test(h);
}
const clean = (value: unknown): string => typeof value === "string" ? value.trim() : "";
const usable = (value: string): boolean => Boolean(value) && !/^info\s+requested$/i.test(value);
const dateValue = (value: string): string | null => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const SKIP_STATUSES = new Set(["notattending", "refunded", "cancelled", "canceled", "deleted", "transferred"]);
export function mapEventbriteRow(row: Record<string, string>): EventbriteMapped {
  const fields: Partial<Record<HeaderField, string>> = {};
  const answers: Record<string, string> = {};
  let linkedin: string | null = null;
  for (const [header, raw] of Object.entries(row)) {
    const value = clean(raw);
    if (!value || !header.trim()) continue;
    const normalised = normaliseHeader(header);
    const field = HEADER_FIELDS.get(normalised);
    if (field) {
      fields[field] ??= value;
      if (field === "ticket") answers[header] = value;
    } else if (normalised.includes("linkedin")) { linkedin ??= normaliseLinkedin(value); answers[header] = value; }
    else if (!isMoneyHeader(header) && !isSystemHeader(header)) answers[header] = value;
  }
  const email = clean(fields.email).toLowerCase();
  const first = clean(fields.first); const last = clean(fields.last);
  const name = [first, last].filter(usable).join(" ") || clean(fields.name);
  if (!usable(email) || !usable(name) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { guest: null, skip: "missing details" };
  const status = clean(fields.status);
  if (SKIP_STATUSES.has(normaliseHeader(status))) return { guest: null, skip: "not attending" };
  return { skip: null, guest: { name, email, phone: usable(clean(fields.phone)) ? clean(fields.phone) : null, approval_status: status.toLowerCase() || null, registered_at: dateValue(clean(fields.date)), linkedin_url: linkedin, eventbrite_attendee_id: clean(fields.attendee) || null, eventbrite_answers: answers } };
}
export function mapEventbriteRows(rows: Record<string, string>[]): EventbriteResult {
  const result: EventbriteResult = { guests: [], skipped: { missingDetails: 0, notAttending: 0, duplicate: 0 } };
  const seen = new Set<string>();
  for (const row of rows) {
    const mapped = mapEventbriteRow(row);
    if (mapped.skip) { if (mapped.skip === "missing details") result.skipped.missingDetails++; else result.skipped.notAttending++; continue; }
    if (seen.has(mapped.guest.email)) { result.skipped.duplicate++; continue; }
    seen.add(mapped.guest.email); result.guests.push(mapped.guest);
  }
  return result;
}
export function parseEventbriteCsv(text: string): Record<string, string>[] {
  if (new TextEncoder().encode(text).byteLength > MAX_BYTES) throw new Error("That file is over 2 MB.");
  const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: "greedy" });
  if (result.errors.length) throw new Error("Could not read the CSV. Check that it is an Attendees export.");
  if (result.data.length > MAX_ROWS) throw new Error(`That file has more than ${MAX_ROWS.toLocaleString("en-GB")} rows.`);
  return result.data;
}
export type EventbriteApiAttendee = {
  profile?: { first_name?: string; last_name?: string; name?: string; email?: string; cell_phone?: string; company?: string; job_title?: string };
  answers?: { question?: string; answer?: string }[]; status?: string; cancelled?: boolean; refunded?: boolean;
  ticket_class_name?: string; created?: string; id?: string;
};
export function mapEventbriteApiAttendee(attendee: EventbriteApiAttendee): EventbriteMapped {
  const p = attendee.profile ?? {};
  const custom = Object.fromEntries((attendee.answers ?? []).filter(a => clean(a.question)).map(a => [clean(a.question), clean(a.answer)]));
  // Core attendee identity overrides custom questions that happen to use system names.
  return mapEventbriteRow({ ...custom, "First Name": clean(p.first_name), "Last Name": clean(p.last_name), "Attendee Name": clean(p.name), Email: clean(p.email), "Cell Phone": clean(p.cell_phone), Company: clean(p.company), "Job Title": clean(p.job_title), "Attendee Status": attendee.cancelled ? "Cancelled" : attendee.refunded ? "Refunded" : clean(attendee.status), "Ticket Type": clean(attendee.ticket_class_name), "Order Date": clean(attendee.created), "Attendee #": clean(attendee.id) });
}
const EVENTBRITE_HOSTS = new Set(["eventbrite.com", "eventbrite.co.uk", "eventbrite.ca", "eventbrite.com.au", "eventbrite.co.nz", "eventbrite.ie", "eventbrite.de", "eventbrite.fr", "eventbrite.es", "eventbrite.it", "eventbrite.nl", "eventbrite.be", "eventbrite.at", "eventbrite.ch", "eventbrite.se", "eventbrite.dk", "eventbrite.fi", "eventbrite.pt", "eventbrite.com.br", "eventbrite.com.mx", "eventbrite.com.ar", "eventbrite.sg", "eventbrite.hk"]);
export function validateEventbriteLink(input: string): { url: string; eventId: string } | null {
  try {
    const raw = input.trim();
    const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!EVENTBRITE_HOSTS.has(host) || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    const match = url.pathname.match(/^\/e\/(?:[A-Za-z0-9_-]+-)?(\d+)\/?$/);
    const eventId = match?.[1];
    return eventId ? { url: `https://${url.hostname.toLowerCase()}${url.pathname.replace(/\/$/, "")}`, eventId } : null;
  } catch { return null; }
}