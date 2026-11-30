import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { enrichUpdate } from "./treg-enrich";

const MAX_PER_RUN = 40;
async function db() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }

/** Only the signed in organiser who owns the event can run lookups for its guests. */
async function ownedEvent(eventId: string, userId: string) {
  const client = await db();
  const { data, error } = await client.from("events").select("id").eq("id", eventId).eq("organiser_id", userId).maybeSingle();
  if (error || !data) throw new Error("You can only fill in guests for your own events.");
  return client;
}

/** Fills one saved profile from its LinkedIn link. Never overwrites what the guest typed. */
export async function enrichProfile(client: Awaited<ReturnType<typeof db>>, profileId: string, ms?: number) {
  const { lookupLinkedIn, tregReady } = await import("./treg.server");
  if (!tregReady()) return "off" as const;
  const { data: p } = await client.from("profiles").select("id, role, company, linkedin_url, field_sources").eq("id", profileId).maybeSingle();
  if (!p?.linkedin_url || (p.role && p.company)) return "skipped" as const;
  const found = await lookupLinkedIn(p.linkedin_url, ms);
  if (!found) return "missed" as const;
  const upd = enrichUpdate(p, found);
  if (!upd) return "skipped" as const;
  const { error } = await client.from("profiles").update(upd as never).eq("id", p.id);
  if (error) { console.error("treg save failed:", error.message); return "missed" as const; }
  return "filled" as const;
}

/** Fills in role and company for an event's guests who gave a LinkedIn link, a batch at a time. */
export const enrichEventGuests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const client = await ownedEvent(data.eventId, context.userId);
    const { tregReady } = await import("./treg.server");
    if (!tregReady()) return { connected: false as const, filled: 0, missed: 0, left: 0 };
    const { data: guests, error } = await client.from("guests").select("profile_id, profiles(id, role, company, linkedin_url)").eq("event_id", data.eventId).not("profile_id", "is", null);
    if (error) throw new Error("Could not load the guest list.");
    const todo = (guests ?? [])
      .map((g) => (Array.isArray(g.profiles) ? g.profiles[0] : g.profiles))
      .filter((p): p is NonNullable<typeof p> => !!p?.linkedin_url && !(p.role && p.company));
    let filled = 0, missed = 0;
    for (const p of todo.slice(0, MAX_PER_RUN)) {
      const r = await enrichProfile(client, p.id);
      if (r === "filled") filled++; else if (r === "missed") missed++;
    }
    return { connected: true as const, filled, missed, left: Math.max(0, todo.length - MAX_PER_RUN) };
  });
