import { describe, expect, it } from "vitest";
import { fromProfileRow, answersSchema, isComplete, isInviteCode, normaliseLinkedIn, saveInputSchema, toProfileRow } from "./guest-profile";

const full = { name: "Ada", type: "founder", field: "ai", goals: ["raise"], want: ["investor"], slots: ["r1"] };

describe("guest profile", () => {
  it("normalises LinkedIn links and rejects others", () => {
    expect(normaliseLinkedIn("linkedin.com/in/ada-l?trk=x")).toBe("https://www.linkedin.com/in/ada-l");
    expect(normaliseLinkedIn("https://www.linkedin.com/in/ada/")).toBe("https://www.linkedin.com/in/ada");
    expect(normaliseLinkedIn("")).toBe("");
    for (const bad of ["http://linkedin.com/in/ada", "https://linkedin.com.evil.com/in/ada", "https://www.linkedin.com/company/x", "https://evil.com/in/ada", "not a url"])
      expect(normaliseLinkedIn(bad)).toBeNull();
    expect(answersSchema.safeParse({ ...full, linkedin: "https://evil.com/in/ada" }).success).toBe(false);
  });
  it("checks invite codes", () => {
    expect(isInviteCode(" TEST01 ")).toBe(true);
    expect(isInviteCode("abc")).toBe(false);
    expect(isInviteCode("bad code!")).toBe(false);
  });
  it("rejects unknown chip keys", () => {
    expect(answersSchema.safeParse({ ...full, type: "wizard" }).success).toBe(false);
    expect(answersSchema.safeParse({ ...full, field: "space" }).success).toBe(false);
    expect(answersSchema.safeParse({ ...full, slots: ["midnight"] }).success).toBe(false);
    expect(answersSchema.safeParse({ ...full, goals: ["x:Meet builders"] }).success).toBe(true);
    expect(answersSchema.safeParse({ ...full, goals: ["x:" + "a".repeat(70)] }).success).toBe(false);
  });
  it("rejects more than 2 goals and more than 3 wants", () => {
    expect(answersSchema.safeParse({ ...full, goals: ["raise", "hire", "peers"] }).success).toBe(false);
    expect(answersSchema.safeParse({ ...full, want: ["investor", "founder", "student", "mentor"] }).success).toBe(false);
  });
  it("keys the profile on the guest email, not the posted one", () => {
    const input = saveInputSchema.parse({ inviteCode: "TEST01", answers: { ...full, email: "attacker@x.com" } as never });
    const row = toProfileRow(" Guest@Example.com ", input.answers);
    expect(row["email"]).toBe("guest@example.com");
    expect(row["field_sources"]).toMatchObject({ name: "guest", person_type: "guest", goals: "guest" });
  });
  it("marks complete only with every required answer", () => {
    expect(isComplete(answersSchema.parse(full))).toBe(true);
    expect(isComplete(answersSchema.parse({ ...full, slots: [] }))).toBe(false);
    expect(isComplete(answersSchema.parse({ ...full, want: [] }))).toBe(false);
    expect(isComplete(answersSchema.parse({ name: "Ada" }))).toBe(false);
  });
  it("drops non key values from seeded profiles", () => {
    const a = fromProfileRow({ name: "Maya", field: "Data analytics", time_slots: ["18:30"], person_type: "VC", goals: ["raising", "x:Meet builders"], linkedin_url: "https://evil.com/in/x" })!;
    expect(a.field).toBe(""); expect(a.slots).toEqual([]); expect(a.type).toBe(""); expect(a.linkedin).toBe("");
    expect(a.goals).toEqual(["x:Meet builders"]);
    expect(answersSchema.safeParse(a).success).toBe(true);
  });
});
