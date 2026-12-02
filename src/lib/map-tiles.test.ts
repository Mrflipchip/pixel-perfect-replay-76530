import { describe, expect, it } from "vitest";
import { NEW_YORK_SAMPLE_VENUES, SAMPLE_VENUES } from "./event-home";
import { tileUrl, tileView, worldPixel } from "./map-tiles";

describe("map tiles", () => {
  it("projects the equator and prime meridian to the middle of the world", () => {
    const p = worldPixel({ lat: 0, lng: 0 }, 1);
    expect(p.x).toBeCloseTo(256);
    expect(p.y).toBeCloseTo(256);
  });

  it("shows New York venues on New York tiles, not London", () => {
    const v = tileView(NEW_YORK_SAMPLE_VENUES)!;
    // Manhattan sits around tile x 9649, y 12315 at zoom 15; London is near x 16374.
    const scale = 2 ** (v.zoom - 15);
    expect(v.tiles.some((t) => Math.abs(t.x / scale - 9649) < 4)).toBe(true);
    expect(v.tiles.every((t) => Math.abs(t.x / scale - 16374) > 100)).toBe(true);
  });

  it("keeps every venue inside the box and near its centre", () => {
    for (const set of [NEW_YORK_SAMPLE_VENUES, SAMPLE_VENUES]) {
      const v = tileView(set, 1024, 768)!;
      for (const p of set) {
        const at = v.place(p);
        expect(at.left).toBeGreaterThan(1024 / 2 - 160);
        expect(at.left).toBeLessThan(1024 / 2 + 160);
        expect(at.top).toBeGreaterThan(768 / 2 - 110);
        expect(at.top).toBeLessThan(768 / 2 + 110);
      }
    }
  });

  it("zooms in close on one venue and covers the whole box with tiles", () => {
    const v = tileView([{ lat: 40.72, lng: -73.99 }], 1024, 768)!;
    expect(v.zoom).toBe(16);
    expect(v.tiles.length).toBeGreaterThanOrEqual(12);
  });

  it("returns nothing without coordinates and builds light and dark addresses", () => {
    expect(tileView([])).toBeNull();
    expect(tileUrl({ x: 1, y: 2 }, 3)).toBe("https://d.basemaps.cartocdn.com/light_all/3/1/2@2x.png");
    expect(tileUrl({ x: 1, y: 2 }, 3, true)).toContain("dark_all");
  });
});
