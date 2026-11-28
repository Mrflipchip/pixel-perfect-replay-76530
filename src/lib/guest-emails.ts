import { z } from "zod";

export const APP_NAME = "Talk to your event";
export const PUBLIC_ORIGIN = "https://pixel-perfect-replay-76530.lovable.app";
export const EMAIL_KINDS = ["invite", "reminder", "last_call", "pass"] as const;
export type EmailKind = typeof EMAIL_KINDS[number];
export type MailProvider = "gmail" | "outlook";
export const organiserKeySchema = z.string().trim().regex(/^[a-f0-9]{32}$/);
export const emailKindSchema = z.enum(EMAIL_KINDS);
export const KIND_LABELS: Record<EmailKind, string> = { invite: "Invite", reminder: "Reminder", last_call: "Last call", pass: "Pass" };
export type EmailEvent = { id: string; name: string; event_date: string | null; venue: string | null; city: string | null; guest_form_closes_at: string | null; timezone?: string };
export type EmailGuest = { id: string; name: string; email: string; invite_code: string; form_filled: boolean; checkin_token: string | null };
export type EmailHistory = { guest_id: string; kind: string; status: string; dry_run: boolean; sent_at: string | null; created_at: string; skip_reason?: string | null };
export type RenderedEmail = { subject: string; body_text: string; body_html: string; link: string };

export function eventTimezone(event: EmailEvent): string {
  if (event.timezone) return event.timezone;
  const city = event.city?.trim().toLowerCase() ?? "";
  if (/new york|nyc|brooklyn|manhattan/.test(city)) return "America/New_York";
  if (city === "london") return "Europe/London";
  if (city === "paris") return "Europe/Paris";
  if (city === "los angeles") return "America/Los_Angeles";
  return "UTC";
}
export function displayEmailDate(value: string | null, timezone: string): string {
  return value ? new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value)) : "a date to be confirmed";
}
// Move calendar days in the event's zone, including across daylight saving changes.
function calendarDays(value: string, days: number, timezone: string): string {
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const parts = (date: Date) => Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
  const utc = (p: Record<string, string>) => Date.UTC(Number(p["year"]), Number(p["month"]) - 1, Number(p["day"]), Number(p["hour"]), Number(p["minute"]), Number(p["second"]));
  const desired = utc(parts(new Date(value))) + days * 86400000;
  let instant = desired;
  for (let i = 0; i < 3; i++) instant += desired - utc(parts(new Date(instant)));
  return new Date(instant).toISOString();
}
export function sendDates(event: EmailEvent, inviteAt: string): Record<EmailKind | "closes", string | null> {
  const zone = eventTimezone(event);
  return { invite: inviteAt, reminder: calendarDays(inviteAt, 3, zone), last_call: event.event_date ? calendarDays(event.event_date, -4, zone) : null, closes: event.guest_form_closes_at ?? (event.event_date ? calendarDays(event.event_date, -3, zone) : null), pass: event.event_date ? calendarDays(event.event_date, -2, zone) : null };
}
export function isTestAddress(address: string): boolean {
  const domain = address.trim().toLowerCase().split("@")[1] ?? "";
  return ["example.com", "example.org", "example.net"].some(d => domain === d || domain.endsWith(`.${d}`)) || /\.(test|invalid|example)$/.test(domain);
}
export function skipReason(kind: EmailKind, guest: EmailGuest, history: EmailHistory[], closes: string | null, now: string): string | null {
  const followUp = kind === "reminder" || kind === "last_call";
  if (followUp && guest.form_filled) return "form filled";
  if (isTestAddress(guest.email)) return "test address";
  if (!z.string().email().safeParse(guest.email).success) return "invalid email";
  const sent = history.filter(h => h.guest_id === guest.id && !h.dry_run && h.status === "sent");
  if (sent.some(h => h.kind === kind)) return "already sent";
  if (history.some(h => h.guest_id === guest.id && h.kind === kind && !h.dry_run)) return "previous attempt recorded";
  if (followUp && sent.filter(h => h.kind === "reminder" || h.kind === "last_call").length >= 2) return "follow up limit";
  if (kind !== "pass" && closes && new Date(now) >= new Date(closes)) return "form closed";
  if (followUp && !sent.some(h => h.kind === "invite")) return "invite not sent";
  if (kind === "pass" && !guest.checkin_token) return "no pass";
  return null;
}
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}
export function inviteLink(code: string, origin = PUBLIC_ORIGIN): string { return `${origin}/join?invite=${encodeURIComponent(code)}`; }
export function buildEmail(kind: EmailKind, event: EmailEvent, guest: EmailGuest, organiser: string, origin = PUBLIC_ORIGIN): RenderedEmail {
  const first = guest.name.trim().split(/\s+/)[0] || "there";
  const link = inviteLink(guest.invite_code, origin);
  const when = displayEmailDate(event.event_date, eventTimezone(event));
  const closes = displayEmailDate(sendDates(event, new Date(0).toISOString()).closes, eventTimezone(event));
  const place = event.venue ?? event.city ?? "a venue to be confirmed";
  const details = `${event.name}\n${when}\n${place}`;
  const content: Record<EmailKind, { subject: string; text: string }> = {
    invite: { subject: `You're invited to ${event.name}`, text: `Hi ${first},\n\nLooking forward to seeing you at ${event.name}. Tell me who you would like to meet so I can help you find the right people.\n\n${link}\n\n${details}` },
    reminder: { subject: `A quick nudge for ${event.name}`, text: `Hi ${first},\n\nA gentle reminder to tell me who you would like to meet at ${event.name}. It only takes a moment.\n\n${link}\n\n${details}` },
    last_call: { subject: `Last call for ${event.name}`, text: `Hi ${first},\n\nThe guest form closes on ${closes}. Tell me who you would like to meet before then.\n\n${link}\n\n${details}` },
    pass: { subject: `Your entry pass for ${event.name}`, text: `Hi ${first},\n\nHere is your entry pass for ${event.name}. Show the QR code at the door, or open your pass using the link below and choose My pass.\n\n${link}\n\n${details}` },
  };
  const body_text = `${content[kind].text}\n\nSee you there,\n${organiser || "Your organiser"}`;
  const body_html = body_text.split("\n\n").map(p => `<p>${escapeHtml(p).replace(/\n/g, "<br>").replace(escapeHtml(link), `<a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`)}</p>`).join("") + (kind === "pass" ? '<p><img src="cid:entry-pass" width="320" height="320" alt="Your entry pass QR code"></p>' : "");
  return { subject: content[kind].subject, body_text, body_html, link };
}
export const utf8Base64 = (value: string) => btoa(Array.from(new TextEncoder().encode(value), b => String.fromCharCode(b)).join(""));
export const base64Url = (value: string) => utf8Base64(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const encodedHeader = (value: string) => `=?UTF-8?B?${utf8Base64(value.replace(/[\r\n]/g, " "))}?=`;
const wrapBase64 = (value: string) => value.match(/.{1,76}/g)?.join("\r\n") ?? "";
export function buildMime(email: RenderedEmail, from: { name: string; address: string }, to: string, qrBase64?: string, boundary = "ripple-message"): string {
  if (!z.string().email().safeParse(from.address).success || !z.string().email().safeParse(to).success || /[\r\n]/.test(to + from.address + boundary)) throw new Error("Invalid email address");
  const alt = `${boundary}-alt`;
  const lines = [`From: ${encodedHeader(from.name || APP_NAME)} <${from.address}>`, `To: ${to}`, `Subject: ${encodedHeader(email.subject)}`, "MIME-Version: 1.0", `Content-Type: multipart/related; boundary="${boundary}"`, "", `--${boundary}`, `Content-Type: multipart/alternative; boundary="${alt}"`, "", `--${alt}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrapBase64(utf8Base64(email.body_text)), `--${alt}`, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrapBase64(utf8Base64(email.body_html)), `--${alt}--`];
  if (qrBase64) lines.push(`--${boundary}`, "Content-Type: image/png", "Content-Transfer-Encoding: base64", "Content-ID: <entry-pass>", 'Content-Disposition: inline; filename="entry-pass.png"', "", wrapBase64(qrBase64));
  return [...lines, `--${boundary}--`, ""].join("\r\n");
}
export function buildOutlookMessage(email: RenderedEmail, to: string, qrBase64?: string) {
  return { message: { subject: email.subject, body: { contentType: "HTML", content: email.body_html }, toRecipients: [{ emailAddress: { address: to } }], ...(qrBase64 ? { attachments: [{ "@odata.type": "#microsoft.graph.fileAttachment", name: "entry-pass.png", contentType: "image/png", isInline: true, contentId: "entry-pass", contentBytes: qrBase64 }] } : {}) }, saveToSentItems: true };
}