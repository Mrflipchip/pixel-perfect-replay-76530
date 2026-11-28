import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { doorKeySchema, EXTERNAL_ENTRY_MESSAGE, maskEmail, parsePass, usesExternalEntry, type CheckInResult } from "./checkin";

const keyInput = z.object({ key: z.string().max(100).default("") });
// Possession of the random event key authorises only door operations for that event.
async function door(key: string, allowExternal = false) {
  const valid = doorKeySchema.safeParse(key);
  if (!valid.success) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("events").select("id,name,event_date,venue,source,luma_url,luma_event_id,eventbrite_event_id").eq("door_key", valid.data).maybeSingle();
  if (error) throw new Error("Could not load the event. Try again.");
  if (data && usesExternalEntry(data) && !allowExternal) throw new Error(EXTERNAL_ENTRY_MESSAGE);
  return data ? { db: supabaseAdmin, event: data } : null;
}

export const getDoorEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.parse(d))
  .handler(async ({ data }) => {
    const scope = await door(data.key, true);
    if (!scope) return { found: false as const };
    if (usesExternalEntry(scope.event)) return { found: false as const, externalEntry: true as const, message: EXTERNAL_ENTRY_MESSAGE };
    // Paginate past the Data API row limit so larger imports have accurate counts.
    const list: { id: string; name: string; email: string; checked_in: boolean; checked_in_at: string | null }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: guests, error } = await scope.db.from("guests").select("id,name,email,checked_in,checked_in_at").eq("event_id", scope.event.id).order("id").range(offset, offset + 999);
      if (error) throw new Error("Could not load the guest list. Try again.");
      list.push(...(guests ?? []).map(g => ({ id: g.id, name: g.name, email: maskEmail(g.email), checked_in: g.checked_in, checked_in_at: g.checked_in_at })));
      if (!guests || guests.length < 1000) break;
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    return { found: true as const, event: scope.event, total: list.length, arrived: list.filter(g => g.checked_in).length, guests: list };
  });

async function arrive(key: string, selector: { token: string } | { id: string }): Promise<CheckInResult> {
  const scope = await door(key);
  if (!scope) return { status: "not_found" };
  const column = "token" in selector ? "checkin_token" : "id";
  const value = "token" in selector ? selector.token : selector.id;
  // One conditional UPDATE resolves concurrent scans: only the first writes the timestamp.
  const { data: row, error } = await scope.db.from("guests").update({ checked_in: true, checked_in_at: new Date().toISOString() })
    .eq("event_id", scope.event.id).eq(column, value).eq("checked_in", false).select("id,name,checked_in_at").maybeSingle();
  if (error) throw new Error("Could not check in. Try again.");
  if (row?.checked_in_at) return { status: "ok", id: row.id, name: row.name, time: row.checked_in_at };
  const { data: previous, error: readError } = await scope.db.from("guests").select("id,name,checked_in,checked_in_at").eq("event_id", scope.event.id).eq(column, value).maybeSingle();
  if (readError) throw new Error("Could not check in. Try again.");
  if (previous?.checked_in && previous.checked_in_at) return { status: "already", id: previous.id, name: previous.name, time: previous.checked_in_at };
  return { status: "unknown" };
}
export const checkInByPass = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ text: z.string().max(2000) }).parse(d))
  .handler(async ({ data }): Promise<CheckInResult> => {
    // Verify the key even for junk scans.
    if (!doorKeySchema.safeParse(data.key).success) return { status: "not_found" };
    const token = parsePass(data.text);
    if (!token) return (await door(data.key)) ? { status: "unknown" } : { status: "not_found" };
    return arrive(data.key, { token });
  });
export const checkInByGuestId = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ guestId: z.string().uuid() }).parse(d))
  .handler(({ data }) => arrive(data.key, { id: data.guestId }));
export const undoCheckIn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ guestId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const scope = await door(data.key);
    if (!scope) return { status: "not_found" as const };
    const { data: row, error } = await scope.db.from("guests").update({ checked_in: false, checked_in_at: null }).eq("event_id", scope.event.id).eq("id", data.guestId).select("id").maybeSingle();
    if (error) throw new Error("Could not undo check in. Try again.");
    return { status: row ? "ok" as const : "unknown" as const };
  });

// Never expose door keys from a public list. Only verified event owners can retrieve them.
export const getRecentDoorEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: owned, error: ownerError } = await context.supabase.from("events").select("id").eq("organiser_id", context.userId);
    if (ownerError) throw new Error("Could not load scanner links.");
    const ids = (owned ?? []).map(e => e.id);
    if (!ids.length) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("events").select("id,name,door_key").in("id", ids).eq("source", "manual").is("luma_url", null).is("luma_event_id", null).is("eventbrite_event_id", null).order("created_at", { ascending: false }).limit(5);
    if (error) throw new Error("Could not load scanner links.");
    return Promise.all((data ?? []).map(async e => {
      const [total, arrived] = await Promise.all([
        supabaseAdmin.from("guests").select("id", { count: "exact", head: true }).eq("event_id", e.id),
        supabaseAdmin.from("guests").select("id", { count: "exact", head: true }).eq("event_id", e.id).eq("checked_in", true),
      ]);
      if (total.error || arrived.error) throw new Error("Could not load arrival counts.");
      return { id: e.id, name: e.name, key: e.door_key, total: total.count ?? 0, arrived: arrived.count ?? 0 };
    }));
  });