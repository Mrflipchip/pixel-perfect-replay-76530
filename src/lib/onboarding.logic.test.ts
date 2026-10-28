import { describe, expect, it } from "vitest";
import { fallbackQuestion, isDone, markOpen, mergeFacts, validateQuestion } from "./onboarding.logic";

describe("onboarding rules", () => {
  it("fallback follows the fixed order and skips known facts", () => {
    expect(fallbackQuestion({})?.id).toBe("kind");
    expect(fallbackQuestion({ kind: "Networking" })?.id).toBe("goals");
    expect(fallbackQuestion({ stage: "Running" })?.id).toBe("guests");
    expect(fallbackQuestion({ stage: "Running", guests: "120 rows" })?.id).toBe("kind");
    expect(fallbackQuestion({ kind: "Networking", name: "X", people: "250", pricing: "Paid" })?.id).toBe("when");
  });

  it("done needs kind, people and two of date, venue, money", () => {
    expect(isDone({ kind: "Networking", people: "250", budget: "£2000" }, 2)).toBe(false);
    expect(isDone({ kind: "Networking", people: "250", budget: "£2000", venue: "Open" }, 2)).toBe(true);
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
