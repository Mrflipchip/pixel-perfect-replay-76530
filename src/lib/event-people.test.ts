import { describe, expect, it } from "vitest";
import { detailsOf, guestFromRow, isWorkEmail, lookupPlan, peopleFromRows, statusOf, type GuestRow } from "./event-people";

const row = (over: Partial<GuestRow> = {}): GuestRow => ({
  id: "g1", name: "Ada Lovelace", email: "ada@gmail.com", approval_status: "approved", checked_in: false,
  linkedin_url: null, luma_answers: null, eventbrite_answers: null, profiles: null, ...over,
});

describe("event people", () => {
  it("tells work email from free mail and schools", () => {
    expect(isWorkEmail("ada@analytical.co.uk")).toBe(true);
    expect(isWorkEmail("ada@gmail.com")).toBe(false);
    expect(isWorkEmail("ada@cornell.edu")).toBe(false);
    expect(isWorkEmail("ada@ox.ac.uk")).toBe(false);
    expect(isWorkEmail("not an email")).toBe(false);
  });

  it("reads status", () => {
    expect(statusOf({ approval_status: "approved", checked_in: true })).toBe("checked");
    expect(statusOf({ approval_status: "", checked_in: false })).toBe("going");
    expect(statusOf({ approval_status: "Attending", checked_in: false })).toBe("going");
    expect(statusOf({ approval_status: "pending_approval", checked_in: false })).toBe("invited");
  });

  it("takes role and company from the profile first, then registration answers", () => {
    const answers = { "What's your job title?": "Engineer", "Company name": "Analytical Engines" };
    expect(detailsOf(row({ luma_answers: answers }))).toEqual({ role: "Engineer", company: "Analytical Engines" });
    const withProfile = row({ eventbrite_answers: answers, profiles: { role: "Founder", company: null, field: null, wants: null, linkedin_url: null, field_sources: {} } });
    expect(detailsOf(withProfile)).toEqual({ role: "Founder", company: "Analytical Engines" });
  });

  it("builds a People row", () => {
    const g = guestFromRow(row({ name: "  ", email: "x@y.com", luma_answers: { Industry: "Fintech" } }));
    expect(g.name).toBe("x@y.com");
    expect(g.industry).toBe("Fintech");
    expect(g.enriched).toBe(false);
  });

  it("plans a lookup by LinkedIn, then work email, else none", () => {
    expect(lookupPlan(row({ linkedin_url: "linkedin.com/in/ada" }))).toEqual({ linkedin: expect.stringContaining("linkedin.com/in/ada") });
    expect(lookupPlan(row({ email: "Ada@Analytical.co.uk" }))).toEqual({ email: "ada@analytical.co.uk" });
    expect(lookupPlan(row())).toBeNull();
    expect(lookupPlan(row({ email: "ada@analytical.co.uk", luma_answers: { Role: "CTO", Company: "AE" } }))).toBeNull();
  });

  it("sorts checked in, going, invited, then by name", () => {
    const rows = [
      row({ id: "a", name: "Zed", approval_status: "pending" }),
      row({ id: "b", name: "Bea" }),
      row({ id: "c", name: "Cal", checked_in: true }),
      row({ id: "d", name: "Al" }),
    ];
    expect(peopleFromRows(rows).map((g) => g.id)).toEqual(["c", "d", "b", "a"]);
  });
});
