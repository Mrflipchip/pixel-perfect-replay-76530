import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  buttonId, confirmQuestion, doneReply, eventUpdateFor, HELP_TEXT, isHelp, NOT_LINKED_TEXT, parseButtonId, parseOrganiserText, parseWebhook, pickEvent,
  CHANGE_KINDS, type ChangeKind, type Inbound,
} from "./whatsapp";

type DB = SupabaseClient<Database>;

/** Everything comes from Lovable secrets. Nothing here is ever sent to the browser except the public number. */
export function whatsappConfig() {
  const env = (k: string) => process.env[k]?.trim() || null;
  const token = env("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = env("WHATSAPP_PHONE_NUMBER_ID");
  const appSecret = env("WHATSAPP_APP_SECRET");
  return {
    token, phoneNumberId, appSecret,
    verifyToken: env("WHATSAPP_VERIFY_TOKEN"),
    displayNumber: env("WHATSAPP_DISPLAY_NUMBER"),
    version: env("WHATSAPP_API_VERSION") ?? "v25.0",
    canSend: Boolean(token && phoneNumberId),
    canReceive: Boolean(appSecret && token && phoneNumberId),
  };
}

/** Meta signs every delivery with the app secret, so only Meta can post changes in. */
export function verifySignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex"), "utf8");
  const given = Buffer.from(header.slice(7), "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Meta's one time check when the webhook is saved in the app settings. */
export function handleVerify(request: Request): Response {
  const url = new URL(request.url);
  const { verifyToken } = whatsappConfig();
  const ok = verifyToken && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === verifyToken;
  const challenge = url.searchParams.get("hub.challenge") ?? "";
  return ok && /^[\w-]{1,200}$/.test(challenge)
    ? new Response(challenge, { status: 200, headers: { "content-type": "text/plain" } })
    : new Response("Forbidden", { status: 403 });
}

type Outgoing = { type: "text"; text: string } | { type: "buttons"; text: string; changeId: string };

export async function sendWhatsApp(to: string, msg: Outgoing): Promise<boolean> {
  const cfg = whatsappConfig();
  if (!cfg.canSend) return false;
  const body = msg.type === "text"
    ? { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body: msg.text.slice(0, 4096), preview_url: false } }
    : {
        messaging_product: "whatsapp", recipient_type: "individual", to, type: "interactive",
        interactive: {
          type: "button",
          body: { text: msg.text.slice(0, 1024) },
          action: { buttons: [
            { type: "reply", reply: { id: buttonId("confirm", msg.changeId), title: "Confirm" } },
            { type: "reply", reply: { id: buttonId("cancel", msg.changeId), title: "Cancel" } },
          ] },
        },
      };
  try {
    const res = await fetch(`https://graph.facebook.com/${cfg.version}/${encodeURIComponent(cfg.phoneNumberId as string)}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("WhatsApp send failed", res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("WhatsApp send failed", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Every delivery is answered 200 straight after it is checked, so Meta does not keep retrying. */
export async function handleWebhook(request: Request, deps: { db?: DB; send?: typeof sendWhatsApp; now?: Date } = {}): Promise<Response> {
  const cfg = whatsappConfig();
  if (!cfg.appSecret) return new Response("Texting is not set up", { status: 503 });
  const raw = await request.text();
  if (raw.length > 1_000_000 || !verifySignature(raw, request.headers.get("x-hub-signature-256"), cfg.appSecret)) return new Response("Bad signature", { status: 401 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return new Response("Bad body", { status: 400 }); }
  const db = deps.db ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;
  const send = deps.send ?? sendWhatsApp;
  for (const msg of parseWebhook(body)) {
    try { await handleMessage(db, send, msg, deps.now ?? new Date()); }
    catch (e) { console.error("WhatsApp message failed", e instanceof Error ? e.message : e); }
  }
  return new Response("ok", { status: 200 });
}

export async function handleMessage(db: DB, send: typeof sendWhatsApp, msg: Inbound, now: Date) {
  // Meta can deliver the same message twice; the first insert wins and repeats are dropped.
  const { error: dupe } = await db.from("whatsapp_inbound").insert({ wa_message_id: msg.id, from_phone: msg.from });
  if (dupe) { if (dupe.code === "23505") return; throw new Error(dupe.message); }

  const { data: events, error } = await db.from("events").select("id,name,event_date").eq("organiser_whatsapp", msg.from).limit(20);
  if (error) throw new Error(error.message);
  const event = pickEvent(events ?? [], now);
  if (!event) { await send(msg.from, { type: "text", text: NOT_LINKED_TEXT }); return; }

  if (msg.type === "button") {
    const tap = parseButtonId(msg.buttonId);
    if (!tap) return;
    const { data: change } = await db.from("event_changes").select("id,event_id,kind,value,status").eq("id", tap.changeId).eq("from_phone", msg.from).maybeSingle();
    if (!change || !(events ?? []).some((e) => e.id === change.event_id)) { await send(msg.from, { type: "text", text: "I couldn't find that change. Text it to me again." }); return; }
    if (change.status !== "pending") { await send(msg.from, { type: "text", text: change.status === "confirmed" ? "That change is already done." : "That one was closed already, so nothing changed. Text it to me again if you still want it." }); return; }
    const proposed = { kind: change.kind as ChangeKind, value: change.value };
    if (!CHANGE_KINDS.includes(proposed.kind)) return;
    if (tap.action === "cancel") {
      await db.from("event_changes").update({ status: "cancelled", decided_at: now.toISOString() }).eq("id", change.id).eq("status", "pending");
      await send(msg.from, { type: "text", text: "Cancelled. Nothing changed." });
      return;
    }
    // Claim the change first, so two quick taps can't apply it twice.
    const { data: claimed } = await db.from("event_changes").update({ status: "confirmed", decided_at: now.toISOString() }).eq("id", change.id).eq("status", "pending").select("id");
    if (!claimed?.length) return;
    const update = eventUpdateFor(proposed);
    if (update) {
      const { error: writeError } = await db.from("events").update(update).eq("id", change.event_id).eq("organiser_whatsapp", msg.from);
      if (writeError) {
        await db.from("event_changes").update({ status: "pending", decided_at: null }).eq("id", change.id);
        await send(msg.from, { type: "text", text: "I couldn't save that just now. Tap Confirm again in a minute." });
        return;
      }
    }
    await send(msg.from, { type: "text", text: doneReply(proposed) });
    return;
  }

  if (msg.type !== "text" || isHelp(msg.text)) { await send(msg.from, { type: "text", text: HELP_TEXT }); return; }
  const proposed = parseOrganiserText(msg.text, now);
  if (!proposed) { await send(msg.from, { type: "text", text: `I didn't catch a change in that.\n\n${HELP_TEXT}` }); return; }

  // Only the newest question stays open, so an old Confirm button can't apply a stale change.
  await db.from("event_changes").update({ status: "expired", decided_at: now.toISOString() }).eq("event_id", event.id).eq("status", "pending");
  const { data: created, error: insertError } = await db.from("event_changes")
    .insert({ event_id: event.id, kind: proposed.kind, value: proposed.value, from_phone: msg.from, source: "whatsapp", status: "pending" })
    .select("id").single();
  if (insertError || !created) throw new Error(insertError?.message ?? "Could not save the change");
  await send(msg.from, { type: "buttons", text: confirmQuestion(proposed, event.name), changeId: created.id });
}
