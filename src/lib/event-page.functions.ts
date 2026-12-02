import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_PAGE_BYTES, isPrivateAddress, parseEventPage, validateEventPage, type PageEvent } from "./event-page";

const empty = (missing: string[]): PageEvent => ({ name: null, startAt: null, venue: null, address: null, city: null, capacity: null, description: null, missing });
const ALL_MISSING = ["name", "date and time", "venue", "city", "capacity"];

/** Refuses a host whose name resolves into a private network. Skipped where the runtime has no DNS lookup (those runtimes cannot reach private networks). */
async function resolvesPublic(hostname: string): Promise<boolean> {
  let lookup: ((h: string, o: { all: true }) => Promise<{ address: string }[]>) | null = null;
  try {
    const dns = await import("node:dns/promises");
    lookup = dns.lookup as unknown as typeof lookup;
  } catch {
    return true;
  }
  try {
    const found = await lookup!(hostname.replace(/^\[|\]$/g, ""), { all: true });
    return found.every((r) => !isPrivateAddress(r.address));
  } catch {
    // No lookup on this runtime, or no such name: the fetch itself fails safely in either case.
    return true;
  }
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_PAGE_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.byteLength;
  }
  void reader.cancel().catch(() => {});
  const all = new Uint8Array(Math.min(total, MAX_PAGE_BYTES));
  let at = 0;
  for (const c of chunks) {
    const part = c.subarray(0, all.length - at);
    all.set(part, at);
    at += part.length;
    if (at >= all.length) break;
  }
  return new TextDecoder().decode(all);
}

/**
 * Reads the details of any public event page the organiser pastes.
 * Redirects are followed by hand and every hop must stay on a public address.
 */
export const fetchEventPage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: z.string().max(500) }).parse(d))
  .handler(async ({ data }): Promise<{ url: string | null; event: PageEvent; error: string | null }> => {
    const url = validateEventPage(data.url);
    if (!url) return { url: null, event: empty([]), error: "That link does not look like a public web page." };
    try {
      const signal = AbortSignal.timeout(10_000);
      let next = url;
      let res: Response | null = null;
      for (let hop = 0; hop < 5; hop++) {
        if (!(await resolvesPublic(new URL(next).hostname))) throw new Error("private address");
        res = await fetch(next, { signal, redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; RippleImport/1.0)", accept: "text/html,application/xhtml+xml" } });
        const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
        if (!loc) break;
        const v = validateEventPage(new URL(loc, next).toString());
        if (!v) throw new Error("redirect to a private address");
        next = v;
        res = null;
      }
      if (!res || !res.ok) throw new Error(`status ${res?.status}`);
      const type = (res.headers.get("content-type") ?? "").toLowerCase();
      if (type && !type.includes("html")) throw new Error(`not a page: ${type}`);
      const event = parseEventPage(await readCapped(res));
      return { url, event, error: null };
    } catch (e) {
      console.error("event page fetch failed:", (e as Error).message);
      return { url, event: empty(ALL_MISSING), error: "Could not read that page. Type the details in below." };
    }
  });
