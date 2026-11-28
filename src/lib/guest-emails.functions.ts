import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildEmail, EMAIL_KINDS, emailKindSchema, inviteLink, isTestAddress, PUBLIC_ORIGIN, sendDates, skipReason, type EmailKind } from "./guest-emails";
import { maskEmail } from "./checkin";

const keyInput = z.object({ key: z.string().max(100).default("") });
const kindInput = keyInput.extend({ kind: emailKindSchema });
async function emailPlan(key: string, kind: EmailKind) {
  const { requireEmailScope, guestEmailData, connectionStatus } = await import("./guest-emails.server");
  const scope = await requireEmailScope(key);
  const [{ guests, history }, connection] = await Promise.all([guestEmailData(scope.db, scope.event.id), connectionStatus(scope.db, scope.event.id)]);
  const now = new Date().toISOString();
  const rows = guests.map(guest => {
    const invite = history.find(h => h.guest_id === guest.id && h.kind === "invite" && !h.dry_run && h.status === "sent");
    const dates = sendDates(scope.event, invite?.sent_at ?? now);
    return { guest, dates, reason: skipReason(kind, guest, history, dates.closes, now), email: buildEmail(kind, scope.event, guest, connection?.from_name ?? "Your organiser") };
  });
  return { ...scope, connection, rows };
}

export const getEmailCentre = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => keyInput.parse(data))
  .handler(async ({ data }) => {
    const { emailScope, guestEmailData, connectionStatus, mailConfig, callbackURL } = await import("./guest-emails.server");
    const scope = await emailScope(data.key);
    if (!scope) return { found: false as const };
    const [{ guests, history }, connection] = await Promise.all([guestEmailData(scope.db, scope.event.id), connectionStatus(scope.db, scope.event.id)]);
    const now = new Date().toISOString();
    return {
      found: true as const, event: scope.event,
      connection: connection ? { provider: connection.provider, from_address: connection.from_address } : null,
      configured: { gmail: mailConfig("gmail").configured, outlook: mailConfig("outlook").configured },
      redirects: { gmail: callbackURL("gmail"), outlook: callbackURL("outlook") },
      guests: guests.map(guest => {
        const invite = history.find(h => h.guest_id === guest.id && h.kind === "invite" && !h.dry_run && h.status === "sent");
        const dates = sendDates(scope.event, invite?.sent_at ?? now);
        return { id: guest.id, name: guest.name, email: maskEmail(guest.email), form_filled: guest.form_filled, pass_ready: Boolean(guest.checkin_token), dates,
          kinds: Object.fromEntries(EMAIL_KINDS.map(kind => { const last = history.find(h => h.guest_id === guest.id && h.kind === kind); return [kind, { skip_reason: skipReason(kind, guest, history, dates.closes, now), last: last ? { status: last.status, sent_at: last.sent_at, created_at: last.created_at, dry_run: last.dry_run } : null }]; })) as Record<EmailKind, { skip_reason: string | null; last: { status: string; sent_at: string | null; created_at: string; dry_run: boolean } | null }>,
        };
      }),
    };
  });

export const previewEmails = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => kindInput.parse(data))
  .handler(async ({ data }) => {
    const plan = await emailPlan(data.key, data.kind);
    const { error: deleteError } = await plan.db.from("email_outbox").delete().eq("event_id", plan.event.id).eq("kind", data.kind).eq("dry_run", true);
    if (deleteError) throw new Error("Could not replace previous previews.");
    const { passQR } = await import("./guest-emails.server");
    const rendered = await Promise.all(plan.rows.map(async row => ({ id: row.guest.id, name: row.guest.name, email: maskEmail(row.guest.email), ...row.email, skip_reason: row.reason,
      ...(data.kind === "pass" && row.guest.checkin_token ? { qr: `data:image/png;base64,${await passQR(row.guest.checkin_token)}` } : {}) })));
    for (let offset = 0; offset < plan.rows.length; offset += 200) {
      const { error } = await plan.db.from("email_outbox").insert(plan.rows.slice(offset, offset + 200).map(row => ({ event_id: plan.event.id, guest_id: row.guest.id, kind: data.kind, to_address: row.guest.email, subject: row.email.subject, body_text: row.email.body_text, body_html: row.email.body_html, dry_run: true, status: row.reason ? "skipped" : "preview", skip_reason: row.reason, scheduled_for: row.dates[data.kind] })));
      if (error) throw new Error("Could not save the email previews.");
    }
    return { eligible: plan.rows.filter(r => !r.reason).length, previewed: rendered.length, sent: 0, emails: rendered, skipped: rendered.filter(r => r.skip_reason).map(r => ({ name: r.name, email: r.email, reason: r.skip_reason })) };
  });

export const sendTestToMe = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => kindInput.parse(data))
  .handler(async ({ data }) => {
    const { requireEmailScope, loadConnection, deliverEmail, guestEmailData } = await import("./guest-emails.server");
    const scope = await requireEmailScope(data.key);
    const connection = await loadConnection(scope.db, scope.event.id);
    if (isTestAddress(connection.from_address)) throw new Error("Cannot send to a test address.");
    const { guests } = await guestEmailData(scope.db, scope.event.id);
    const guest = guests.find(g => data.kind !== "pass" || g.checkin_token);
    if (!guest) throw new Error("No guest is available for this example.");
    const email = buildEmail(data.kind, scope.event, guest, connection.from_name);
    await deliverEmail(scope.db, scope.event.id, { ...email, subject: `Test: ${email.subject}` }, connection.from_address, data.kind === "pass" ? guest.checkin_token ?? undefined : undefined);
    return { sent: true, address: connection.from_address };
  });

export const sendKind = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => kindInput.parse(data))
  .handler(async ({ data }) => {
    const plan = await emailPlan(data.key, data.kind);
    if (!plan.connection) throw new Error("Connect an inbox first.");
    const { deliverEmail } = await import("./guest-emails.server");
    const counts = { sent: 0, skipped: 0, failed: 0 };
    let lastAttempt = 0;
    for (const row of plan.rows) {
      // The unique partial index claims each guest/kind before any provider call.
      // Failed attempts stay recorded, avoiding duplicate sends after an ambiguous network response.
      const { data: claimed, error } = await plan.db.from("email_outbox").insert({ event_id: plan.event.id, guest_id: row.guest.id, kind: data.kind, to_address: row.guest.email, subject: row.email.subject, body_text: row.email.body_text, body_html: row.email.body_html, dry_run: false, status: "skipped", skip_reason: row.reason ?? "send in progress", scheduled_for: row.dates[data.kind], provider: plan.connection.provider }).select("id").single();
      if (error?.code === "23505") { counts.skipped++; continue; }
      if (error || !claimed) throw new Error("Could not record the email. Sending stopped to avoid duplicates.");
      if (row.reason) { counts.skipped++; continue; }
      const delay = Math.max(0, 1000 - (Date.now() - lastAttempt));
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      lastAttempt = Date.now();
      try {
        const delivered = await deliverEmail(plan.db, plan.event.id, row.email, row.guest.email, data.kind === "pass" ? row.guest.checkin_token ?? undefined : undefined);
        const { error: saveError } = await plan.db.from("email_outbox").update({ status: "sent", sent_at: new Date().toISOString(), skip_reason: null, provider: delivered.provider, provider_message_id: delivered.messageId }).eq("id", claimed.id).eq("event_id", plan.event.id);
        if (saveError) throw new Error("Sent, but the delivery record could not be updated. Do not resend.");
        counts.sent++;
      } catch (error) {
        // Only locally constructed errors are persisted, never provider payloads or tokens.
        const { error: recordError } = await plan.db.from("email_outbox").update({ status: "failed", skip_reason: null, error: error instanceof Error ? error.message : "The email could not be sent." }).eq("id", claimed.id).eq("event_id", plan.event.id);
        if (recordError) throw new Error("Could not record the delivery result. Sending stopped.");
        counts.failed++;
      }
    }
    return counts;
  });

export const disconnect = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => keyInput.parse(data))
  .handler(async ({ data }) => {
    const { requireEmailScope, disconnectMailbox } = await import("./guest-emails.server");
    const scope = await requireEmailScope(data.key);
    return disconnectMailbox(scope.db, scope.event.id);
  });

export const copyInvites = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => keyInput.parse(data))
  .handler(async ({ data }) => {
    const { requireEmailScope, guestEmailData, connectionStatus } = await import("./guest-emails.server");
    const scope = await requireEmailScope(data.key);
    const [{ guests }, connection] = await Promise.all([guestEmailData(scope.db, scope.event.id), connectionStatus(scope.db, scope.event.id)]);
    // Full addresses are returned only for this explicit capability-authorised export.
    return guests.map(g => ({ id: g.id, name: g.name, email: g.email, link: inviteLink(g.invite_code, PUBLIC_ORIGIN), message: buildEmail("invite", scope.event, g, connection?.from_name ?? "Your organiser").body_text }));
  });