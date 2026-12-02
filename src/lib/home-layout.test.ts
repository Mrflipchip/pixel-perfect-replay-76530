import { describe, expect, it } from "vitest";
import { homeTabs, LAYOUT_OPTIONS, readLayout, tabFor } from "./home-layout";

describe("home layout", () => {
  it("reads only the two known choices", () => {
    expect(readLayout("tabs")).toBe("tabs");
    expect(readLayout("bar")).toBe("bar");
    expect(readLayout(null)).toBeNull();
    expect(readLayout("")).toBeNull();
    expect(readLayout("sidebar")).toBeNull();
  });

  it("puts Overview first, then the home's own order", () => {
    expect(homeTabs(["Crew", "People"])).toEqual(["Overview", "Crew", "People"]);
    expect(homeTabs()[0]).toBe("Overview");
    expect(homeTabs()).toHaveLength(9);
  });

  it("sends a jump to the section's tab or to Overview", () => {
    expect(tabFor("Money")).toBe("Money");
    expect(tabFor("To send")).toBe("Overview");
    expect(tabFor(null)).toBe("Overview");
    expect(tabFor("Money", ["Crew"])).toBe("Overview");
  });

  it("offers tabs first and keeps copy free of banned words and dashes", () => {
    expect(LAYOUT_OPTIONS.map((o) => o.id)).toEqual(["tabs", "bar"]);
    for (const o of LAYOUT_OPTIONS) expect(`${o.title} ${o.detail}`).not.toMatch(/\b(AI|smart|magic|assistant|bot)\b|—| - /);
  });
});
