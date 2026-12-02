import { describe, expect, it } from "vitest";
import { copyProblem, fallbackQuestion, importedEventFacts, importedLine, importCookieKey, markOpen, mergeLockedFacts, nextOnboardingQuestion, questionFor, STEP_ORDER, stepKnown } from "./onboarding.logic";

describe("onboarding source imports", () => {
  it("session linking requires a valid capability cookie for this exact event", () => {
    const key = "a".repeat(32);
    expect(importCookieKey(`event-one:${key}`, "event-one")).toBe(key);
    expect(importCookieKey(`event-one:${key}`, "event-two")).toBeNull();
    expect(importCookieKey(undefined, "event-one")).toBeNull();
    expect(importCookieKey("event-one:invalid", "event-one")).toBeNull();
    expect(importCookieKey(`event-one:${key}:extra`, "event-one")).toBeNull();
  });
  it("asks source immediately after stage for both branches", () => {
    expect(STEP_ORDER.slice(0, 3)).toEqual(["stage", "source", "guests"]);
    expect(fallbackQuestion({ stage: "Planning" })?.id).toBe("source");
    expect(fallbackQuestion({ stage: "Running" })?.id).toBe("source");
  });
  it("Neither retains the previous branch flow and is never Open", () => {
    expect(markOpen({}, "source")).toEqual({ source: "Neither" });
    expect(fallbackQuestion({ stage: "Planning", source: "Neither" })?.id).toBe("kind");
    expect(fallbackQuestion({ stage: "Running", source: "Neither" })?.id).toBe("guests");
    expect(stepKnown("source", { source: "Neither" })).toBe(true);
  });
  it.each(["Luma", "Eventbrite"] as const)("%s imports fill known steps and preserve local date and time", (source) => {
    const f = importedEventFacts(source, { name: "Founders Dinner NYC", date: "2026-12-03T19:00", venue: "The Assemblage NoMad", city: "New York", capacity: "40", link: "https://lu.ma/founders" }, 10);
    expect(f).toEqual({ source, name: "Founders Dinner NYC", date: "2026-12-03", start: "19:00", venue: "The Assemblage NoMad", address: "New York", people: "40", link: "https://lu.ma/founders", guests: `10 guests from ${source}` });
    for (const id of ["name", "when", "where", "people", "guests"]) expect(stepKnown(id, { stage: "Running", ...f })).toBe(true);
    expect(fallbackQuestion({ stage: "Running", ...f })?.id).toBe("kind");
    expect(fallbackQuestion({ stage: "Running", ...f, kind: "Party", goals: "Meet people" })?.id).toBe("money");
  });
  it("imported answers survive conflicting model facts", () => {
    const locked = importedEventFacts("Eventbrite", { name: "NYC Fintech Mixer", date: "2026-12-08T18:30", venue: "Test venue", city: "New York", capacity: "60", link: "" }, 10);
    expect(mergeLockedFacts({ name: "Wrong", people: "300", date: "2027-01-01", source: "Neither", kind: "Meetup" }, locked)).toEqual({ ...locked, kind: "Meetup" });
  });
  it("import branches keep kind, goals, money and help in order", () => {
    const f = importedEventFacts("Luma", { name: "Dinner", date: "2026-12-03T19:00", venue: "Venue", city: "New York", capacity: "40", link: "" }, 10);
    expect(nextOnboardingQuestion({ ...f, kind: "Workshop", goals: "Learn something" }, questionFor("help", {}))?.id).toBe("money");
    expect(nextOnboardingQuestion({ stage: "Planning" }, questionFor("kind", {}))?.id).toBe("source");
  });
  it("missing details remain unanswered and new source copy passes checks", () => {
    const f = importedEventFacts("Luma", { name: "Dinner", date: "", venue: "", city: "", capacity: "", link: "" });
    expect(f.date).toBeUndefined(); expect(f.people).toBeUndefined(); expect(f.guests).toBeUndefined();
    const q = questionFor("source", {});
    for (const copy of [q?.text, q?.escape, ...(q?.choices ?? []), importedLine({ source: "Luma", name: "Dinner", date: "2026-12-03", people: "40" })]) expect(copyProblem(copy)).toBeNull();
  });
});
describe("event page imports and event types", () => {
  it("counts a pasted event page as a known source and keeps its link as the website", () => {
    const f = importedEventFacts("Website", { name: "Soiree", date: "2026-09-23T21:00", venue: "Hall", city: "New York", capacity: "", link: "https://mysoiree.com" });
    expect(f.source).toBe("Website");
    expect(f.website).toBe("https://mysoiree.com");
    expect(stepKnown("source", f)).toBe(true);
    expect(importedLine(f)).toBe("Got it from your event page: Soiree, Wed 23 Sept.");
  });
  it("puts the event type chips back on a model question that came without them", () => {
    const f = importedEventFacts("Luma", { name: "Soiree", date: "2026-09-23T21:00", venue: "Hall", city: "New York", capacity: "", link: "https://lu.ma/x" });
    const q = nextOnboardingQuestion({ ...f, stage: "Running", guests: "Open" }, { id: "kind", type: "text", text: "What kind of event is it?" });
    expect(q?.type).toBe("choice");
    expect(q?.choices?.length).toBeGreaterThan(10);
    expect(q?.choices).toContain("Party");
  });
});
