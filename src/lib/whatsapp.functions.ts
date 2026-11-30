import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { organiserKeySchema } from "./guest-emails";
import { maskPhone, normalisePhone, type ChangeKind, type ChangeStatus, type LiveEvent } from "./whatsapp";

export type TextedChange = { id: string; kind: ChangeKind; value: string; status: ChangeStatus; at: string };
export type Texting =
  | { found: false }
  | { found: true; setupNeeded: true }
  | { found: true; setupNeeded: false; event: LiveEvent; phone: string | null; canText: boolean; rippleNumber: string | null; changes: TextedChange[] };

const keyInput = z.object({ key: organiserKeySchema });

async function scope(key: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { isMissingSchema } = await import("./volunteers.server");
  const { data, error } = await db.from("events").select("id,name,event_date,venue,city,capacity,start_time,organiser_whatsapp").eq("organiser_key", key).maybeSingle();
  return { db, event: data, error, missing: isMissingSchema(error) };
}

/** What the event home needs to show texting for one event. The private organiser key is checked on every call. */
export const getTexting = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.parse(d))
  .handler(async ({ data }): Promise<Texting> => {
    const { db, event, error, missing } = await scope(data.key);
    if (missing) return { found: true, setupNeeded: true };
    if (error) throw new Error("Could not load your event. Try again.");
    if (!event) return { found: false };
    const { data: rows, error: changeError } = await db.from("event_changes").select("id,kind,value,status,created_at").eq("event_id", event.id).order("created_at", { ascending: false }).limit(6);
    if (changeError) throw new Error("Could not load your texts. Try again.");
    const { whatsappConfig } = await import("./whatsapp.server");
    const cfg = whatsappConfig();
    return {
      found: true, setupNeeded: false,
      event: { name: event.name, event_date: event.event_date, venue: event.venue, city: event.city, capacity: event.capacity, start_time: event.start_time },
      phone: maskPhone(event.organiser_whatsapp),
      canText: cfg.canReceive,
      rippleNumber: normalisePhone(cfg.displayNumber),
      changes: (rows ?? []).map((r) => ({ id: r.id, kind: r.kind as ChangeKind, value: r.value, status: r.status as ChangeStatus, at: r.created_at })),
    };
  });

/** Links the organiser's own WhatsApp number to the event, or clears it with an empty number. */
export const linkWhatsApp = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }) => {
    const phone = data.phone.trim() ? normalisePhone(data.phone) : null;
    if (data.phone.trim() && !phone) return { ok: false as const, message: "Add the number with its country code, like +1 646 555 0100." };
    const { db, event, error, missing } = await scope(data.key);
    if (missing) return { ok: false as const, message: "Texting needs a quick database update before it can be switched on." };
    if (error || !event) return { ok: false as const, message: "This link is not valid." };
    const { error: writeError } = await db.from("events").update({ organiser_whatsapp: phone }).eq("id", event.id).eq("organiser_key", data.key);
    if (writeError) return { ok: false as const, message: "Could not save the number. Try again." };
    return { ok: true as const, phone: maskPhone(phone) };
  });
