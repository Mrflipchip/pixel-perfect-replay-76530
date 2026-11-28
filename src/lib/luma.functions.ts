import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequest, setCookie } from "@tanstack/react-start/server";
import { MAX_ROWS, inviteCode, parseLumaPage, validateLumaUrl, type LumaEvent } from "./luma-import";

const empty = (missing: string[]): LumaEvent => ({ name: null, startAt: null, timezone: null, venue: null, address: null, city: null, capacity: null, lumaEventId: null, missing });

export const lumaFetchEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: z.string().max(300) }).parse(d))
  .handler(async ({ data }): Promise<{ url: string | null; event: LumaEvent; error: string | null }> => {
    const url = validateLumaUrl(data.url);
    if (!url) return { url: null, event: empty([]), error: "That is not a lu.ma or luma.com event link." };
    try {
      // Follow redirects by hand so every hop stays on a Luma host.
      const signal = AbortSignal.timeout(10_000);
      let next = url;
      let res: Response | null = null;
      for (let hop = 0; hop < 4; hop++) {
        res = await fetch(next, { signal, redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; RippleImport/1.0)", accept: "text/html" } });
        const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
        if (!loc) break;
        const v = validateLumaUrl(new URL(loc, next).toString());
        if (!v) throw new Error("redirect left Luma");
        next = v;
      }
      if (!res || !res.ok) throw new Error(`status ${res?.status}`);
      const html = (await res.text()).slice(0, 3_000_000);
      return { url, event: parseLumaPage(html), error: null };
    } catch (e) {
      console.error("luma fetch failed:", (e as Error).message);
      return { url, event: empty(["name", "date and time", "venue", "city", "capacity"]), error: "Could not read the Luma page. Type the details in below." };
    }
  });

export const lumaSaveEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      lumaUrl: z.string().max(300),
      lumaEventId: z.string().max(100).nullable(),
      name: z.string().trim().min(1).max(200),
      eventDate: z.string().max(60).nullable(),
      venue: z.string().max(300).nullable(),
      city: z.string().max(120).nullable(),
      capacity: z.number().int().positive().max(1_000_000).nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const url = validateLumaUrl(data.lumaUrl);
    if (!url) throw new Error("Invalid Luma link");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const lumaId = data.lumaEventId?.replace(/[^A-Za-z0-9_-]/g, "") || null;
    let q = supabaseAdmin.from("events").select("id").limit(1);
    q = lumaId ? q.or(`luma_event_id.eq.${lumaId},luma_url.eq.${url}`) : q.eq("luma_url", url);
    const { data: found } = await q.maybeSingle();
    const date = data.eventDate && !Number.isNaN(Date.parse(data.eventDate)) ? new Date(data.eventDate).toISOString() : null;
    const row = { name: data.name, event_date: date, venue: data.venue || null, city: data.city || null, capacity: data.capacity, luma_url: url, luma_event_id: lumaId, source: "luma" };
    if (found) {
      const { error } = await supabaseAdmin.from("events").update(row).eq("id", found.id);
      if (error) throw new Error("Could not update the event");
      return { eventId: found.id, reused: true };
    }
    // organiser_id stays NULL for now: there is no organiser login yet.
    const { data: created, error } = await supabaseAdmin.from("events").insert({ ...row, status: "draft", organiser_id: null }).select("id,organiser_key").single();
    if (error || !created) throw new Error("Could not create the event");
    setCookie("ripple_luma_import", `${created.id}:${created.organiser_key}`, { httpOnly: true, sameSite: "strict", secure: new URL(getRequest().url).protocol === "https:", path: "/", maxAge: 3600 });
    return { eventId: created.id, reused: false };
  });

const guestSchema = z.object({
  name: z.string().max(200),
  email: z.string().email().max(320),
  phone: z.string().max(60).nullable(),
  approval_status: z.string().max(40).nullable(),
  registered_at: z.string().max(40).nullable(),
  linkedin_url: z.string().max(500).nullable(),
  luma_answers: z.record(z.string().max(2000)),
});

export const lumaImportGuests = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid(), guests: z.array(guestSchema).max(MAX_ROWS) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const seen = new Set<string>();
    const fresh = data.guests.map((g) => ({ ...g, email: g.email.trim().toLowerCase() })).filter((g) => !seen.has(g.email) && !!seen.add(g.email));
    let duplicate = data.guests.length - fresh.length;
    const emails = fresh.map((g) => g.email);
    const existing = new Set<string>();
    const profiles = new Map<string, string>();
    for (let i = 0; i < emails.length; i += 200) {
      const chunk = emails.slice(i, i + 200);
      const [{ data: gs }, { data: ps }] = await Promise.all([
        supabaseAdmin.from("guests").select("email").eq("event_id", data.eventId).in("email", chunk),
        supabaseAdmin.from("profiles").select("id, email").in("email", chunk),
      ]);
      gs?.forEach((g) => existing.add(g.email.toLowerCase()));
      ps?.forEach((p) => profiles.set(p.email.toLowerCase(), p.id));
    }
    const toAdd = fresh.filter((g) => !existing.has(g.email));
    duplicate += fresh.length - toAdd.length;
    if (!toAdd.length) return { imported: [] as { name: string; email: string; invite_code: string }[], duplicate };
    for (let attempt = 0; attempt < 5; attempt++) {
      const rows = toAdd.map((g) => ({ ...g, event_id: data.eventId, invite_code: inviteCode(), source: "luma", form_filled: false, profile_id: profiles.get(g.email) ?? null }));
      const { data: ins, error } = await supabaseAdmin.from("guests").insert(rows).select("name, email, invite_code");
      if (!error) return { imported: ins ?? [], duplicate };
      if (error.code !== "23505" || !error.message.includes("invite_code")) {
        console.error("guest import failed:", error.message);
        throw new Error("Could not import the guests");
      }
    }
    throw new Error("Could not create unique invite codes");
  });
