import { describe, expect, it } from "vitest";
import {
  bestClubs, buildVolunteerEmail, canCheckIn, canJoinPool, canMove, clubNote, draftRoles, draftShiftTimes, openRoles, parsePeople, poolMatches, rolePost, rota,
  shiftEmailDate, shiftInputSchema, shiftLink, signupInputSchema, signupLink, skipReason, visibleEmail, volunteerCodeSchema, volunteerTokenSchema,
  type Club, type EmailLog, type PoolMember, type Role, type Shift, type Volunteer, type VolunteerEvent,
} from "./volunteers";

const event: VolunteerEvent = { id: "e", name: "Founders Night", event_date: "2026-12-10T23:00:00Z", venue: "Loft 9", city: "New York", guest_form_closes_at: null, capacity: 60 };
const roles: Role[] = [{ id: "r1", name: "Check in", brief: "Greet guests at the door.", sort: 0 }, { id: "r2", name: "Photos", brief: "", sort: 1 }];
const shifts: Shift[] = [
  { id: "s1", role_id: "r1", starts_at: "2026-12-10T22:30:00Z", ends_at: "2026-12-11T00:00:00Z", needed: 2, location: null },
  { id: "s2", role_id: "r2", starts_at: "2026-12-10T23:00:00Z", ends_at: "2026-12-11T00:30:00Z", needed: 1, location: "Main room" },
];
const person = (over: Partial<Volunteer>): Volunteer => ({ id: "v", name: "Sam Lee", email: "sam@mail.com", source: "own_crowd", status: "invited", preferred_role_id: null, shift_id: null, availability: null, token: "a".repeat(32), pool_opt_in: false, responded_at: null, checked_in_at: null, created_at: "2026-11-29T00:00:00Z", ...over });

describe("crew roles and shifts", () => {
  it("drafts five starter roles that scale with headcount", () => {
    expect(draftRoles(60).map(r => r.name)).toEqual(["Setup", "Check in", "Greeter", "Door", "Photos"]);
    expect(draftRoles(200).find(r => r.name === "Check in")?.needed).toBe(4);
    expect(draftRoles(null).every(r => r.needed >= 1)).toBe(true);
  });
  it("places drafted shifts around the event start, or skips them without a date", () => {
    expect(draftShiftTimes("2026-12-10T23:00:00Z", -30, 90)).toEqual({ starts_at: "2026-12-10T22:30:00.000Z", ends_at: "2026-12-11T00:00:00.000Z" });
    expect(draftShiftTimes(null, 0, 60)).toBeNull();
  });
  it("rejects a shift that ends before it starts", () => {
    expect(shiftInputSchema.safeParse({ role_id: "6f2b2f0e-8b7d-4b8e-9a43-1c2d3e4f5a6b", starts_at: "2026-12-10T23:00:00Z", ends_at: "2026-12-10T22:00:00Z", needed: 1 }).success).toBe(false);
  });
  it("counts only confirmed people towards a shift", () => {
    const crew = [person({ id: "a", status: "confirmed", shift_id: "s1", checked_in_at: "2026-12-10T22:20:00Z" }), person({ id: "b", status: "applied", shift_id: "s1" }), person({ id: "c", status: "confirmed" })];
    const r = rota(roles, shifts, crew);
    expect(r.shifts[0]).toMatchObject({ id: "s1", role: "Check in", filled: 1, open: 1, checkedIn: 1 });
    expect(r).toMatchObject({ needed: 3, filled: 1, short: 2, full: false, unassigned: 1, confirmed: 2, waiting: 1, arrived: 1 });
  });
  it("lists only roles with open places", () => {
    const crew = [person({ id: "a", status: "confirmed", shift_id: "s2" })];
    expect(openRoles(roles, shifts, crew).map(r => r.name)).toEqual(["Check in"]);
  });
});

describe("crew status rules", () => {
  it("lets crew answer only their own invite", () => {
    expect(canMove("invited", "confirmed", "volunteer")).toBe(true);
    expect(canMove("applied", "confirmed", "volunteer")).toBe(false);
    expect(canMove("declined", "confirmed", "volunteer")).toBe(false);
  });
  it("lets organisers confirm or decline but never re-invite", () => {
    expect(canMove("applied", "confirmed", "organiser")).toBe(true);
    expect(canMove("confirmed", "declined", "organiser")).toBe(true);
    expect(canMove("declined", "invited", "organiser")).toBe(false);
  });
  it("opens check in 3 hours before the shift and closes it at the end", () => {
    const v = person({ status: "confirmed" });
    expect(canCheckIn(v, shifts[0]!, "2026-12-10T19:00:00Z")).toBe(false);
    expect(canCheckIn(v, shifts[0]!, "2026-12-10T20:00:00Z")).toBe(true);
    expect(canCheckIn(v, shifts[0]!, "2026-12-11T00:30:00Z")).toBe(false);
    expect(canCheckIn({ ...v, checked_in_at: "2026-12-10T22:00:00Z" }, shifts[0]!, "2026-12-10T22:30:00Z")).toBe(false);
    expect(canCheckIn(person({ status: "applied" }), shifts[0]!, "2026-12-10T22:30:00Z")).toBe(false);
  });
  it("offers the pool only to confirmed crew once the event starts or they checked in", () => {
    expect(canJoinPool(person({ status: "confirmed" }), event.event_date, "2026-12-09T00:00:00Z")).toBe(false);
    expect(canJoinPool(person({ status: "confirmed" }), event.event_date, "2026-12-11T00:00:00Z")).toBe(true);
    expect(canJoinPool(person({ status: "confirmed", checked_in_at: "2026-12-10T22:00:00Z" }), event.event_date, "2026-12-10T22:00:00Z")).toBe(true);
    expect(canJoinPool(person({ status: "invited" }), event.event_date, "2026-12-11T00:00:00Z")).toBe(false);
  });
});

describe("crew privacy and links", () => {
  it("hides a pool member's email until they confirm", () => {
    expect(visibleEmail(person({ source: "pool", status: "invited" }))).toBe("s•••@mail.com");
    expect(visibleEmail(person({ source: "pool", status: "confirmed" }))).toBe("sam@mail.com");
    expect(visibleEmail(person({ source: "own_crowd" }))).toBe("sam@mail.com");
  });
  it("builds crew links and only accepts well formed codes", () => {
    expect(shiftLink("abc", "https://x.test")).toBe("https://x.test/shift?t=abc");
    expect(signupLink("0123456789abcdef", "https://x.test")).toBe("https://x.test/join-crew?code=0123456789abcdef");
    expect(volunteerTokenSchema.safeParse("a".repeat(32)).success).toBe(true);
    expect(volunteerTokenSchema.safeParse("z".repeat(32)).success).toBe(false);
    expect(volunteerCodeSchema.safeParse("0123456789abcdef").success).toBe(true);
  });
  it("turns away bots that fill the hidden field", () => {
    const base = { code: "0123456789abcdef", name: "Ada", email: "ADA@Mail.com" };
    expect(signupInputSchema.parse(base).email).toBe("ada@mail.com");
    expect(signupInputSchema.safeParse({ ...base, website: "spam.example" }).success).toBe(false);
  });
});

describe("crew emails", () => {
  const log = (kind: string, sent_at: string | null = "2026-11-20T00:00:00Z"): EmailLog => ({ volunteer_id: "v", kind, status: "sent", created_at: sent_at ?? "", sent_at });
  it("skips test addresses and emails already sent", () => {
    expect(skipReason("invite", person({ email: "a@example.com" }), [], "2026-11-29T00:00:00Z")).toBe("test address");
    expect(skipReason("invite", person({}), [log("invite")], "2026-11-29T00:00:00Z")).toBe("already sent");
    expect(skipReason("invite", person({}), [], "2026-11-29T00:00:00Z")).toBeNull();
  });
  it("waits 3 days after an invite before a nudge", () => {
    expect(skipReason("nudge", person({}), [], "2026-11-29T00:00:00Z")).toBe("invite not sent");
    expect(skipReason("nudge", person({}), [log("invite", "2026-11-28T00:00:00Z")], "2026-11-29T00:00:00Z")).toBe("too soon");
    expect(skipReason("nudge", person({}), [log("invite", "2026-11-20T00:00:00Z")], "2026-11-29T00:00:00Z")).toBeNull();
  });
  it("sends the shift email only to confirmed crew with a shift", () => {
    expect(skipReason("shift", person({ status: "confirmed" }), [], "2026-11-29T00:00:00Z")).toBe("no shift yet");
    expect(skipReason("shift", person({ status: "confirmed", shift_id: "s1" }), [], "2026-11-29T00:00:00Z")).toBeNull();
    expect(skipReason("accepted", person({ status: "confirmed", source: "own_crowd" }), [], "2026-11-29T00:00:00Z")).toBe("only for sign ups");
  });
  it("writes the shift email with role, time, place and contact, in the event's time zone", () => {
    const email = buildVolunteerEmail("shift", { event: { ...event, volunteer_contact: "Julian, 555 0100", volunteer_meeting_point: "Side door" }, volunteer: { name: "Sam Lee", token: "t" }, role: roles[0]!, shift: shifts[0]!, organiser: "Julian", origin: "https://x.test" });
    expect(email.subject).toBe("Your shift at Founders Night");
    expect(email.body_text).toContain("Hi Sam,");
    expect(email.body_text).toContain("Role: Check in");
    expect(email.body_text).toContain("please arrive by 17:15");
    expect(email.body_text).toContain("Where: Side door");
    expect(email.body_text).toContain("Contact on the day: Julian, 555 0100");
    expect(email.link).toBe("https://x.test/shift?t=t");
    expect(email.body_html).toContain('<a href="https://x.test/shift?t=t">');
  });
  it("uses Crew wording and no dashes or AI wording", () => {
    for (const kind of ["invite", "nudge", "accepted", "declined", "shift"] as const) {
      const { subject, body_text } = buildVolunteerEmail(kind, { event, volunteer: { name: "Sam", token: "t" }, role: roles[0]!, shift: shifts[0]!, organiser: "Julian" });
      expect(`${subject} ${body_text}`).not.toMatch(/ [-–—] |\bAI\b|volunteer/i);
    }
  });
  it("suggests the shift email 2 days before the event", () => {
    expect(shiftEmailDate("2026-12-10T23:00:00Z")).toBe("2026-12-08T23:00:00.000Z");
    expect(shiftEmailDate(null)).toBeNull();
  });
});

describe("finding crew", () => {
  it("reads pasted names and emails, skipping blanks, repeats and bad lines", () => {
    const { people, invalid } = parsePeople("Sam Lee, Sam@Mail.com\n\nAda Obi <ada@mail.com>\nsam@mail.com\nnot an email");
    expect(people).toEqual([{ name: "Sam Lee", email: "sam@mail.com" }, { name: "Ada Obi", email: "ada@mail.com" }]);
    expect(invalid).toEqual(["not an email"]);
  });
  it("names an email only line after the address", () => {
    expect(parsePeople("kim@mail.com").people).toEqual([{ name: "kim", email: "kim@mail.com" }]);
  });
  const club = (over: Partial<Club>): Club => ({ id: "c", city: "New York", name: "Club", kind: "community", focus: "", size_band: "", best_time: "", contact_label: "Lead", tags: [], is_sample: true, ...over });
  it("ranks city clubs by the roles still open", () => {
    const clubs = [club({ id: "a", name: "Alpha", tags: ["startups"] }), club({ id: "b", name: "Beta", tags: ["photos"] }), club({ id: "c", name: "Gamma", city: "London", tags: ["photos"] })];
    expect(bestClubs(clubs, "Brooklyn", ["Photos"]).map(c => c.id)).toEqual(["b", "a"]);
  });
  it("matches pool members in the city, never anyone already on the event, first names only", () => {
    const pool: PoolMember[] = [
      { id: "p1", name: "Kim Park", email: "kim@mail.com", city: "New York", roles: ["Check in"], shifts_done: 2, opted_in: true },
      { id: "p2", name: "Sam Lee", email: "sam@mail.com", city: "New York", roles: ["Check in"], shifts_done: 5, opted_in: true },
      { id: "p3", name: "Lou Grant", email: "lou@mail.com", city: "London", roles: [], shifts_done: 1, opted_in: true },
      { id: "p4", name: "Mo Ali", email: "mo@mail.com", city: "New York", roles: [], shifts_done: 9, opted_in: false },
    ];
    expect(poolMatches(pool, "New York", ["Check in"], ["SAM@mail.com"])).toEqual([{ id: "p1", firstName: "Kim", roles: ["Check in"], shifts_done: 2 }]);
  });
  it("writes the role post and club note with the sign up link", () => {
    const open = [{ name: "Check in", open: 2 }, { name: "Photos", open: 0 }];
    const post = rolePost(event, open, "https://x.test/join-crew?code=1");
    expect(post).toContain("Crew wanted for Founders Night");
    expect(post).toContain("Check in (2 places)");
    expect(post).not.toContain("Photos");
    expect(clubNote(event, { name: "Hudson Helping Hands", contact_label: "Coordinator" }, open, "https://x.test/j", "Julian")).toContain("share this with Hudson Helping Hands");
  });
});
