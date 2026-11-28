import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { importCookieKey } from "./onboarding.logic";

export const linkOnboardingEvent = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ eventId: z.string().uuid(), sessionId: z.string().uuid(), source: z.enum(["Luma", "Eventbrite"]) }).parse(input))
  .handler(async ({ data }) => {
    const key = importCookieKey(getCookie(data.source === "Luma" ? "ripple_luma_import" : "ripple_eventbrite_import"), data.eventId);
    if (!key) throw new Error("Could not link this event. Use an event saved in this browser.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: session, error: sessionError } = await db.from("onboarding_sessions").select("id").eq("id", data.sessionId).maybeSingle();
    if (sessionError || !session) throw new Error("Could not find this session. Try again.");
    const { data: event, error } = await db.from("events").select("onboarding_session_id").eq("id", data.eventId).eq("organiser_key", key).maybeSingle();
    if (error || !event) throw new Error("Could not link this event.");
    if (!event.onboarding_session_id) {
      const { error: writeError } = await db.from("events").update({ onboarding_session_id: data.sessionId }).eq("id", data.eventId).eq("organiser_key", key).is("onboarding_session_id", null);
      if (writeError) throw new Error("Could not link this event. Try again.");
    }
    return { linked: true };
  });