import { describe, expect, it } from "vitest";
import { blankEvent, blankOrganiser, connectionsFrom, crewFromRows, crewRoles, guestStats, inHandFrom, listingsFrom, liveEvent, posterPage, pulseFrom, savedNote, type CrewRows, type HomeData, type SavedEvent } from "./home-live";

const saved = (over: Partial<SavedEvent> = {}): SavedEvent => ({ id: "e1", name: "Supper Club", date: "2026-12-20", city: "Leeds", venue: null, capacity: 80, source: "manual", lumaUrl: null, lumaEventId: null, eventbriteId: null, ...over });
const now = new Date("2026-12-02T12:00:00Z");

describe("blankEvent", () => {
  it("has nothing made up in it and counts down to a month out", () => {
    const e = blankEvent(new Date(2026, 11, 2));
    expect(e.date).toBe("2027-01-01");
    expect(e.venue.shortlist).toEqual([]);
    expect(e.sponsors.prospects).toEqual([]);
    expect(e.actions).toEqual([]);
    expect(e.money.costs).toEqual([]);
    expect(e.headcount).toBeNull();
  });
});

describe("liveEvent", () => {
  it("takes the saved event's details over onboarding's", () => {
    const e = liveEvent({ ...blankEvent(now), name: "Typed name" }, saved({ venue: "The Old Mill" }));
    expect(e).toMatchObject({ name: "Supper Club", date: "2026-12-20", city: "Leeds", headcount: 80 });
    expect(e.venue.selected).toBe("The Old Mill");
  });
  it("keeps the base date when the saved one is missing or broken", () => {
    const base = blankEvent(now);
    expect(liveEvent(base, saved({ date: null })).date).toBe(base.date);
    expect(liveEvent(base, saved({ date: "soon" })).date).toBe(base.date);
  });
  it("uses crew roles from the real crew", () => {
    expect(liveEvent(blankEvent(now), null, CREW).volunteers.roles).toEqual([{ role: "Door", needed: 3, filled: 1 }]);
  });
});

describe("guestStats and pulseFrom", () => {
  const rows = [
    { name: "Ada", approval_status: "approved", checked_in: false, profile_id: "p1", created_at: "2026-11-30T10:00:00Z" },
    { name: "Ben", approval_status: null, checked_in: false, profile_id: null, created_at: "2026-11-01T10:00:00Z" },
    { name: "Cy", approval_status: "declined", checked_in: false, profile_id: null, created_at: "2026-12-01T10:00:00Z" },
    { name: "Di", approval_status: "pending_approval", checked_in: false, profile_id: null, created_at: "2026-11-02T10:00:00Z" },
    { name: "Ed", approval_status: "approved", checked_in: true, profile_id: "p2", created_at: "2026-11-03T10:00:00Z" },
  ];
  it("counts going, declined, checked in, profiles and new this week", () => {
    expect(guestStats(rows, now)).toEqual({ total: 5, going: 3, declined: 1, checkedIn: 1, profiles: 2, newThisWeek: 2, recent: ["Cy", "Ada", "Ed", "Di"] });
  });
  it("uses capacity for spots, or the list when there is none", () => {
    const s = guestStats(rows, now);
    expect(pulseFrom(s, 80)).toEqual({ going: 3, capacity: 80, replied: 4, invited: 5, profiles: 2, newThisWeek: 2 });
    expect(pulseFrom(s, null).capacity).toBe(5);
    expect(pulseFrom(guestStats([], now), null)).toEqual({ going: 0, capacity: 0, replied: 0, invited: 0, profiles: 0, newThisWeek: 0 });
  });
});

describe("listingsFrom and posterPage", () => {
  it("shows only links the organiser gave", () => {
    const l = listingsFrom(saved(), null);
    expect(l.map((x) => x.status)).toEqual(["missing", "missing", "missing"]);
    expect(l.some((x) => x.url)).toBe(false);
  });
  it("links the real Luma and Eventbrite pages, with guest counts for the imported one", () => {
    const s = guestStats([{ name: "A", approval_status: "approved", checked_in: false, profile_id: null, created_at: "2026-11-01T00:00:00Z" }], now);
    const l = listingsFrom(saved({ source: "luma", lumaUrl: "https://lu.ma/supper", eventbriteId: "123" }), s, "https://partiful.com/e/abc");
    expect(l).toEqual([
      { platform: "Luma", status: "live", detail: "1 going", url: "https://lu.ma/supper" },
      { platform: "Eventbrite", status: "live", detail: "Link added", url: "https://www.eventbrite.com/e/123" },
      { platform: "Partiful", status: "live", detail: "Link added", url: "https://partiful.com/e/abc" },
    ]);
  });
  it("takes the poster from Luma first, then Eventbrite", () => {
    expect(posterPage(saved({ lumaUrl: "https://lu.ma/x", eventbriteId: "9" }))).toBe("https://lu.ma/x");
    expect(posterPage(saved({ eventbriteId: "9" }))).toBe("https://www.eventbrite.com/e/9");
    expect(posterPage(saved())).toBeNull();
    expect(posterPage(null)).toBeNull();
  });
});

const CREW: CrewRows = {
  roles: [{ id: "r1", name: "Door", brief: "Scan passes", sort: 0 }, { id: "r2", name: "Bar", brief: "", sort: 1 }],
  shifts: [{ id: "s1", role_id: "r1", starts_at: "2026-12-20T18:00:00Z", ends_at: "2026-12-20T20:30:00Z", needed: 3, location: null }],
  volunteers: [
    { id: "v1", name: "Kim", email: "kim@x.org", source: "signup", status: "confirmed", preferred_role_id: null, shift_id: "s1", availability: null, token: "t1", pool_opt_in: false, responded_at: null, checked_in_at: null, created_at: "2026-11-01T00:00:00Z" },
    { id: "v2", name: "", email: "lee@x.org", source: "pool", status: "applied", preferred_role_id: "r1", shift_id: null, availability: "Evenings", token: "t2", pool_opt_in: true, responded_at: null, checked_in_at: null, created_at: "2026-11-02T00:00:00Z" },
    { id: "v3", name: "Mo", email: "mo@x.org", source: "manual", status: "declined", preferred_role_id: null, shift_id: null, availability: null, token: "t3", pool_opt_in: false, responded_at: null, checked_in_at: null, created_at: "2026-11-03T00:00:00Z" },
  ],
};

describe("crew", () => {
  it("counts places from shifts and confirmed people, leaving out empty roles", () => {
    expect(crewRoles(CREW)).toEqual([{ role: "Door", needed: 3, filled: 1 }]);
  });
  it("turns the real crew into rows and leaves out people who said no", () => {
    const c = crewFromRows(CREW, "UTC");
    expect(c).toHaveLength(2);
    expect(c[0]).toMatchObject({ name: "Kim", role: "Door", status: "confirmed", shift: "18:00 to 20:30", doing: "Scan passes", from: "Sign up page" });
    expect(c[1]).toMatchObject({ name: "lee@x.org", role: "Door", status: "invited", shift: "No shift yet", about: "Evenings", from: "Crew pool" });
    expect(c[1]!.checklist.map((x) => x.done)).toEqual([false, false]);
  });
});

describe("inHandFrom", () => {
  const data = (over: Partial<HomeData> = {}): HomeData => ({ event: saved(), stats: guestStats([], now), crew: null, mail: null, venues: [], ...over });
  it("lists nothing when nothing is done", () => {
    expect(inHandFrom(null)).toEqual([]);
    expect(inHandFrom(data())).toEqual([]);
  });
  it("lists only what really happened", () => {
    const s = guestStats([{ name: "A", approval_status: null, checked_in: false, profile_id: null, created_at: "2026-11-01T00:00:00Z" }], now);
    const items = inHandFrom(data({ event: saved({ source: "luma", lumaUrl: "https://lu.ma/x" }), stats: s, crew: CREW, mail: { provider: "gmail", from: "me@club.org" }, venues: [{ name: "The Mill", area: "Leeds", status: "booked", website: null }] }));
    expect(items.map((i) => i.text)).toEqual(["1 guest on your list, brought in from Luma", "Ticket page linked on Luma", "Emails go from me@club.org", "1 crew confirmed", "The Mill booked"]);
  });
});

describe("connections and notes", () => {
  it("shows apps as on only when the event really has them", () => {
    const c = connectionsFrom(saved({ eventbriteId: "1" }), { provider: "outlook", from: "me@club.org" }, { emails: "/emails?key=k", events: "/events" });
    expect(Object.fromEntries(c.map((x) => [x.id, x.state]))).toEqual({ luma: "off", eventbrite: "on", gmail: "off", outlook: "on" });
    expect(c.find((x) => x.id === "gmail")?.href).toBe("/emails?key=k");
  });
  it("says where the event came from", () => {
    expect(savedNote(null, false)).toBe("Sign in to save your event");
    expect(savedNote(null, true)).toMatch(/^Not saved yet/);
    expect(savedNote(saved({ source: "luma" }), true)).toBe("Brought in from Luma");
    expect(savedNote(saved(), true)).toBe("Saved to your account");
  });
  it("names the organiser from their sign in address", () => {
    expect(blankOrganiser("julia.smith42@example.com").name).toBe("Julia Smith");
    expect(blankOrganiser(null).name).toBe("You");
  });
});
