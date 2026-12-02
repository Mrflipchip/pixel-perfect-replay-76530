import { EVENT_HUES, hueOf, meshForHsl, type EventHue } from "./event-home";

/** The colour the organiser picks for their event. It tints every page they open, not only event home. */
export const EVENT_COLOUR_KEY = "mangooo.event-colour";
export const DEFAULT_EVENT_HUE: EventHue = "blue";

/**
 * How the event is coloured: one of the offered colours, any colour the organiser picks, or the colours of their poster.
 * A poster keeps up to four of its own colours so the countdown looks like the poster, not just its main shade.
 */
export type EventColour =
  | { kind: "preset"; id: EventHue }
  | { kind: "custom"; hex: string }
  | { kind: "poster"; colours: string[] };

export const DEFAULT_EVENT_COLOUR: EventColour = { kind: "preset", id: DEFAULT_EVENT_HUE };

const HEX = /^#[0-9a-f]{6}$/i;

/** A stored colour, or null when nothing valid is stored. */
export function readEventHue(raw: string | null | undefined): EventHue | null {
  return EVENT_HUES.some((h) => h.id === raw) ? (raw as EventHue) : null;
}

/** Reads what was stored: an offered colour's name (the older form), or a saved custom or poster colour. Anything else is null. */
export function readEventColour(raw: string | null | undefined): EventColour | null {
  const preset = readEventHue(raw);
  if (preset) return { kind: "preset", id: preset };
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { kind?: unknown; hex?: unknown; colours?: unknown };
    if (v.kind === "custom" && typeof v.hex === "string" && HEX.test(v.hex)) return { kind: "custom", hex: v.hex.toLowerCase() };
    if (v.kind === "poster" && Array.isArray(v.colours)) {
      const colours = v.colours.filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, 4).map((c) => c.toLowerCase());
      if (colours.length) return { kind: "poster", colours };
    }
  } catch { /* not ours */ }
  return null;
}

/** An offered colour is saved as its name so older pages still read it; the others as JSON. */
export function serialiseEventColour(c: EventColour): string {
  return c.kind === "preset" ? c.id : JSON.stringify(c);
}

/** A poster sets the colour by itself only until the organiser picks one by hand, and a newer poster replaces an older one. */
export const shouldMatchPoster = (stored: EventColour | null) => stored === null || stored.kind === "poster";

export const sameColour = (a: EventColour, b: EventColour) => serialiseEventColour(a) === serialiseEventColour(b);

/* ---------- colour maths ---------- */

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: Rgb): string {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

/** The page accent uses OKLCH, so a picked colour is turned into its OKLCH hue in degrees. */
export function oklchHue(hex: string): number {
  const lin = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as Rgb;
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return Math.round(((Math.atan2(B, A) * 180) / Math.PI + 360) % 360);
}

/** The hue every page's accent and banner use. */
export function colourHue(c: EventColour): number {
  if (c.kind === "preset") return hueOf(c.id);
  return oklchHue(c.kind === "custom" ? c.hex : c.colours[0]!);
}

/** Keeps a poster colour bright enough to glow and dark enough for the white countdown digits to read on it. */
function settle(hex: string, lMin: number, lMax: number): string {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  return `hsl(${Math.round(h)}, ${Math.round(Math.max(s, 0.35) * 100)}%, ${Math.round(Math.min(lMax, Math.max(lMin, l)) * 100)}%)`;
}

/** The five colour spots for the moving gradient behind the countdown. */
export function colourMesh(c: EventColour): string[] {
  if (c.kind === "preset") return meshForHsl(EVENT_HUES.find((x) => x.id === c.id)?.hsl ?? 215);
  if (c.kind === "custom") return meshForHsl(Math.round(rgbToHsl(hexToRgb(c.hex))[0]));
  const p = c.colours;
  const at = (i: number) => p[i % p.length]!;
  return [settle(at(0), 0.14, 0.22), settle(at(0), 0.3, 0.55), settle(at(1), 0.3, 0.6), settle(at(2), 0.35, 0.64), settle(at(3), 0.22, 0.4)];
}

/** What a colour looks like as a small dot in a picker. */
export function colourSwatch(c: EventColour): string {
  if (c.kind === "preset") return `oklch(0.55 0.2 ${hueOf(c.id)})`;
  if (c.kind === "custom") return c.hex;
  return `conic-gradient(${c.colours.map((x, i) => `${x} ${(i / c.colours.length) * 360}deg ${((i + 1) / c.colours.length) * 360}deg`).join(", ")})`;
}

/**
 * The main colours of a poster, from its pixels (RGBA, four numbers a pixel), most telling first.
 * Similar shades are grouped, near white, near black and grey count for little so a pale background does not win,
 * and each colour kept is clearly different from the ones before it.
 */
export function posterPalette(data: ArrayLike<number>, count = 4): string[] {
  const buckets = new Map<number, { w: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const rgb: Rgb = [data[i]!, data[i + 1]!, data[i + 2]!];
    const [, s, l] = rgbToHsl(rgb);
    const w = l < 0.08 || l > 0.94 || s < 0.12 ? 0.15 : 1 + 4 * s;
    const key = ((rgb[0] >> 4) << 8) | ((rgb[1] >> 4) << 4) | (rgb[2] >> 4);
    const bucket = buckets.get(key) ?? { w: 0, r: 0, g: 0, b: 0 };
    bucket.w += w; bucket.r += rgb[0] * w; bucket.g += rgb[1] * w; bucket.b += rgb[2] * w;
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((a, b) => b.w - a.w).map((x): Rgb => [x.r / x.w, x.g / x.w, x.b / x.w]);
  const picked: Rgb[] = [];
  for (const c of ranked) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) >= 56)) picked.push(c);
  }
  return picked.map(rgbToHex);
}
