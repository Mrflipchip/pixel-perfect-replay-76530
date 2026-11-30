import { describe, expect, it } from "vitest";
import { bookedWarning, budgetFit, buildEnquiry, enquiryMailto, eventDateInput, FICTIONAL_SAMPLE_VENUES, filterAndRank, googleKind, googleQuery, marketplaceLinks, nextStatuses, pinPosition, priceBand, safeVenueUrl, venueBriefSchema, venueCapacity, venuePatchSchema, type Venue, type VenueBrief } from "./venues";

const brief: VenueBrief = { area: "Chelsea", headcount: 40, date: "2026-12-10", budgetUsd: 3000, vibes: ["gallery"] };
const base: Venue = { id: "v", created_at: "2026-11-28T00:00:00Z", name: "Example Room", address: null, area: "Chelsea", lat: 40.7484, lng: -74.0031, kind: "gallery", capacity_seated: 30, capacity_standing: 50, min_spend_usd: 2000, price_band: 2, photo_url: null, website: null, maps_url: null, google_place_id: null, source: "sample", is_sample: true, photo_attributions: [], fetched_at: null, search_query: null };
describe("venue rules", () => {
  it("labels fictional samples and gives each a map pin", () => {
    expect(FICTIONAL_SAMPLE_VENUES.every(v => v.is_sample && v.source === "sample" && pinPosition(v.lat, v.lng))).toBe(true);
    expect(filterAndRank(FICTIONAL_SAMPLE_VENUES, { ...brief, area: "New York", budgetUsd: null, vibes: [] })).toHaveLength(8);
  });
  it("uses the greater seated or standing capacity", () => { expect(venueCapacity(base)).toBe(50); expect(venueCapacity({ capacity_seated: null, capacity_standing: null })).toBeNull(); });
  it("keeps capacity at the requested headcount and drops smaller venues", () => {
    expect(filterAndRank([{ ...base, id: "fits", capacity_standing: 40 }, { ...base, id: "small", capacity_standing: 39 }], brief).map(v => v.id)).toEqual(["fits"]);
  });
  it("keeps unknown capacity and marks it for the enquiry", () => {
    const results = filterAndRank([{ ...base, capacity_seated: null, capacity_standing: null }], brief);
    expect(results[0]?.capacity_note).toBe("Capacity unknown, ask in enquiry");
  });
  it("ranks area before vibe, budget and name", () => {
    const rows = [{ ...base, id: "other", name: "A", area: "SoHo" }, { ...base, id: "area", name: "Z", kind: "bar", min_spend_usd: 9000 }];
    expect(filterAndRank(rows, brief).map(v => v.id)).toEqual(["area", "other"]);
  });
  it("ranks vibe before budget and name", () => {
    expect(filterAndRank([{ ...base, id: "bar", name: "A", kind: "bar" }, { ...base, id: "gallery", name: "Z", min_spend_usd: 9000 }], brief).map(v => v.id)).toEqual(["gallery", "bar"]);
  });
  it("ranks budget fits before alphabetical ties", () => {
    expect(filterAndRank([{ ...base, id: "costly", name: "A", min_spend_usd: 4000 }, { ...base, id: "fits", name: "Z" }], brief).map(v => v.id)).toEqual(["fits", "costly"]);
    expect(filterAndRank([{ ...base, id: "z", name: "Z" }, { ...base, id: "a", name: "A" }], brief).map(v => v.id)).toEqual(["a", "z"]);
  });
  it("uses price bands only when minimum spend is unknown", () => {
    expect(budgetFit({ min_spend_usd: null, price_band: 2 }, brief)).toBe(true);
    expect(budgetFit({ min_spend_usd: 4000, price_band: 1 }, brief)).toBe(false);
    expect(budgetFit({ min_spend_usd: null, price_band: null }, brief)).toBe(false);
  });
  it("puts headcount into Peerspace capacity", () => { const url = new URL(marketplaceLinks({ ...brief, headcount: 75 })[0]?.url ?? ""); expect(url.searchParams.get("capacity")).toBe("75"); expect(url.searchParams.get("location")).toBe("new-york--ny"); });
  it("puts headcount, date and budget into Tagvenue parameters", () => {
    const url = new URL(marketplaceLinks({ ...brief, headcount: 75 })[1]?.url ?? "");
    expect(url.searchParams.get("people")).toBe("75"); expect(url.searchParams.get("date")).toBe("2026-12-10"); expect(url.searchParams.get("max_price")).toBe("3000"); expect(url.searchParams.get("neighbourhood")).toBe("New York City, NY");
  });
  it("leaves missing marketplace date and budget empty", () => { const url = new URL(marketplaceLinks({ ...brief, date: "", budgetUsd: null })[1]?.url ?? ""); expect(url.searchParams.get("date")).toBe(""); expect(url.searchParams.get("max_price")).toBe(""); });
  it("labels EventUp as a city page without invented filters", () => { expect(marketplaceLinks(brief)[2]).toEqual({ label: "EventUp", url: "https://eventup.com/venues/new-york-ny/", caption: "city page" }); });
  it("enquires about availability, both capacities and minimum spend or hire fee", () => {
    const enquiry = buildEnquiry({ name: "Ripple Test Night NYC", event_date: null }, base, brief, "Sam");
    expect(enquiry.body).toContain("40 people"); expect(enquiry.body).toContain("10 December 2026"); expect(enquiry.body).toContain("US$3,000");
    expect(enquiry.body).toContain("Are you available on that date?"); expect(enquiry.body).toContain("seated and standing capacity?"); expect(enquiry.body).toContain("minimum spend or hire fee?"); expect(enquiry.body).toContain("short call");
    expect(enquiry.subject).toContain("Ripple Test Night NYC"); expect(enquiry.body).not.toMatch(/[—–]|\s-\s|\b(AI|smart|assistant|agent)\b/i);
  });
  it("uses honest unknown date and budget copy", () => { const enquiry = buildEnquiry({ name: "Event", event_date: null }, base, { ...brief, date: "", budgetUsd: null }); expect(enquiry.body).toContain("date to be confirmed"); expect(enquiry.body).toContain("budget is still being confirmed"); });
  it("encodes email app drafts without leaking headers or changing spaces and line breaks", () => {
    const link = enquiryMailto("venue@example.com", "Quote & call", "Hello,\n40 people + a quote?");
    const url = new URL(link);
    expect(url.searchParams.get("subject")).toBe("Quote & call");
    expect(url.searchParams.get("body")).toBe("Hello,\n40 people + a quote?");
    expect(link).toContain("Quote%20%26%20call");
    expect(() => enquiryMailto("venue@example.com\nBcc:other@example.com", "Quote", "Hello")).toThrow();
  });
  it("moves shortlisted to enquired or dropped", () => { expect(nextStatuses("shortlisted")).toEqual(["enquired", "dropped"]); });
  it("moves enquired to holding or dropped", () => { expect(nextStatuses("enquired")).toEqual(["holding", "dropped"]); });
  it("moves holding to booked or dropped", () => { expect(nextStatuses("holding")).toEqual(["booked", "dropped"]); });
  it("allows dropping a booked venue and ends after dropped", () => { expect(nextStatuses("booked")).toEqual(["dropped"]); expect(nextStatuses("dropped")).toEqual([]); });
  it("warns only when multiple venues are booked", () => { expect(bookedWarning([{ status: "booked" }, { status: "holding" }])).toBe(false); expect(bookedWarning([{ status: "booked" }, { status: "booked" }])).toBe(true); });
  it("rejects invalid brief values and chip keys", () => { expect(venueBriefSchema.safeParse({ ...brief, headcount: 0 }).success).toBe(false); expect(venueBriefSchema.safeParse({ ...brief, vibes: ["unknown"] }).success).toBe(false); expect(venueBriefSchema.safeParse({ ...brief, date: "2026-02-30" }).success).toBe(false); });
  it("rejects invalid contact, deposit, negative quote and foreign patch fields", () => { for (const patch of [{ contact_email: "bad" }, { deposit_due: "2026-02-30" }, { quoted_min_spend_usd: -1 }, { event_id: "other" }]) expect(venuePatchSchema.safeParse(patch).success).toBe(false); });
  it("uses the event's New York date even across a UTC midnight", () => { expect(eventDateInput({ id: "e", name: "Event", event_date: "2026-12-11T01:30:00Z", city: "New York", capacity: 40 })).toBe("2026-12-10"); });
  it("maps preview pins from coordinates and excludes missing coordinates", () => { expect(pinPosition(null, -74)).toBeNull(); expect(pinPosition(40.7484, -74.0031)?.x).toBeCloseTo(151.9048); expect(pinPosition(40.7484, -74.0031)?.y).toBeCloseTo(190.9565); });
  it("permits website links but rejects executable schemes", () => { expect(safeVenueUrl("javascript:alert(1)")).toBeNull(); expect(safeVenueUrl("https://example.com")).toBe("https://example.com/"); });
  it("constructs bounded Google text query and maps known price and place types", () => { expect(googleQuery(brief)).toBe("Gallery event space in Chelsea, New York, NY"); expect(priceBand("PRICE_LEVEL_MODERATE")).toBe(2); expect(priceBand(undefined)).toBeNull(); expect(googleKind("art_gallery", "Mosaic")).toBe("gallery"); });
});