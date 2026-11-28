import { createServerFn } from "@tanstack/react-start";
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { MAX_BYTES, mapEventbriteRows, parseEventbriteCsv, validateEventbriteLink } from "./eventbrite-import";
import { inviteCode } from "./luma-import";

const keySchema = z.string().trim().regex(/^[a-f0-9]{32}$/);
const importCookie = "ripple_eventbrite_import";
const eventInput = z.object({
  newOnly: z.boolean().optional(), eventId: z.string().uuid().optional(), key: z.string().max(100).default(""),
  name: z.string().trim().min(1).max(200), eventDate: z.string().datetime({ offset: true }).nullable(),
  venue: z.string().trim().max(300).nullable(), city: z.string().trim().max(120).nullable(),
  capacity: z.number().int().positive().max(1000000).nullable(), eventbriteLink: z.string().trim().max(600).default(""),
});
async function dbClient() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }
async function authoriseEvent(eventId: string, postedKey: string) {
  const cookie = getCookie(importCookie)?.split(":");
  const key = keySchema.safeParse(postedKey || (cookie?.[0] === eventId ? cookie[1] : ""));
  if (!key.success) throw new Error("Use this event's private organiser key to import guests.");
  const db = await dbClient();
  const { data, error } = await db.from("events").select("id").eq("id", eventId).eq("organiser_key", key.data).maybeSingle();
  if (error || !data) throw new Error("That organiser key does not belong to this event.");
  return db;
}

export const eventbriteListEvents = createServerFn({ method: "POST" }).handler(async () => {
  const db = await dbClient();
  // Only event basics. Never list organiser capabilities, door keys or guests.
  const { data, error } = await db.from("events").select("id,name,event_date,venue,city,capacity").order("created_at", { ascending: false }).limit(8);
  if (error) throw new Error("Could not load your events. You can create a new one below.");
  return data ?? [];
});

export const eventbriteSaveEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => eventInput.parse(d))
  .handler(async ({ data }) => {
    const link = data.eventbriteLink ? validateEventbriteLink(data.eventbriteLink) : null;
    if (data.eventbriteLink && !link) throw new Error("That is not a valid Eventbrite event link.");
    const db = await dbClient();
    let existingId = data.eventId;
    if (!existingId && link) {
      const { data: existing, error } = await db.from("events").select("id").eq("eventbrite_event_id", link.eventId).maybeSingle();
      if (error) throw new Error("Could not find the event.");
      existingId = existing?.id;
    }
    if (existingId) {
      if (data.newOnly) throw new Error("This event already exists. Leave the link empty to create a new event.");
      await authoriseEvent(existingId, data.key);
      // Selecting an existing event never overwrites its details or its status.
      const { error } = await db.from("events").update({ source: "eventbrite", ...(link ? { eventbrite_event_id: link.eventId } : {}) }).eq("id", existingId);
      if (error) throw new Error("Could not link the Eventbrite event.");
      return { eventId: existingId, reused: true };
    }
    // No organiser login yet. The new event is unowned; an HttpOnly cookie grants
    // this browser import access only. The organiser key is never in a result.
    const { data: created, error } = await db.from("events").insert({ name: data.name, event_date: data.eventDate, venue: data.venue || null, city: data.city || null, capacity: data.capacity, eventbrite_event_id: link?.eventId ?? null, source: "eventbrite", organiser_id: null, status: "draft" }).select("id,organiser_key").single();
    if (error || !created) throw new Error("Could not create the event. Try again.");
    setCookie(importCookie, `${created.id}:${created.organiser_key}`, { httpOnly: true, sameSite: "strict", secure: new URL(getRequest().url).protocol === "https:", path: "/", maxAge: 3600 });
    return { eventId: created.id, reused: false };
  });

export const eventbriteImportGuests = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid(), key: z.string().max(100).default(""), csv: z.string().max(MAX_BYTES) }).parse(d))
  .handler(async ({ data }) => {
    const db = await authoriseEvent(data.eventId, data.key);
    // Reparse on the server so client preview cannot bypass status or money rules.
    const mapped = mapEventbriteRows(parseEventbriteCsv(data.csv));
    const bounded = z.array(z.object({ name: z.string().min(1).max(200), email: z.string().email().max(320), phone: z.string().max(60).nullable(), approval_status: z.string().max(40).nullable(), registered_at: z.string().datetime().nullable(), linkedin_url: z.string().max(500).nullable(), eventbrite_attendee_id: z.string().max(200).nullable(), eventbrite_answers: z.record(z.string().max(200), z.string().max(2000)).refine(r => Object.keys(r).length <= 150) })).parse(mapped.guests);
    const emails = bounded.map(g => g.email);
    const existing = new Set<string>(); const profiles = new Map<string, string>();
    for (let i = 0; i < emails.length; i += 200) {
      const chunk = emails.slice(i, i + 200);
      const [gs, ps] = await Promise.all([db.from("guests").select("email").eq("event_id", data.eventId).in("email", chunk), db.from("profiles").select("id,email").in("email", chunk)]);
      if (gs.error || ps.error) throw new Error("Could not check existing guests. Nothing has been imported.");
      gs.data?.forEach(g => existing.add(g.email.trim().toLowerCase()));
      ps.data?.forEach(p => profiles.set(p.email.trim().toLowerCase(), p.id));
    }
    const toAdd = bounded.filter(g => !existing.has(g.email));
    let duplicate = bounded.length - toAdd.length;
    const imported: { name: string; email: string; invite_code: string }[] = [];
    // Match Luma's random invite alphabet and retry on collisions. Batches also
    // safely ignore concurrent event/email duplicates without rewriting guests.
    for (let start = 0; start < toAdd.length; start += 200) {
      const chunk = toAdd.slice(start, start + 200);
      let done = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        const rows = chunk.map(g => ({ ...g, event_id: data.eventId, invite_code: inviteCode(), source: "eventbrite", form_filled: false, profile_id: profiles.get(g.email) ?? null }));
        const { data: inserted, error } = await db.from("guests").upsert(rows, { onConflict: "event_id,email", ignoreDuplicates: true }).select("name,email,invite_code");
        if (!error) { imported.push(...(inserted ?? [])); duplicate += chunk.length - (inserted?.length ?? 0); done = true; break; }
        if (error.code !== "23505" || !error.message.includes("invite_code")) throw new Error(`Could not finish the import. ${imported.length} guests were saved. Reupload to continue safely.`);
      }
      if (!done) throw new Error(`Could not create unique invite codes. ${imported.length} guests were saved. Reupload to continue safely.`);
    }
    return { imported, duplicate, skipped: mapped.skipped };
  });