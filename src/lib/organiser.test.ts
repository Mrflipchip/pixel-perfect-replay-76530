import { describe, expect, it } from "vitest";
import { OPEN } from "./onboarding.logic";
import { eventLinks, eventRowFromFacts, gapsOnly, isEmail, safeNext, splitEvents, whenLabel, type MyEvent } from "./organiser";

const ev = (id: string, date: string | null, extra: Partial<MyEvent> = {}): MyEvent => ({ id, name: id, date, city: null, venue: null, capacity: null, source: "manual", organiserKey: "k".repeat(32), doorKey: "d".repeat(32), guests: 0, usesRippleDoor: false, ...extra });

describe("organiser accounts", () => {
  it("checks email addresses", () => {
    expect(isEmail(" sam@example.com ")).toBe(true);
    expect(isEmail("sam@example")).toBe(false);
    expect(isEmail("not an email")).toBe(false);
  });

  it("turns onboarding answers into an event row, leaving skipped answers empty", () => {
    expect(eventRowFromFacts({ name: "Founders Night", date: "2026-12-10", venue: "The Yard", address: "Shoreditch", people: "about 120" })).toEqual({ name: "Founders Night", event_date: "2026-12-10", venue: "The Yard", city: "Shoreditch", capacity: 120 });
    expect(eventRowFromFacts({ name: OPEN, date: "next Friday", venue: OPEN, people: OPEN })).toEqual({ name: "My event", event_date: null, venue: null, city: null, capacity: null });
  });

  it("only fills what an imported event is missing", () => {
    const row = eventRowFromFacts({ date: "2026-12-10", venue: "The Yard", people: "80" });
    expect(gapsOnly({ event_date: "2026-12-11", venue: null, city: null, capacity: 150 }, row)).toEqual({ venue: "The Yard" });
  });

  it("puts upcoming events first, soonest on top, and past ones after", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    const { upcoming, past } = splitEvents([ev("late", "2027-01-05"), ev("old", "2026-10-01"), ev("none", null), ev("soon", "2026-12-10"), ev("older", "2026-09-01")], now);
    expect(upcoming.map((e) => e.id)).toEqual(["soon", "late", "none"]);
    expect(past.map((e) => e.id)).toEqual(["old", "older"]);
  });

  it("says when an event is in plain words", () => {
    const now = new Date(2026, 10, 29, 15);
    expect(whenLabel("2026-11-29", now)).toBe("Today");
    expect(whenLabel("2026-11-30", now)).toBe("Tomorrow");
    expect(whenLabel("2026-12-10", now)).toBe("In 11 days");
    expect(whenLabel("2026-11-20", now)).toBe("9 days ago");
    expect(whenLabel(null, now)).toBe("No date yet");
  });

  it("builds each tool's link, with the door only for Ripple check in", () => {
    const links = eventLinks(ev("abc", null));
    expect(links.emails).toBe(`/emails?key=${"k".repeat(32)}`);
    expect(links.venues).toBe(`/venues?event=abc&key=${"k".repeat(32)}`);
    expect("door" in links).toBe(false);
    expect(eventLinks(ev("abc", null, { usesRippleDoor: true })).door).toBe(`/checkin?key=${"d".repeat(32)}`);
  });

  it("only follows same site links after sign in", () => {
    expect(safeNext("/events")).toBe("/events");
    expect(safeNext("//evil.example")).toBe("/events");
    expect(safeNext("https://evil.example")).toBe("/events");
    expect(safeNext(undefined)).toBe("/events");
  });
});
