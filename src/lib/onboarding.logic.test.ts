import { describe, expect, it } from "vitest";
import { statedGoals, doneLine, fallbackQuestion, isDone, markOpen, mergeFacts, validateQuestion } from "./onboarding.logic";

describe("onboarding rules", () => {
  it("fallback follows the fixed order and skips known facts", () => {
    expect(fallbackQuestion({})?.id).toBe("kind");
    expect(fallbackQuestion({ kind: "Networking" })?.id).toBe("goals");
    expect(fallbackQuestion({ stage: "Running" })?.id).toBe("guests");
    expect(fallbackQuestion({ stage: "Running", guests: "120 rows" })?.id).toBe("kind");
    expect(fallbackQuestion({ kind: "Networking", goals: "Meet people", name: "X", people: "250", pricing: "Paid" })?.id).toBe("when");
  });

  it("done only when every step is known or Open", () => {
    const most = { kind: "Networking", goals: "Open", name: "X", date: "2026-12-01", venue: "Open", people: "250", budget: "£2000" };
    expect(isDone(most, 3)).toBe(false);
    expect(isDone({ ...most, help: "Open" }, 3)).toBe(true);
  });

  it("people is stored as a plain number", () => {
    expect(mergeFacts({}, { people: "About 250 people" }).people).toBe("250");
  });

  it("done after 8 questions regardless", () => {
    expect(isDone({}, 8)).toBe(true);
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
