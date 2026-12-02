import { describe, expect, it } from "vitest";
import { homeTabs, LAYOUT_OPTIONS, readLayout, tabFor, usesTabs } from "./home-layout";

describe("home layout", () => {
  it("reads only the two known choices", () => {
    expect(readLayout("tabs")).toBe("tabs");
    expect(readLayout("bar")).toBe("bar");
    expect(readLayout("top")).toBe("top");
    expect(readLayout(null)).toBeNull();
    expect(readLayout("")).toBeNull();
    expect(readLayout("sidebar")).toBeNull();
  });

  it("treats both tab designs as tabs and the bar as one page", () => {
    expect(usesTabs("tabs")).toBe(true);
    expect(usesTabs("top")).toBe(true);
    expect(usesTabs("bar")).toBe(false);
    expect(usesTabs(null)).toBe(false);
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
    expect(LAYOUT_OPTIONS.map((o) => o.id)).toEqual(["tabs", "top", "bar"]);
    for (const o of LAYOUT_OPTIONS) expect(`${o.title} ${o.detail}`).not.toMatch(/\b(AI|smart|magic|assistant|bot)\b|—| - /);
  });
});
