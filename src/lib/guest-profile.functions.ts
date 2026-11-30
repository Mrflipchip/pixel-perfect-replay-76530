import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fromProfileRow, inviteCodeSchema, isComplete, mergeProfileRow, saveInputSchema, toProfileRow } from "./guest-profile";
import { usesExternalEntry } from "./checkin";

async function findGuest(code: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("guests")
    .select("id, name, email, phone, linkedin_url, checkin_token, checked_in_at, events(id, name, event_date, venue, city, source, luma_url, luma_event_id, eventbrite_event_id)")
    .ilike("invite_code", code.replace(/[_%]/g, (c) => `\\${c}`))
    .limit(1)
    .maybeSingle();
  return { supabaseAdmin, guest: data };
}

export const getGuestInvite = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ inviteCode: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => {
    const code = inviteCodeSchema.safeParse(data.inviteCode);
    if (!code.success) return { found: false as const };
    const { supabaseAdmin, guest } = await findGuest(code.data);
    if (!guest || !guest.events) return { found: false as const };
    const ev = Array.isArray(guest.events) ? guest.events[0] : guest.events;
    if (!ev) return { found: false as const };
    const externalEntry = usesExternalEntry(ev);
    const { data: profile } = await supabaseAdmin.from("profiles").select("*").eq("email", guest.email.trim().toLowerCase()).maybeSingle();
    return {
      found: true as const,
      externalEntry,
      event: { id: ev.id, name: ev.name, event_date: ev.event_date, venue: ev.venue, city: ev.city },
      guest: { name: guest.name, email: guest.email, phone: guest.phone, linkedin_url: guest.linkedin_url, checkin_token: externalEntry ? null : guest.checkin_token, checked_in_at: guest.checked_in_at },
      answers: fromProfileRow(profile),
    };
  });

export const saveGuestProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => saveInputSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin, guest } = await findGuest(data.inviteCode);
    if (!guest) throw new Error("Invite not found");
    const email = guest.email.trim().toLowerCase();
    const { data: existing } = await supabaseAdmin.from("profiles").select("*").eq("email", email).maybeSingle();
    const row = mergeProfileRow(existing, toProfileRow(guest.email, data.answers));
    const { data: prof, error } = await supabaseAdmin.from("profiles").upsert(row as never, { onConflict: "email" }).select("id").single();
    if (error || !prof) { console.error("profile save failed:", error?.message); throw new Error("Could not save profile"); }
    const upd: Record<string, unknown> = { profile_id: prof.id, phone: data.answers.phone || guest.phone || null, linkedin_url: data.answers.linkedin || guest.linkedin_url || null };
    if (isComplete(data.answers)) upd["form_filled"] = true;
    const { error: gErr } = await supabaseAdmin.from("guests").update(upd as never).eq("id", guest.id);
    if (gErr) { console.error("guest update failed:", gErr.message); throw new Error("Could not save profile"); }
    // A guest who gave a LinkedIn link but left role or company blank gets them filled from Treg. Never blocks the save.
    if (data.answers.linkedin && !(data.answers.role && data.answers.co)) {
      try { const { enrichProfile } = await import("./treg.functions"); await enrichProfile(supabaseAdmin, prof.id, 4000); }
      catch (e) { console.error("treg lookup skipped:", (e as Error).message); }
    }
    return { ok: true as const };
  });
