import { describe, expect, it } from "vitest";
import { APP_NAME, EMAIL_KINDS, buildEmail, buildMime, buildOutlookMessage, eventTimezone, isTestAddress, organiserKeySchema, sendDates, skipReason, utf8Base64, type EmailEvent, type EmailGuest, type EmailHistory } from "./guest-emails";

const event: EmailEvent = { id: "event", name: "Ripple Test Night NYC", event_date: "2026-12-10T23:30:00.000Z", city: "New York", venue: "Test venue, Lower Manhattan", guest_form_closes_at: null };
const guest: EmailGuest = { id: "guest", name: "Maya Chen", email: "maya@realmail.com", invite_code: "TEST01", form_filled: false, checkin_token: "a".repeat(32) };
const history = (kind: string): EmailHistory => ({ guest_id: guest.id, kind, status: "sent", dry_run: false, sent_at: "2026-11-28T12:00:00Z", created_at: "2026-11-28T12:00:00Z" });
describe("guest emails", () => {
  for (const kind of EMAIL_KINDS) it(`${kind} uses the personal link and safe organiser copy`, () => {
    const email = buildEmail(kind, event, guest, "Sam");
    expect(email.body_text).toContain("https://pixel-perfect-replay-76530.lovable.app/join?invite=TEST01");
    expect(email.body_text).toContain("Hi Maya,");
    expect(email.body_text).toContain("Sam");
    expect(email.body_text).toContain("18:30");
    expect(email.body_text.replace(email.link, "")).not.toMatch(/[—–]|\s-\s|\b(AI|algorithms?|automatic matching|assistant|agent|smart)\b/i);
  });
  it("keeps the product name central", () => { expect(APP_NAME).toBe("Talk to your event"); });
  it("escapes guest and event text in HTML", () => {
    expect(buildEmail("invite", { ...event, name: "<script>" }, { ...guest, name: "<img>" }, "Sam").body_html).not.toContain("<script>");
  });
  it("calculates the four send dates and form close in New York", () => {
    expect(sendDates(event, "2026-11-28T12:00:00Z")).toEqual({ invite: "2026-11-28T12:00:00Z", reminder: "2026-12-01T12:00:00.000Z", last_call: "2026-12-06T23:30:00.000Z", closes: "2026-12-07T23:30:00.000Z", pass: "2026-12-08T23:30:00.000Z" });
  });
  it("uses the explicit form close", () => { expect(sendDates({ ...event, guest_form_closes_at: "2026-12-07T20:00:00Z" }, "2026-11-28T12:00:00Z").closes).toBe("2026-12-07T20:00:00Z"); });
  it("preserves local times across daylight saving", () => {
    expect(sendDates({ ...event, event_date: "2026-03-10T22:30:00Z" }, "2026-03-06T23:30:00Z").reminder).toBe("2026-03-09T22:30:00.000Z");
  });
  it("identifies New York and uses a defined fallback", () => { expect(eventTimezone(event)).toBe("America/New_York"); expect(eventTimezone({ ...event, city: null })).toBe("UTC"); });
  it("skips both follow ups for completed profiles before checking test domains", () => {
    for (const kind of ["reminder", "last_call"] as const) expect(skipReason(kind, { ...guest, form_filled: true, email: "maya@example.com" }, [], null, "2026-11-28T12:00:00Z")).toBe("form filled");
  });
  it("never follows up after the form closes", () => {
    for (const kind of ["reminder", "last_call"] as const) expect(skipReason(kind, guest, [history("invite")], "2026-12-07T23:30:00Z", "2026-12-08T00:00:00Z")).toBe("form closed");
  });
  it("allows passes after the form closes", () => { expect(skipReason("pass", guest, [], "2026-12-07T23:30:00Z", "2026-12-08T23:30:00Z")).toBeNull(); });
  it("allows at most two follow ups", () => {
    expect(skipReason("last_call", guest, [history("invite"), history("reminder")], null, "2026-11-28T12:00:00Z")).toBeNull();
    expect(skipReason("last_call", guest, [history("invite"), history("reminder"), history("reminder")], null, "2026-11-28T12:00:00Z")).toBe("follow up limit");
  });
  it("skips an already sent kind but ignores dry runs", () => {
    expect(skipReason("invite", guest, [history("invite")], null, "2026-11-28T12:00:00Z")).toBe("already sent");
    expect(skipReason("invite", guest, [{ ...history("invite"), dry_run: true }], null, "2026-11-28T12:00:00Z")).toBeNull();
  });
  it("requires an invite before a follow up and a token for a pass", () => {
    expect(skipReason("reminder", guest, [], null, "2026-11-28T12:00:00Z")).toBe("invite not sent");
    expect(skipReason("pass", { ...guest, checkin_token: null }, [], null, "2026-11-28T12:00:00Z")).toBe("no pass");
  });
  it("does not offer another send after an ambiguous or failed real attempt", () => {
    expect(skipReason("invite", guest, [{ ...history("invite"), status: "failed", sent_at: null }], null, "2026-11-28T12:00:00Z")).toBe("previous attempt recorded");
  });
  it("blocks every reserved test domain", () => {
    for (const domain of ["example.com", "example.org", "example.net", "app.test", "app.invalid", "app.example", "sub.example.com"]) {
      expect(isTestAddress(`Maya@${domain.toUpperCase()}`)).toBe(true);
      expect(skipReason("invite", { ...guest, email: `maya@${domain}` }, [], null, "2026-11-28T12:00:00Z")).toBe("test address");
    }
    expect(isTestAddress("maya@notexample.com")).toBe(false);
    expect(isTestAddress("maya@example.com.realmail.com")).toBe(false);
  });
  it("creates related MIME with a CID inline QR and UTF8 headers", () => {
    const email = buildEmail("pass", event, guest, "Chloé");
    const mime = buildMime(email, { name: "Chloé", address: "host@realmail.com" }, guest.email, "aGVsbG8=");
    expect(mime).toContain("multipart/related"); expect(mime).toContain("multipart/alternative");
    expect(mime).toContain("Content-ID: <entry-pass>"); expect(mime).toContain('Content-Disposition: inline; filename="entry-pass.png"');
    expect(mime).toContain(`From: =?UTF-8?B?${utf8Base64("Chloé")}?= <host@realmail.com>`);
    expect(email.body_html).toContain('src="cid:entry-pass"');
  });
  it("creates Outlook inline attachments", () => {
    const message = buildOutlookMessage(buildEmail("pass", event, guest, "Sam"), guest.email, "aGVsbG8=");
    expect(message.message.attachments?.[0]).toMatchObject({ isInline: true, contentId: "entry-pass", contentBytes: "aGVsbG8=" });
  });
  it("rejects header injection", () => { expect(() => buildMime(buildEmail("invite", event, guest, "Sam"), { name: "Sam", address: "a@realmail.com" }, "b@realmail.com\r\nBcc: c@realmail.com")).toThrow(); });
  it("validates the event capability", () => { expect(organiserKeySchema.safeParse("a".repeat(32)).success).toBe(true); expect(organiserKeySchema.safeParse("TEST01").success).toBe(false); });
});