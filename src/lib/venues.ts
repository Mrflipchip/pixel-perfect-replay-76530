import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const VENUE_KINDS = ["bar", "gallery", "rooftop", "coworking", "restaurant", "loft", "event_space", "other"] as const;
export const VIBES = ["bar", "gallery", "rooftop", "coworking", "restaurant", "loft"] as const;
export const VIBE_LABELS: Record<typeof VIBES[number], string> = { bar: "Bar", gallery: "Gallery", rooftop: "Rooftop", coworking: "Coworking", restaurant: "Restaurant room", loft: "Loft" };
export const STATUSES = ["shortlisted", "enquired", "holding", "booked", "dropped"] as const;
export type VenueStatus = typeof STATUSES[number];
export const STATUS_LABELS: Record<VenueStatus, string> = { shortlisted: "Shortlisted", enquired: "Enquired", holding: "Holding", booked: "Booked", dropped: "Dropped" };
export type Venue = Database["public"]["Tables"]["venues"]["Row"];
export type EventVenue = Database["public"]["Tables"]["event_venue"]["Row"] & { venue: Venue };
export type VenueEvent = { id: string; name: string; event_date: string | null; city: string | null; capacity: number | null };
const sampleStamp = "2026-01-01T00:00:00.000Z";
function fictionalSample(row: Pick<Venue, "id" | "name" | "area" | "lat" | "lng" | "kind" | "capacity_seated" | "capacity_standing" | "min_spend_usd" | "price_band">): Venue {
  return { ...row, created_at: sampleStamp, address: null, photo_url: null, website: null, maps_url: null, google_place_id: null, source: "sample", is_sample: true, photo_attributions: [], search_query: null, fetched_at: null };
}
/** Labelled stand-ins from the venue migration, used when venue storage is not connected. */
export const FICTIONAL_SAMPLE_VENUES: Venue[] = [
  fictionalSample({ id: "60000000-0000-4000-8000-000000000001", name: "Mosaic Room Gallery", area: "Chelsea", lat: 40.7484, lng: -74.0031, kind: "gallery", capacity_seated: 60, capacity_standing: 100, min_spend_usd: 3000, price_band: 3 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000002", name: "Lantern Works Loft", area: "Flatiron", lat: 40.7411, lng: -73.9897, kind: "coworking", capacity_seated: 80, capacity_standing: 140, min_spend_usd: null, price_band: 2 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000003", name: "Juniper Back Room", area: "Lower East Side", lat: 40.7192, lng: -73.9875, kind: "bar", capacity_seated: 30, capacity_standing: 55, min_spend_usd: 1500, price_band: 2 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000004", name: "Skyline Orchard Roof", area: "Williamsburg", lat: 40.7168, lng: -73.9603, kind: "rooftop", capacity_seated: 100, capacity_standing: 200, min_spend_usd: 7500, price_band: 4 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000005", name: "Clover Table Room", area: "West Village", lat: 40.7337, lng: -74.0048, kind: "restaurant", capacity_seated: 40, capacity_standing: 65, min_spend_usd: 2500, price_band: 3 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000006", name: "Paperlight Event Loft", area: "SoHo", lat: 40.7249, lng: -74.0018, kind: "loft", capacity_seated: 90, capacity_standing: 160, min_spend_usd: null, price_band: 3 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000007", name: "Bridgehouse Studio", area: "DUMBO", lat: 40.7033, lng: -73.9894, kind: "coworking", capacity_seated: null, capacity_standing: null, min_spend_usd: null, price_band: 1 }),
  fictionalSample({ id: "60000000-0000-4000-8000-000000000008", name: "Copper Finch Lounge", area: "Midtown East", lat: 40.7541, lng: -73.9707, kind: "bar", capacity_seated: 70, capacity_standing: 110, min_spend_usd: 4000, price_band: 3 }),
];
export const FICTIONAL_VENUE_EVENT: VenueEvent = { id: "00000000-0000-4000-8000-0000000000e1", name: "Sample evening", event_date: null, city: "New York", capacity: 40 };
export function missingVenueStorage(error: unknown): boolean {
  return error instanceof Error && error.message.startsWith("Missing Supabase environment variable");
}
export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => { const date = new Date(`${s}T12:00:00Z`); return Number.isFinite(+date) && date.toISOString().slice(0, 10) === s; }, "Choose a valid date.");
export const venueBriefSchema = z.object({ area: z.string().trim().max(100).default("New York"), headcount: z.number().int().min(1).max(10000).default(40), date: z.union([dateOnlySchema, z.literal("")]).default(""), budgetUsd: z.number().int().min(0).max(10000000).nullable().default(null), vibes: z.array(z.enum(VIBES)).max(6).default([]) });
export type VenueBrief = z.infer<typeof venueBriefSchema>;
export const venuePatchSchema = z.object({
  status: z.enum(STATUSES).optional(), contact_name: z.string().trim().max(160).nullable().optional(),
  contact_email: z.union([z.string().trim().email().max(254), z.literal("")]).nullable().optional(),
  deposit_due: dateOnlySchema.nullable().optional(), confirmed_capacity: z.number().int().min(0).max(10000).nullable().optional(),
  quoted_min_spend_usd: z.number().int().min(0).max(10000000).nullable().optional(), notes: z.string().max(5000).nullable().optional(),
}).strict();
export type VenuePatch = z.infer<typeof venuePatchSchema>;
export const venueCapabilitySchema = z.string().trim().regex(/^[a-f0-9]{32}$/);
export function venueCapacity(venue: Pick<Venue, "capacity_seated" | "capacity_standing">): number | null {
  const values = [venue.capacity_seated, venue.capacity_standing].filter((v): v is number => v !== null);
  return values.length ? Math.max(...values) : null;
}
export function budgetFit(venue: Pick<Venue, "min_spend_usd" | "price_band">, brief: VenueBrief): boolean {
  if (brief.budgetUsd === null) return false;
  if (venue.min_spend_usd !== null) return venue.min_spend_usd <= brief.budgetUsd;
  // Indicative per-person price bands are ranking hints, not quotes.
  const perPerson: Record<number, number> = { 1: 25, 2: 50, 3: 100, 4: 200 };
  const estimate = venue.price_band === null ? undefined : perPerson[venue.price_band];
  return estimate !== undefined && estimate * brief.headcount <= brief.budgetUsd;
}
export function filterAndRank(venues: Venue[], brief: VenueBrief): (Venue & { capacity_note: string | null; budget_fits: boolean })[] {
  const area = brief.area.trim().toLowerCase();
  const areaScore = (v: Venue) => area && v.area?.toLowerCase().includes(area) ? 1 : 0;
  const vibeScore = (v: Venue) => brief.vibes.some(vibe => vibe === v.kind || (vibe === "loft" && v.kind === "coworking")) ? 1 : 0;
  return venues.filter(v => { const capacity = venueCapacity(v); return capacity === null || capacity >= brief.headcount; })
    .map(v => ({ ...v, capacity_note: venueCapacity(v) === null ? "Capacity unknown, ask in enquiry" : null, budget_fits: budgetFit(v, brief) }))
    .sort((a, b) => areaScore(b) - areaScore(a) || vibeScore(b) - vibeScore(a) || Number(b.budget_fits) - Number(a.budget_fits) || a.name.localeCompare(b.name, "en"));
}
export function marketplaceLinks(brief: VenueBrief): { label: string; url: string; caption: string }[] {
  const peerspace = new URL("https://www.peerspace.com/s/");
  peerspace.search = new URLSearchParams({ a: "event", location: "new-york--ny", capacity: String(brief.headcount) }).toString();
  const tagvenue = new URL("https://www.tagvenue.com/us/search/event-venue");
  tagvenue.search = new URLSearchParams({ longitude_from: "-74.39286059570313", longitude_to: "-73.56613940429688", latitude_from: "40.35113626649509", latitude_to: "41.056974511174", getAllRoomsPositions: "true", hideRoomsData: "false", items_per_page: "36", map_zoom: "10", people: String(brief.headcount), date: brief.date, time_from: "", time_to: "", room_layout: "0", min_price: "", max_price: brief.budgetUsd === null ? "" : String(brief.budgetUsd), price_range: "", price_method: "", neighbourhood: "New York City, NY", page: "1", room_tag: "event-venue", supervenues_only: "false", flexible_cancellation_only: "false", no_age_restriction: "false", iso_country_code: "US", view: "map", trigger: "Event" }).toString();
  return [{ label: "Peerspace", url: peerspace.toString(), caption: "New York search" }, { label: "Tagvenue", url: tagvenue.toString(), caption: "New York search" }, { label: "EventUp", url: "https://eventup.com/venues/new-york-ny/", caption: "city page" }];
}
export function buildEnquiry(event: Pick<VenueEvent, "name" | "event_date">, venue: Pick<Venue, "name">, brief: VenueBrief, organiserName = ""): { subject: string; body: string } {
  const date = brief.date ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${brief.date}T12:00:00Z`)) : "a date to be confirmed";
  const budget = brief.budgetUsd === null ? "My budget is still being confirmed." : `My rough budget is US$${brief.budgetUsd.toLocaleString("en-GB")}.`;
  return { subject: `Venue enquiry for ${event.name}`, body: `Hello,\n\nI'm organising ${event.name} on ${date} for around ${brief.headcount} people and would love to hear about ${venue.name}. ${budget}\n\nAre you available on that date?\nWhat is your seated and standing capacity?\nWhat is the minimum spend or hire fee?\n\nCould we arrange a short call, or could you send me a quote?\n\nThank you${organiserName ? `,\n${organiserName}` : "."}` };
}
export function nextStatuses(status: VenueStatus): VenueStatus[] {
  const next: Partial<Record<VenueStatus, VenueStatus>> = { shortlisted: "enquired", enquired: "holding", holding: "booked" };
  const value = next[status];
  return status === "dropped" ? [] : value ? [value, "dropped"] : ["dropped"];
}
export function enquiryMailto(to: string, subject: string, body: string): string {
  if (to && !z.string().email().safeParse(to).success) throw new Error("Check the contact email address.");
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
export function bookedWarning(rows: Pick<EventVenue, "status">[]): boolean { return rows.filter(r => r.status === "booked").length > 1; }
export function eventDateInput(event: VenueEvent): string {
  if (!event.event_date) return "";
  const zone = /new york|nyc/i.test(event.city ?? "") ? "America/New_York" : "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(event.event_date));
  const part = (name: string) => parts.find(p => p.type === name)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function safeVenueUrl(value: string | null): string | null {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null; } catch { return null; }
}
export function pinPosition(lat: number | null, lng: number | null): { x: number; y: number } | null {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { x: Math.max(14, Math.min(486, ((lng + 74.035) / 0.105) * 500)), y: Math.max(18, Math.min(582, ((40.785 - lat) / 0.115) * 600)) };
}
export function googleQuery(brief: VenueBrief): string {
  return `${brief.vibes.map(v => VIBE_LABELS[v]).join(" or ") || "venue"} event space in ${brief.area || "New York"}, New York, NY`;
}
export function googleKind(primaryType: string | undefined, name: string): typeof VENUE_KINDS[number] {
  if (/rooftop/i.test(name)) return "rooftop";
  if (/loft/i.test(name)) return "loft";
  if (/cowork|co.work/i.test(name)) return "coworking";
  if (primaryType === "art_gallery") return "gallery";
  if (primaryType === "bar" || primaryType === "night_club") return "bar";
  if (primaryType === "restaurant") return "restaurant";
  return "event_space";
}
export function priceBand(level: string | undefined): number | null {
  return ({ PRICE_LEVEL_FREE: 1, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 } as Record<string, number>)[level ?? ""] ?? null;
}