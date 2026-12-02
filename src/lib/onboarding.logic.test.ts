import { describe, expect, it } from "vitest";
import { nudgeProgress, PROGRESS_NUDGE, homePreview, chipsFor, detectEventLink, countdownLabel, pillValue, splitName, statedGoals, doneLine, fallbackQuestion, isDone, markOpen, mergeFacts, validateQuestion } from "./onboarding.logic";

describe("onboarding rules", () => {
  it("fallback follows the fixed order and skips known facts", () => {
    expect(fallbackQuestion({ source: "Neither" })?.id).toBe("kind");
    expect(fallbackQuestion({ source: "Neither", kind: "Networking" })?.id).toBe("goals");
    expect(fallbackQuestion({ source: "Neither", stage: "Running" })?.id).toBe("guests");
    expect(fallbackQuestion({ source: "Neither", stage: "Running", guests: "120 rows" })?.id).toBe("kind");
    expect(fallbackQuestion({ source: "Neither", kind: "Networking", goals: "Meet people", name: "X", people: "250", pricing: "Paid" })?.id).toBe("when");
  });

  it("done only when every step is known or Open", () => {
    const most = { source: "Neither", kind: "Networking", goals: "Open", name: "X", date: "2026-12-01", venue: "Open", people: "250", budget: "£2000" };
    expect(isDone(most, 3)).toBe(false);
    expect(isDone({ ...most, help: "Open" }, 3)).toBe(false);
    expect(isDone({ ...most, help: "Open", files: "Open" }, 3)).toBe(true);
  });

  it("people is stored as a plain number", () => {
    expect(mergeFacts({}, { people: "About 250 people" }).people).toBe("250");
  });

  it("done after the question limit regardless", () => {
    expect(isDone({}, 14)).toBe(true);
    expect(isDone({}, 8)).toBe(false);
  });

  it("escape marks the group Open and real values replace Open", () => {
    const f = markOpen({}, "where");
    expect(f.venue).toBe("Open");
    expect(mergeFacts(f, { venue: "Shoreditch Hall" }).venue).toBe("Shoreditch Hall");
    expect(mergeFacts({ venue: "Hall" }, { venue: "Open" }).venue).toBe("Hall");
  });

  it("rejects banned words, dashes and already known questions", () => {
    const base = { id: "people", type: "number", text: "How many people?" } as const;
    expect(validateQuestion(base, {})).not.toBeNull();
    expect(validateQuestion({ ...base, text: "Smart guess at numbers?" }, {})).toBeNull();
    expect(validateQuestion({ ...base, text: "How many — roughly?" }, {})).toBeNull();
    expect(validateQuestion(base, { people: "250" })).toBeNull();
  });
});

describe("chat additions", () => {
  it("a networking event states Meet people, but never overwrites goals", () => {
    expect(statedGoals({ kind: "Networking" }).goals).toBe("Meet people");
    expect(statedGoals({ kind: "Networking", goals: "Find investors" }).goals).toBe("Find investors");
    expect(statedGoals({ kind: "Workshop" }).goals).toBeUndefined();
  });
  it("closing line points to open items", () => {
    expect(doneLine({ kind: "Party", name: "X", date: "2026-01-01", venue: "Open", people: "20", pricing: "Free", budget: "£1", goals: "Meet people" })).toBe("All done for now. Still open: venue.");
  });
});

describe("chat upgrade", () => {
  it("questions reuse the event name", () => {
    expect(fallbackQuestion({ source: "Neither", kind: "Party", goals: "Open", name: "Founders Night" })?.text).toBe("When is Founders Night?");
    expect(splitName("When is X?", "X")).toEqual([{ text: "When is ", em: false }, { text: "X", em: true }, { text: "?", em: false }]);
  });
  it("countdown runs down to Last one and All set", () => {
    expect(countdownLabel({}, false)).toBe("11 more");
    expect(countdownLabel({ source: "Neither", stage: "Planning", kind: "a", goals: "a", name: "a", date: "a", venue: "a", people: "1", pricing: "Free", help: "Open" }, false)).toBe("Last one");
    expect(countdownLabel({}, true)).toBe("All set");
  });
  it("headcount keeps a number for the dashboard and the range for display", () => {
    const f = mergeFacts({}, { people: "250", people_range: "100\u2013250" });
    expect(f.people).toBe("250");
    expect(pillValue("people", f)).toBe("100\u2013250");
  });
});
describe("planned steps", () => {
  it("money counts as answered once free or paid is known", async () => {
    const { stepKnown } = await import("./onboarding.logic");
    expect(stepKnown("money", { pricing: "Paid" })).toBe(true);
    expect(stepKnown("help", {})).toBe(false);
  });
});

describe("tailored onboarding", () => {
  it("reads which site a pasted event link is on", () => {
    expect(detectEventLink("https://lu.ma/founders-night")).toBe("Luma");
    expect(detectEventLink("luma.com/event/evt-123")).toBe("Luma");
    expect(detectEventLink("https://www.eventbrite.co.uk/e/founders-night-tickets-123")).toBe("Eventbrite");
    expect(detectEventLink("eventbrite.com/e/abc")).toBe("Eventbrite");
    expect(detectEventLink("https://partiful.com/e/abc")).toBeNull();
    expect(detectEventLink("lu.ma.example.com/x")).toBeNull();
    expect(detectEventLink("Luma")).toBeNull();
    expect(detectEventLink("my event on lu.ma")).toBeNull();
  });
  it("asks for files last, and the upload fills the files answer", () => {
    const rest = { stage: "Planning", source: "Neither", kind: "Party", goals: "Open", name: "X", date: "2026-12-01", venue: "Open", people: "80", pricing: "Free", help: "Volunteers" };
    const q = fallbackQuestion(rest);
    expect(q?.id).toBe("files");
    expect(q && chipsFor(q).key).toBe("files");
    expect(fallbackQuestion({ ...rest, files: "2 files" })).toBeNull();
    expect(pillValue("files", { files: "2 files" })).toBe("2 files");
  });
});

describe("question info icons", () => {
  it("reassures from the kind of event question onwards, not on the opening questions", async () => {
    const { infoFor } = await import("./onboarding.logic");
    expect(infoFor("kind")).toMatch(/haven't planned it yet.*plan it together/);
    for (const id of ["goals", "name", "when", "where", "people", "money", "help", "files"]) expect(infoFor(id)).toBeTruthy();
    expect(infoFor("stage")).toBeNull();
    expect(infoFor("source")).toBeNull();
    expect(infoFor(undefined)).toBeNull();
  });
  it("writes the lines without dashes", async () => {
    const { QUESTION_INFO } = await import("./onboarding.logic");
    for (const t of Object.values(QUESTION_INFO)) expect(t).not.toMatch(/[–—]| - /);
  });
});

describe("event type chips", () => {
  it("offers the full list of event types", () => {
    const spec = chipsFor({ id: "kind", type: "text", text: "What sort of event?" });
    expect(spec.chips.length).toBeGreaterThan(10);
    expect(spec.key).toBe("kind");
    expect(spec.multi).toBe(false);
  });
});

describe("homePreview", () => {
  const unlocked = (f: Parameters<typeof homePreview>[0]) => homePreview(f).filter((i) => i.unlocked).map((i) => i.id);

  it("starts with everything still to unlock", () => {
    expect(unlocked({})).toEqual([]);
    expect(homePreview({})).toHaveLength(6);
  });

  it("unlocks parts from the answers that feed them", () => {
    expect(unlocked({ date: "2026-12-10" })).toEqual(["countdown"]);
    expect(unlocked({ venue: "Shoreditch Town Hall", people: "250" })).toEqual(["venue", "guests"]);
    expect(unlocked({ name: "Founders Night", date: "2026-12-10" })).toEqual(["countdown", "invites"]);
    expect(unlocked({ budget: "5000", help: "Door staff" })).toEqual(["tickets", "crew"]);
  });

  it("does not unlock the guest list from where the event is listed", () => {
    expect(unlocked({ source: "Neither" })).toEqual([]);
  });

  it("does not count an Open answer as known", () => {
    expect(unlocked({ date: "Open", venue: "Open", name: "Open" })).toEqual([]);
  });
});

describe("nudgeProgress", () => {
  it("moves forward straight away on an answer", () => {
    expect(nudgeProgress(0.2, 0.2, PROGRESS_NUDGE.answer)).toBeCloseTo(0.25);
  });

  it("never goes backwards when the server reports less", () => {
    expect(nudgeProgress(0.4, 0.3)).toBeCloseTo(0.4);
  });

  it("follows real progress when it jumps ahead", () => {
    expect(nudgeProgress(0.25, 0.5)).toBeCloseTo(0.5);
  });

  it("stays within 0.1 of real progress however many clicks", () => {
    let shown = 0.2;
    for (let i = 0; i < 50; i++) shown = nudgeProgress(shown, 0.2, PROGRESS_NUDGE.click);
    expect(shown).toBeCloseTo(0.3);
  });

  it("stops short of full", () => {
    expect(nudgeProgress(0.95, 0.95, PROGRESS_NUDGE.answer)).toBeLessThan(1);
  });
});
