// Pure rules for reading any public event page an organiser pastes, from any website.
// No I/O here so it stays testable; the server function does the fetching.

export const MAX_PAGE_BYTES = 3_000_000;

export type PageEvent = {
  name: string | null;
  startAt: string | null;
  venue: string | null;
  address: string | null;
  city: string | null;
  capacity: number | null;
  description: string | null;
  missing: string[];
};

/** True for hosts that point inside a private network, so a pasted link cannot reach internal machines. */
export function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".home.arpa")) return true;
  if (h.includes(":")) return isPrivateAddress(h);
  if (/^[\d.]+$/.test(h)) return isPrivateAddress(h);
  // A plain word with no dot (an intranet name) is never a public website.
  return !h.includes(".");
}

/** True for loopback, private, link local, carrier and other non public IP addresses. */
export function isPrivateAddress(ip: string): boolean {
  const a = ip.toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = a.startsWith("::ffff:") ? a.slice(7) : a;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(v4);
  if (m) {
    const [x, y] = [Number(m[1]), Number(m[2])];
    if ([x, y, Number(m[3]), Number(m[4])].some((n) => n > 255)) return true;
    return x === 0 || x === 10 || x === 127 || x >= 224 ||
      (x === 100 && y >= 64 && y <= 127) || (x === 169 && y === 254) ||
      (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) ||
      (x === 192 && y === 0) || (x === 198 && (y === 18 || y === 19));
  }
  if (!a.includes(":")) return true;
  return a === "::" || a === "::1" || /^f[cd]/.test(a) || /^fe[89ab]/.test(a) || a.startsWith("::ffff:") || a.startsWith("64:ff9b:");
}

/** Returns a clean https or http address for a public web page, or null. */
export function validateEventPage(input: string): string | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw) || raw.length > 500) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== "443" && u.port !== "80") return null;
  if (isPrivateHost(u.hostname)) return null;
  u.hash = "";
  return u.toString();
}

/** True when typed text looks like a web address rather than an answer. */
export function looksLikeLink(text: string): boolean {
  const t = text.trim();
  if (!t || /\s/.test(t)) return false;
  return /^https?:\/\//i.test(t) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|$|\?)/i.test(t);
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : null);
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n) : null;
};
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function isEventType(t: unknown): boolean {
  if (typeof t === "string") return t === "Event" || t.endsWith("Event");
  return Array.isArray(t) && t.some(isEventType);
}

function findEventLd(node: unknown, depth = 0): Record<string, unknown> | null {
  if (!node || typeof node !== "object" || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const n of node) { const f = findEventLd(n, depth + 1); if (f) return f; }
    return null;
  }
  const o = node as Record<string, unknown>;
  if (isEventType(o["@type"])) return o;
  return findEventLd(o["@graph"], depth + 1) ?? findEventLd(o["mainEntity"], depth + 1);
}

/** Reads a meta tag's content by property or name, in either attribute order. */
export function metaContent(html: string, key: string): string | null {
  const k = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const a = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${k}["'][^>]*content=["']([^"']*)["']`, "i").exec(html);
  const b = a ?? new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${k}["']`, "i").exec(html);
  return b ? str(decodeEntities(b[1]!)) : null;
}

/** Drops a trailing " | Site name" style suffix from a page title. */
export function cleanTitle(title: string | null): string | null {
  if (!title) return null;
  const parts = title.split(/\s+[|·•]\s+|\s+[–—-]\s+/);
  const first = parts[0]?.trim();
  return first && first.length >= 3 ? first.slice(0, 200) : title.slice(0, 200);
}

function addressOf(a: unknown): { address: string | null; city: string | null } {
  if (typeof a === "string") return { address: str(a), city: null };
  if (!a || typeof a !== "object") return { address: null, city: null };
  const o = a as Record<string, unknown>;
  const country = o["addressCountry"];
  const countryName = country && typeof country === "object" ? (country as Record<string, unknown>)["name"] : country;
  const parts = [o["streetAddress"], o["addressLocality"], o["addressRegion"], o["postalCode"], countryName].map(str).filter(Boolean);
  return { address: parts.length ? parts.join(", ") : null, city: str(o["addressLocality"]) };
}

/** Picks the city out of a one line address, such as "2319 Main St, New York, NY 10027, USA" or "1 High St, London SW1A 1AA". */
export function cityFromAddress(address: string | null): string | null {
  if (!address) return null;
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i > 0; i--) {
    // A US state and zip ("NY 10027") follows the city.
    if (/^[A-Z]{2}(\s+\d{5}(-\d{4})?)?$/.test(parts[i]!) && !/\d/.test(parts[i - 1]!)) return parts[i - 1]!;
  }
  for (const p of parts) {
    // A UK style "London SW1A 1AA" or a postcode first "75001 Paris".
    const uk = /^([A-Za-z][A-Za-z .'-]+?)\s+[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.exec(p);
    if (uk) return uk[1]!.trim();
    const eu = /^\d{4,5}\s+([A-Za-z][A-Za-z .'-]+)$/.exec(p);
    if (eu) return eu[1]!.trim();
  }
  return null;
}

/** Reads event details from any web page: event data first, then meta tags, then the page title. */
export function parseEventPage(html: string): PageEvent {
  const out: PageEvent = { name: null, startAt: null, venue: null, address: null, city: null, capacity: null, description: null, missing: [] };
  const fill = <K extends keyof PageEvent>(k: K, v: PageEvent[K] | null) => { if (out[k] == null && v != null) out[k] = v; };

  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const ev = findEventLd(JSON.parse(m[1]!.trim()));
      if (!ev) continue;
      fill("name", str(typeof ev["name"] === "string" ? decodeEntities(ev["name"]) : null));
      fill("startAt", str(ev["startDate"]));
      fill("description", str(typeof ev["description"] === "string" ? decodeEntities(ev["description"]).slice(0, 400) : null));
      const locRaw = ev["location"];
      const loc = Array.isArray(locRaw) ? locRaw.find((l) => l && typeof l === "object" && (l as Record<string, unknown>)["@type"] !== "VirtualLocation") ?? locRaw[0] : locRaw;
      if (typeof loc === "string") fill("venue", str(loc));
      else if (loc && typeof loc === "object") {
        const l = loc as Record<string, unknown>;
        if (l["@type"] === "VirtualLocation") fill("venue", "Online");
        else {
          fill("venue", str(l["name"]));
          const { address, city } = addressOf(l["address"]);
          fill("address", address);
          fill("city", city);
        }
      }
      fill("capacity", num(ev["maximumAttendeeCapacity"]));
      break;
    } catch { /* ignore bad JSON */ }
  }

  fill("name", metaContent(html, "og:title") ?? metaContent(html, "twitter:title"));
  if (!out.name) {
    const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    fill("name", cleanTitle(t ? str(decodeEntities(t[1]!)) : null));
  }
  fill("startAt", metaContent(html, "event:start_time") ?? metaContent(html, "startDate"));
  if (!out.startAt) {
    const t = /<time[^>]+datetime=["']([^"']+)["']/i.exec(html);
    if (t && !Number.isNaN(Date.parse(t[1]!))) fill("startAt", t[1]!);
  }
  fill("description", metaContent(html, "og:description") ?? metaContent(html, "description"));
  if (out.description) out.description = out.description.slice(0, 400);
  if (out.startAt && Number.isNaN(Date.parse(out.startAt))) out.startAt = null;
  if (!out.city) out.city = cityFromAddress(out.address) ?? cityFromAddress(out.venue);

  const labels: [keyof PageEvent, string][] = [["name", "name"], ["startAt", "date and time"], ["venue", "venue"], ["city", "city"], ["capacity", "capacity"]];
  out.missing = labels.filter(([k]) => out[k] == null).map(([, l]) => l);
  return out;
}
