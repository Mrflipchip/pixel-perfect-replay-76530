import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FACT_KEYS, importCookieKey, type Facts } from "./onboarding.logic";
import { eventRowFromFacts, gapsOnly, type MyEvent } from "./organiser";

const FIELDS = "id,name,event_date,city,venue,capacity,source,organiser_key,door_key,luma_url,luma_event_id,eventbrite_event_id,volunteer_code";

/** Every event this organiser owns, with guest counts. Read with the server key after the sign in is checked. */
export const getMyEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyEvent[]> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data, error } = await db.from("events").select(FIELDS).eq("organiser_id", context.userId).order("event_date", { ascending: true, nullsFirst: false }).limit(50);
    if (error) throw new Error("Could not load your events. Try again.");
    return Promise.all((data ?? []).map(async (e) => {
      const { count } = await db.from("guests").select("id", { count: "exact", head: true }).eq("event_id", e.id);
      return {
        id: e.id, name: e.name, date: e.event_date, city: e.city, venue: e.venue, capacity: e.capacity, source: e.source,
        organiserKey: e.organiser_key, doorKey: e.door_key, guests: count ?? 0, crewCode: e.volunteer_code ?? null,
        usesRippleDoor: e.source === "manual" && !e.luma_url && !e.luma_event_id && !e.eventbrite_event_id,
      };
    }));
  });

const factsSchema = z.object(Object.fromEntries(FACT_KEYS.map((k) => [k, z.string().max(2000).optional()]))).partial();

/**
 * Saves the event from onboarding to the signed in organiser.
 * An event imported in this browser is claimed (its import cookie proves it); otherwise a new event is made.
 */
export const saveOnboardingEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    facts: factsSchema,
    importedEventId: z.string().uuid().nullable(),
    sessionId: z.string().uuid().nullable(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const row = eventRowFromFacts(data.facts as Facts);
    const session = data.sessionId ? await sessionIfReal(db, data.sessionId) : null;

    if (data.importedEventId) {
      const key = importCookieKey(getCookie("ripple_luma_import"), data.importedEventId) ?? importCookieKey(getCookie("ripple_eventbrite_import"), data.importedEventId);
      if (key) {
        const { data: found, error } = await db.from("events").select("id,organiser_id,event_date,venue,city,capacity").eq("id", data.importedEventId).eq("organiser_key", key).maybeSingle();
        if (error) throw new Error("Could not save your event. Try again.");
        if (found && (!found.organiser_id || found.organiser_id === context.userId)) {
          const { error: writeError } = await db.from("events")
            .update({ organiser_id: context.userId, ...gapsOnly(found, row), ...(session ? { onboarding_session_id: session } : {}) })
            .eq("id", found.id).eq("organiser_key", key);
          if (writeError) throw new Error("Could not save your event. Try again.");
          return { id: found.id, claimed: true };
        }
      }
    }

    // Saving twice from the same onboarding never makes a second copy.
    if (session) {
      const { data: same } = await db.from("events").select("id").eq("organiser_id", context.userId).eq("onboarding_session_id", session).maybeSingle();
      if (same) {
        const { error } = await db.from("events").update(row).eq("id", same.id).eq("organiser_id", context.userId);
        if (error) throw new Error("Could not save your event. Try again.");
        return { id: same.id, claimed: false };
      }
    }

    const { data: created, error } = await db.from("events")
      .insert({ ...row, organiser_id: context.userId, source: "manual", status: "draft", ...(session ? { onboarding_session_id: session } : {}) })
      .select("id").single();
    if (error || !created) throw new Error("Could not save your event. Try again.");
    return { id: created.id, claimed: false };
  });

async function sessionIfReal(db: Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"], id: string) {
  const { data } = await db.from("onboarding_sessions").select("id").eq("id", id).maybeSingle();
  return data?.id ?? null;
}
