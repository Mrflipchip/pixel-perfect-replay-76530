import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inviteCode, mapLumaRows, parseCsv, parseLumaPage, validateLumaUrl } from "./luma-import";

const csv = readFileSync(join(__dirname, "__fixtures__/luma-sample-nyc.csv"), "utf8");

describe("Luma CSV mapping", () => {
  const r = mapLumaRows(parseCsv(csv));
  const by = (n: string) => r.guests.find((g) => g.name === n)!;
  it("maps 10 approved unique guests", () => expect(r.guests).toHaveLength(10));
  it("skips the waitlist guest", () => expect(r.skipped.notApproved).toBe(1));
  it("skips the case insensitive duplicate", () => expect(r.skipped.duplicate).toBe(1));
  it("takes Ryan Cho's name from the name column", () => expect(by("Ryan Cho").email).toBe("ryan.cho@example.com"));
  it("lowercases Marcus Lee's email", () => expect(by("Marcus Lee").email).toBe("marcus.lee@example.com"));
  it("normalises Hannah Weiss's LinkedIn", () => expect(by("Hannah Weiss").linkedin_url).toBe("https://www.linkedin.com/in/ripple-luma-hannah-weiss"));
  it("keeps other registration questions in luma_answers", () => {
    const a = by("Daniel Okoro").luma_answers;
    expect(a["What do you do?"]).toBe("Founder at Stackline Health");
    expect(a["What are you hoping to get out of tonight?"]).toBe("Meet seed investors");
    expect(a["qr_code_url"]).toBeUndefined();
    expect(Object.keys(a).some((k) => k.toLowerCase().includes("linkedin"))).toBe(false);
  });
  it("includes the waitlist when asked", () => expect(mapLumaRows(parseCsv(csv), { includeWaitlist: true }).guests).toHaveLength(11));
  it("uses first and last name when name is empty, and skips rows without email", () => {
    const r2 = mapLumaRows([{ name: "", first_name: "A", last_name: "B", email: "a@b.co", approval_status: "approved" }, { name: "X", email: "", approval_status: "approved" }]);
    expect(r2.guests[0]!.name).toBe("A B");
    expect(r2.skipped.noEmail).toBe(1);
  });
});

describe("Luma page parsing", () => {
  it("reads JSON LD", () => {
    const html = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Event","name":"Founders Night","startDate":"2026-12-03T18:30:00-05:00","maximumAttendeeCapacity":120,"location":{"@type":"Place","name":"Soho Loft","address":{"@type":"PostalAddress","streetAddress":"1 Spring St","addressLocality":"New York","addressRegion":"NY"}}}</script>`;
    const e = parseLumaPage(html);
    expect(e).toMatchObject({ name: "Founders Night", startAt: "2026-12-03T18:30:00-05:00", venue: "Soho Loft", city: "New York", capacity: 120, address: "1 Spring St, New York, NY" });
    expect(e.missing).toEqual([]);
  });
  it("reads __NEXT_DATA__", () => {
    const data = { props: { pageProps: { initialData: { data: { event: { api_id: "evt-abc", name: "Ops Meetup", start_at: "2026-12-05T23:00:00.000Z", timezone: "America/New_York", geo_address_info: { address: "The Hall", full_address: "2 Main St, Brooklyn, NY", city: "Brooklyn" } } } } } } };
    const e = parseLumaPage(`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`);
    expect(e).toMatchObject({ name: "Ops Meetup", timezone: "America/New_York", venue: "The Hall", city: "Brooklyn", lumaEventId: "evt-abc" });
    expect(e.missing).toEqual(["capacity"]);
  });
  it("falls back to og:title", () => expect(parseLumaPage(`<meta property="og:title" content="Late &amp; Live">`).name).toBe("Late & Live"));
});

describe("Luma host validation", () => {
  it("accepts Luma links", () => {
    expect(validateLumaUrl("lu.ma/abc123")).toBe("https://lu.ma/abc123");
    expect(validateLumaUrl("https://www.luma.com/founders-night")).toBe("https://www.luma.com/founders-night");
  });
  it("rejects other hosts", () => {
    for (const u of ["lu.ma.evil.com/x", "http://localhost/x", "https://evil.com/lu.ma", "https://lu.ma:8080/x", "https://user@lu.ma/x", "lu.ma/"]) expect(validateLumaUrl(u)).toBeNull();
  });
});

it("invite codes are 8 unambiguous characters", () => {
  for (let i = 0; i < 50; i++) expect(inviteCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/);
});
