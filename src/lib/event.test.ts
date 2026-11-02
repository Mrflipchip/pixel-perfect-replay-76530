import { describe, expect, it } from "vitest";
import { SAMPLE_EVENT, applyFacts, breakEven, buildTodos, pendingCount } from "./event";

describe("ops event rules", () => {
  it("chat answers override sample values", () => {
    const e = applyFacts(SAMPLE_EVENT, { name: "Demo Day", people: "120", budget: "£5000", address: "Open" });
    expect(e.name).toBe("Demo Day");
    expect(e.headcount).toBe(120);
    expect(e.money.budget).toBe(5000);
    expect(e.city).toBe("London");
  });

  it("break even is costs divided by ticket price, rounded up", () => {
    expect(breakEven(SAMPLE_EVENT)).toBe(Math.ceil(1700 / 15));
  });

  it("approved actions leave the pending count and the to do list", () => {
    const e = { ...SAMPLE_EVENT, actions: SAMPLE_EVENT.actions.map((a, i) => (i === 0 ? { ...a, status: "approved" as const } : a)) };
    expect(pendingCount(e)).toBe(3);
    expect(buildTodos(e).some((t) => t.id === "a1")).toBe(false);
  });
});
