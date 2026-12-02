import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_POSTER_BYTES, findPosterUrl, isPosterUrl, sameSiteHop, validatePosterPage } from "./event-poster";
import { PAGE_HEADERS } from "./luma-import";

const UA = { "user-agent": PAGE_HEADERS["user-agent"] };
const IMAGE_TYPES = /^image\/(png|jpeg|webp|gif|avif)$/i;

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/**
 * Fetches the cover picture of a Luma or Eventbrite event so the browser can read its colours.
 * Every hop is checked: the page stays on its own site and the picture on a known cover host.
 */
export const fetchEventPoster = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: z.string().max(300) }).parse(d))
  .handler(async ({ data }): Promise<{ dataUrl: string | null }> => {
    const page = validatePosterPage(data.url);
    if (!page) return { dataUrl: null };
    try {
      const signal = AbortSignal.timeout(12_000);
      let next = page.url;
      let res: Response | null = null;
      for (let hop = 0; hop < 4; hop++) {
        res = await fetch(next, { signal, redirect: "manual", headers: { ...UA, accept: "text/html" } });
        const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
        if (!loc) break;
        const v = sameSiteHop(page.site, new URL(loc, next).toString());
        if (!v) return { dataUrl: null };
        next = v;
      }
      if (!res?.ok) return { dataUrl: null };
      const found = findPosterUrl((await res.text()).slice(0, 3_000_000));
      if (!found) return { dataUrl: null };
      let img: string = found;
      let pic: Response | null = null;
      for (let hop = 0; hop < 3; hop++) {
        pic = await fetch(img, { signal, redirect: "manual", headers: { ...UA, accept: "image/*" } });
        const loc = pic.status >= 300 && pic.status < 400 ? pic.headers.get("location") : null;
        if (!loc) break;
        const v = new URL(loc, img).toString();
        if (!isPosterUrl(v)) return { dataUrl: null };
        img = v;
      }
      const type = (pic?.headers.get("content-type") ?? "").split(";")[0]!.trim();
      if (!pic?.ok || !IMAGE_TYPES.test(type)) return { dataUrl: null };
      if (Number(pic.headers.get("content-length") ?? 0) > MAX_POSTER_BYTES) return { dataUrl: null };
      const bytes = new Uint8Array(await pic.arrayBuffer());
      if (bytes.byteLength > MAX_POSTER_BYTES) return { dataUrl: null };
      return { dataUrl: `data:${type};base64,${toBase64(bytes)}` };
    } catch (e) {
      console.error("poster fetch failed:", (e as Error).message);
      return { dataUrl: null };
    }
  });
