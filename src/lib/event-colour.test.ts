import { describe, expect, it } from "vitest";
import { DEFAULT_EVENT_HUE, colourHue, colourMesh, colourSwatch, oklchHue, posterPalette, readEventColour, readEventHue, serialiseEventColour, shouldMatchPoster, type EventColour } from "./event-colour";
import { EVENT_HUES, meshColours } from "./event-home";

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

describe("event colour kinds", () => {
  it("still reads an offered colour saved by name", () => {
    expect(readEventColour("teal")).toEqual({ kind: "preset", id: "teal" });
  });
  it("round trips custom and poster colours", () => {
    const all: EventColour[] = [{ kind: "preset", id: "amber" }, { kind: "custom", hex: "#ff7a1a" }, { kind: "poster", colours: ["#ffd23f", "#3dbe5a"] }];
    for (const c of all) expect(readEventColour(serialiseEventColour(c))).toEqual(c);
    expect(serialiseEventColour({ kind: "preset", id: "amber" })).toBe("amber");
  });
  it("throws away anything broken", () => {
    expect(readEventColour('{"kind":"custom","hex":"red"}')).toBeNull();
    expect(readEventColour('{"kind":"poster","colours":[]}')).toBeNull();
    expect(readEventColour("{not json")).toBeNull();
    expect(readEventColour(null)).toBeNull();
  });
  it("keeps at most four poster colours", () => {
    const c = readEventColour(JSON.stringify({ kind: "poster", colours: ["#111111", "#222222", "#333333", "#444444", "#555555"] }));
    expect(c?.kind === "poster" && c.colours.length).toBe(4);
  });
  it("lets a poster set the colour only until one is picked by hand", () => {
    expect(shouldMatchPoster(null)).toBe(true);
    expect(shouldMatchPoster({ kind: "poster", colours: ["#ffd23f"] })).toBe(true);
    expect(shouldMatchPoster({ kind: "custom", hex: "#ff0000" })).toBe(false);
    expect(shouldMatchPoster({ kind: "preset", id: "blue" })).toBe(false);
  });
});

describe("colour maths", () => {
  it("finds the OKLCH hue of familiar colours", () => {
    expect(oklchHue("#ff0000")).toBeGreaterThan(25);
    expect(oklchHue("#ff0000")).toBeLessThan(33);
    expect(oklchHue("#0000ff")).toBeGreaterThan(260);
    expect(oklchHue("#0000ff")).toBeLessThan(268);
    expect(colourHue({ kind: "custom", hex: "#0000ff" })).toBe(oklchHue("#0000ff"));
  });
  it("keeps the offered colours exactly as before", () => {
    expect(colourMesh({ kind: "preset", id: "violet" })).toEqual(meshColours("violet"));
    expect(colourHue({ kind: "preset", id: "indigo" })).toBe(275);
  });
  it("gives five spots for every kind", () => {
    expect(colourMesh({ kind: "custom", hex: "#ff7a1a" })).toHaveLength(5);
    expect(colourMesh({ kind: "poster", colours: ["#ffd23f"] })).toHaveLength(5);
    expect(colourSwatch({ kind: "poster", colours: ["#ffd23f", "#3dbe5a"] })).toContain("conic-gradient");
  });
});

const image = (parts: [number, [number, number, number]][]) => {
  const out: number[] = [];
  for (const [n, [r, g, b]] of parts) for (let i = 0; i < n; i++) out.push(r, g, b, 255);
  return out;
};

describe("poster colours", () => {
  it("lets a small bright patch beat a big pale background", () => {
    const p = posterPalette(image([[900, [250, 248, 245]], [100, [255, 120, 20]]]));
    expect(p[0]).toBe("#ff7814");
  });
  it("keeps clearly different colours, main one first", () => {
    const p = posterPalette(image([[500, [255, 210, 63]], [300, [61, 190, 90]], [50, [20, 20, 20]]]));
    expect(p.slice(0, 2)).toEqual(["#ffd23f", "#3dbe5a"]);
  });
  it("merges near identical shades", () => {
    expect(posterPalette(image([[100, [200, 30, 30]], [100, [203, 33, 31]]]))).toHaveLength(1);
  });
  it("ignores see through pixels and returns nothing for an empty image", () => {
    expect(posterPalette([255, 0, 0, 0])).toEqual([]);
    expect(posterPalette([])).toEqual([]);
  });
});
