import { describe, expect, it } from "vitest";
import { DEFAULT_EVENT_HUE, readEventHue } from "./event-colour";
import { EVENT_HUES } from "./event-home";

describe("event colour", () => {
  it("reads every offered colour", () => {
    for (const h of EVENT_HUES) expect(readEventHue(h.id)).toBe(h.id);
  });
  it("ignores anything else", () => {
    expect(readEventHue(null)).toBeNull();
    expect(readEventHue("pink")).toBeNull();
    expect(readEventHue("")).toBeNull();
  });
  it("defaults to a colour that exists", () => {
    expect(EVENT_HUES.some((h) => h.id === DEFAULT_EVENT_HUE)).toBe(true);
  });
});
