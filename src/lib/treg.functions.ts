import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { enrichUpdate, type Found } from "./treg-enrich";
import { detailsOf, lookupPlan, peopleFromRows, type GuestRow } from "./event-people";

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

const GUEST_FIELDS = "id, name, email, approval_status, checked_in, linkedin_url, luma_answers, eventbrite_answers, profile_id, profiles(role, company, field, wants, linkedin_url, field_sources)";

async function loadRows(client: Awaited<ReturnType<typeof db>>, eventId: string, ids?: string[]) {
  let q = client.from("guests").select(GUEST_FIELDS).eq("event_id", eventId).order("name").limit(2000);
  if (ids?.length) q = q.in("id", ids);
  const { data, error } = await q;
  if (error) throw new Error("Could not load the guest list.");
  return (data ?? []) as unknown as (GuestRow & { profile_id: string | null })[];
}

/** The event's real guests for People: imported from a CSV, Luma or Eventbrite, or added by hand. */
export const getEventPeople = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const client = await ownedEvent(data.eventId, context.userId);
    const { tregReady } = await import("./treg.server");
    const rows = await loadRows(client, data.eventId);
    return { people: peopleFromRows(rows), toLookUp: rows.filter((r) => lookupPlan(r)).map((r) => r.id), connected: tregReady() };
  });

/** Saves what a lookup found: on the guest's profile when they have one, otherwise on a new profile for their email. Never overwrites what a guest typed. */
async function saveFound(client: Awaited<ReturnType<typeof db>>, row: GuestRow & { profile_id: string | null }, found: Found & { linkedin?: string | null }) {
  const email = row.email.trim().toLowerCase();
  const { data: existing } = row.profile_id
    ? await client.from("profiles").select("id, role, company, linkedin_url, field_sources").eq("id", row.profile_id).maybeSingle()
    : await client.from("profiles").select("id, role, company, linkedin_url, field_sources").eq("email", email).maybeSingle();
  if (existing) {
    const upd = enrichUpdate(existing, found) ?? {};
    if (!existing.linkedin_url && found.linkedin) upd["linkedin_url"] = found.linkedin;
    if (Object.keys(upd).length) {
      const { error } = await client.from("profiles").update(upd as never).eq("id", existing.id);
      if (error) { console.error("treg save failed:", error.message); return false; }
    }
    if (!row.profile_id) await client.from("guests").update({ profile_id: existing.id } as never).eq("id", row.id);
    return true;
  }
  const sources: Record<string, string> = {};
  if (found.role) sources["role"] = "treg";
  if (found.company) sources["company"] = "treg";
  const { data: made, error } = await client.from("profiles")
    .insert({ email, name: row.name, role: found.role, company: found.company, linkedin_url: found.linkedin ?? row.linkedin_url ?? null, field_sources: sources } as never)
    .select("id").single();
  if (error || !made) { console.error("treg profile create failed:", error?.message); return false; }
  await client.from("guests").update({ profile_id: (made as { id: string }).id } as never).eq("id", row.id);
  return true;
}

/**
 * Fills in role and company for an event's guests, a batch at a time: by LinkedIn link when they gave one,
 * otherwise by work email. Returns the updated rows so People can show them straight away.
 */
export const enrichEventGuests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eventId: z.string().uuid(), guestIds: z.array(z.string().uuid()).max(MAX_PER_RUN).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const client = await ownedEvent(data.eventId, context.userId);
    const { tregReady, lookupLinkedIn, lookupEmail } = await import("./treg.server");
    if (!tregReady()) return { connected: false as const, people: [], results: {} as Record<string, LookupResult>, left: 0 };
    const rows = await loadRows(client, data.eventId, data.guestIds);
    const todo = rows.filter((r) => lookupPlan(r));
    const batch = todo.slice(0, MAX_PER_RUN);
    const results: Record<string, LookupResult> = {};
    for (const r of rows) if (!lookupPlan(r)) results[r.id] = detailsOf(r).role || detailsOf(r).company ? "filled" : "nothing";
    // A few at a time keeps a long list quick without flooding the lookup service.
    for (let i = 0; i < batch.length; i += 4) {
      await Promise.all(batch.slice(i, i + 4).map(async (r) => {
        const plan = lookupPlan(r)!;
        const found = "linkedin" in plan ? await lookupLinkedIn(plan.linkedin) : await lookupEmail(plan.email);
        results[r.id] = found && (await saveFound(client, r, found)) ? "filled" : "missed";
      }));
    }
    const fresh = await loadRows(client, data.eventId, batch.map((r) => r.id));
    return { connected: true as const, people: peopleFromRows(fresh), results, left: Math.max(0, todo.length - batch.length) };
  });

export type LookupResult = "filled" | "missed" | "nothing";
