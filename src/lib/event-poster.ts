import { validateLumaUrl } from "./luma-import";
import { validateEventbriteLink } from "./eventbrite-import";

/** Where event covers are served from. Only these hosts are ever fetched for a poster. */
export const POSTER_HOSTS = new Set([
  "images.lumacdn.com", "cdn.lu.ma", "social-images.lu.ma", "social-images.luma.com",
  "img.evbuc.com", "cdn.evbuc.com",
]);
export const MAX_POSTER_BYTES = 5 * 1024 * 1024;

export type PosterPage = { url: string; site: "Luma" | "Eventbrite" };

/** Accepts only a Luma or Eventbrite event link, so the poster lookup can't be pointed anywhere else. */
export function validatePosterPage(input: string): PosterPage | null {
  const luma = validateLumaUrl(input);
  if (luma) return { url: luma, site: "Luma" };
  const eb = validateEventbriteLink(input);
  return eb ? { url: eb.url, site: "Eventbrite" } : null;
}

/** A redirect from an event page must stay on the same site. */
export function sameSiteHop(site: PosterPage["site"], next: string): string | null {
  const v = validatePosterPage(next);
  return v && v.site === site ? v.url : null;
}

/** An https address on a known cover host, with no login or port in it. */
export function isPosterUrl(input: string): boolean {
  try {
    const u = new URL(input);
    return u.protocol === "https:" && POSTER_HOSTS.has(u.hostname.toLowerCase()) && !u.username && !u.password && !u.port;
  } catch { return false; }
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&#47;/g, "/").replace(/&quot;/g, '"');
const imageOf = (v: unknown): string | null => {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) { for (const x of v) { const r = imageOf(x); if (r) return r; } return null; }
  if (v && typeof v === "object") return imageOf((v as Record<string, unknown>)["url"] ?? (v as Record<string, unknown>)["contentUrl"]);
  return null;
};
function eventLd(node: unknown): Record<string, unknown> | null {
  if (Array.isArray(node)) { for (const n of node) { const r = eventLd(n); if (r) return r; } return null; }
  if (!node || typeof node !== "object") return null;
  const o = node as Record<string, unknown>;
  const t = o["@type"];
  if ((typeof t === "string" && t.endsWith("Event")) || (Array.isArray(t) && t.some((x) => typeof x === "string" && x.endsWith("Event")))) return o;
  return eventLd(o["@graph"]);
}

/**
 * Finds the event's cover picture on its page: the event's own image first, then the
 * page's cover data, then the share picture. Returns only an address on a known cover host.
 */
export function findPosterUrl(html: string): string | null {
  const found: string[] = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const img = imageOf(eventLd(JSON.parse(m[1]!))?.["image"]); if (img) found.push(img); } catch { /* ignore bad JSON */ }
  }
  const nd = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nd) {
    try {
      const init = JSON.parse(nd[1]!)?.props?.pageProps?.initialData;
      const ev = init?.data?.event ?? init?.event;
      if (typeof ev?.cover_url === "string") found.push(ev.cover_url);
    } catch { /* ignore */ }
  }
  for (const m of html.matchAll(/<meta[^>]*(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/gi)) found.push(decode(m[1]!));
  for (const m of html.matchAll(/<meta[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/gi)) found.push(decode(m[1]!));
  return found.map((s) => s.trim()).find(isPosterUrl) ?? null;
}
