import { describe, expect, it } from "vitest";
import { homeEvent, pagesFor } from "./event-pages";
import type { MyEvent } from "./organiser";

const ev = (id: string, date: string | null, extra: Partial<MyEvent> = {}): MyEvent => ({ id, name: id, date, city: null, venue: null, capacity: null, source: "manual", organiserKey: "k".repeat(32), doorKey: "d".repeat(32), guests: 0, usesRippleDoor: true, ...extra });

describe("homeEvent", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  it("picks the next event coming up", () => { expect(homeEvent([ev("past", "2026-10-01"), ev("later", "2027-01-20"), ev("next", "2026-12-10")], now)?.id).toBe("next"); });
  it("falls back to the latest past event", () => { expect(homeEvent([ev("a", "2026-01-01"), ev("b", "2026-06-01")], now)?.id).toBe("b"); });
  it("uses an undated event when there is nothing else", () => { expect(homeEvent([ev("x", null)], now)?.id).toBe("x"); });
  it("is null with no events", () => { expect(homeEvent([], now)).toBeNull(); });
});

describe("pagesFor", () => {
  it("builds the venue, email and door links", () => {
    const p = pagesFor(ev("e1", "2026-12-10"));
    expect(p.venues).toBe(`/venues?event=e1&key=${"k".repeat(32)}`);
    expect(p.emails).toBe(`/emails?key=${"k".repeat(32)}`);
    expect(p.door).toBe(`/checkin?key=${"d".repeat(32)}`);
    expect(p.crewSignup).toBeNull();
  });
  it("leaves the door out for Luma or Eventbrite check in", () => { expect(pagesFor(ev("e1", null, { usesRippleDoor: false })).door).toBeNull(); });
  it("adds the crew sign up link when there is a code", () => { expect(pagesFor(ev("e1", null, { crewCode: "abc123" }), "https://x.test").crewSignup).toBe("https://x.test/join-crew?code=abc123"); });
});
