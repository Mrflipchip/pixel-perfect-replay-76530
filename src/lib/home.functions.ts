import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { guestStats, type CrewRows, type HomeData, type HomeMail, type HomeVenue, type GuestStatRow } from "./home-live";
import { validateLumaUrl } from "./luma-import";
import { validateEventbriteLink } from "./eventbrite-import";

type DB = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

async function ownedEvent(db: DB, eventId: string, userId: string) {
  const { data, error } = await db.from("events")
    .select("id,name,event_date,city,venue,capacity,source,luma_url,luma_event_id,eventbrite_event_id")
    .eq("id", eventId).eq("organiser_id", userId).maybeSingle();
  if (error) throw new Error("Could not load your event. Try again.");
  if (!data) throw new Error("That event isn't yours or no longer exists.");
  return data;
}

/**
 * Everything event home shows for a saved event: its details, guest counts, crew, venues and mail connection.
 * Only the signed in owner can read it. Parts whose tables aren't set up yet come back empty, never as sample data.
 */
export const getEventHome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<HomeData> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const e = await ownedEvent(db, data.eventId, context.userId);

    const [guests, crew, mail, venues] = await Promise.all([
      db.from("guests").select("name,approval_status,checked_in,profile_id,created_at").eq("event_id", e.id).limit(5000),
      (async (): Promise<CrewRows | null> => {
        try {
          const { crewData } = await import("./volunteers.server");
          const c = await crewData(db, e.id);
          return { roles: c.roles, shifts: c.shifts, volunteers: c.volunteers };
        } catch { return null; }
      })(),
      (async (): Promise<HomeMail | null> => {
        const { data: m, error } = await db.from("mail_connections").select("provider,from_address").eq("event_id", e.id).maybeSingle();
        return !error && m ? { provider: m.provider, from: m.from_address ?? null } : null;
      })(),
      (async (): Promise<HomeVenue[]> => {
        const { data: rows, error } = await db.from("event_venue").select("status,venue:venues(name,area,website)").eq("event_id", e.id).neq("status", "dropped").order("created_at");
        if (error || !rows) return [];
        return rows.flatMap((r) => {
          const v = Array.isArray(r.venue) ? r.venue[0] : r.venue;
          return v?.name ? [{ name: v.name, area: v.area ?? "", status: r.status, website: v.website ?? null }] : [];
        });
      })(),
    ]);
    if (guests.error) throw new Error("Could not load your guests. Try again.");

    return {
      event: {
        id: e.id, name: e.name, date: e.event_date, city: e.city, venue: e.venue, capacity: e.capacity, source: e.source,
        lumaUrl: e.luma_url, lumaEventId: e.luma_event_id, eventbriteId: e.eventbrite_event_id,
      },
      stats: guestStats((guests.data ?? []) as GuestStatRow[]),
      crew, mail, venues,
    };
  });

/**
 * Saves the event's Luma or Eventbrite page from Where it's listed, so the listing and its poster show everywhere.
 * Only a real event page on either site is accepted.
 */
export const saveListingLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid(), url: z.string().max(300) }).parse(d))
  .handler(async ({ data, context }): Promise<{ platform: "Luma" | "Eventbrite"; url: string }> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    await ownedEvent(db, data.eventId, context.userId);
    const luma = validateLumaUrl(data.url);
    const eb = luma ? null : validateEventbriteLink(data.url);
    if (!luma && !eb) throw new Error("That isn't a Luma or Eventbrite event link.");
    const patch = luma ? { luma_url: luma } : { eventbrite_event_id: eb!.eventId };
    const { error } = await db.from("events").update(patch).eq("id", data.eventId).eq("organiser_id", context.userId);
    if (error) throw new Error("Could not save that link. Try again.");
    return luma ? { platform: "Luma", url: luma } : { platform: "Eventbrite", url: `https://www.eventbrite.com/e/${eb!.eventId}` };
  });
