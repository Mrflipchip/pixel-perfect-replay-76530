import { describe, expect, it } from "vitest";
import { DEMO_CREW, DEMO_EVENT, DEMO_GUESTS, DEMO_PULSE, DEMO_SPONSORS } from "./demo-event";
import { crewShifts, talkShow, upNext, venuesFor } from "./event-home";

describe("demo event", () => {
  it("has 80 invented guests that match the numbers on the home", () => {
    expect(DEMO_GUESTS).toHaveLength(80);
    expect(new Set(DEMO_GUESTS.map((g) => g.name)).size).toBe(80);
    expect(DEMO_GUESTS.filter((g) => g.status === "going")).toHaveLength(DEMO_PULSE.going);
    expect(DEMO_PULSE.capacity).toBe(DEMO_EVENT.headcount);
  });
  it("uses drawn faces only, and leaves a few people for the lookup", () => {
    const people = [...DEMO_GUESTS, ...DEMO_SPONSORS];
    expect(people.every((g) => !g.photoUrl || /^\/demo\/faces\/[gs]\d+\.svg$/.test(g.photoUrl))).toBe(true);
    expect(DEMO_GUESTS.filter((g) => !g.enriched).length).toBeGreaterThan(0);
  });
  it("keeps crew emails on example.com and leaves the door one short", () => {
    expect(DEMO_CREW.every((c) => /@example\.com/.test(c.about))).toBe(true);
    expect(crewShifts(DEMO_EVENT, DEMO_CREW).full).toBe(false);
  });
  it("answers what's left before Thursday with the venue and the crew", () => {
    expect(talkShow("What's left before Thursday?")).toBe("next");
    const next = upNext(DEMO_EVENT, [], 8).map((n) => n.title).join(" | ");
    expect(next).toMatch(/venue/i);
    expect(venuesFor(DEMO_EVENT)).toHaveLength(3);
  });
});
