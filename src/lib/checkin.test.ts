import { describe, expect, it } from "vitest";
import { doorKeySchema, isRepeatScan, maskEmail, parsePass, searchName } from "./checkin";

describe("door check in", () => {
  const token = "a123456789abcdef0123456789abcdef";
  it("accepts RPL1 passes", () => { expect(parsePass(`RPL1:${token}`)).toBe(token); });
  it("accepts bare tokens", () => { expect(parsePass(token)).toBe(token); });
  it("rejects invite codes and junk", () => {
    for (const s of ["TEST01", "junk", "RPL1:TEST01", "", `https://example.com/${token}`]) expect(parsePass(s)).toBeNull();
  });
  it("validates door keys", () => {
    expect(doorKeySchema.safeParse(token).success).toBe(true);
    expect(doorKeySchema.safeParse("").success).toBe(false);
    expect(doorKeySchema.safeParse("TEST01").success).toBe(false);
  });
  it("masks emails", () => { expect(maskEmail("maya@example.com")).toBe("m***@example.com"); expect(maskEmail("broken")).toBe("***"); });
  it("trims scanner whitespace", () => { expect(parsePass(`  RPL1:${token}\n`)).toBe(token); });
  it("requires exactly a 128 bit hex token", () => {
    expect(parsePass("a".repeat(31))).toBeNull();
    expect(parsePass("a".repeat(33))).toBeNull();
    expect(parsePass("g".repeat(32))).toBeNull();
  });
  it("filters names without accents or case", () => { expect(searchName("Tomás Rey", "TOMAS")).toBe(true); expect(searchName("Maya Chen", "Leo")).toBe(false); });
  it("ignores the same code within ten seconds", () => {
    expect(isRepeatScan(token, { text: token, at: 100 }, 3100)).toBe(true);
    expect(isRepeatScan(token, { text: token, at: 100 }, 10099)).toBe(true);
  });
  it("ignores a continuously visible code for fifteen seconds", () => {
    const lastScan = { text: token, at: 100 };
    for (let now = 1100; now <= 15100; now += 1000) {
      expect(isRepeatScan(token, lastScan, now)).toBe(true);
      lastScan.at = now;
    }
  });
  it("reads the same code again after ten seconds of absence", () => {
    const lastScan = { text: token, at: 100 };
    expect(isRepeatScan(token, lastScan, 9100)).toBe(true);
    lastScan.at = 9100;
    expect(isRepeatScan(token, lastScan, 19099)).toBe(true);
    expect(isRepeatScan(token, lastScan, 19100)).toBe(false);
  });
  it("allows a different pass immediately", () => { expect(isRepeatScan(token, { text: "other", at: 100 }, 200)).toBe(false); });
});