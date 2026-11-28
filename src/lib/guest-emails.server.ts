import QRCode from "qrcode";
import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { base64Url, buildMime, buildOutlookMessage, eventTimezone, organiserKeySchema, PUBLIC_ORIGIN, type EmailEvent, type EmailGuest, type EmailHistory, type MailProvider, type RenderedEmail } from "./guest-emails";

type DB = SupabaseClient<Database>;
type Connection = Database["public"]["Tables"]["mail_connections"]["Row"];
export function mailConfig(provider: MailProvider) {
  const google = provider === "gmail";
  const clientId = process.env[google ? "GOOGLE_OAUTH_CLIENT_ID" : "MICROSOFT_OAUTH_CLIENT_ID"];
  const clientSecret = process.env[google ? "GOOGLE_OAUTH_CLIENT_SECRET" : "MICROSOFT_OAUTH_CLIENT_SECRET"];
  const encryptionKey = process.env["MAIL_TOKEN_KEY"];
  return { clientId, clientSecret, encryptionKey, configured: Boolean(clientId && clientSecret && encryptionKey && encryptionKey.length >= 32) };
}
export async function emailScope(key: string) {
  const valid = organiserKeySchema.safeParse(key);
  if (!valid.success) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("events").select("id,name,event_date,venue,city,guest_form_closes_at").eq("organiser_key", valid.data).maybeSingle();
  if (error) throw new Error("Could not load the email centre.");
  return data ? { db: supabaseAdmin, event: { ...data, timezone: eventTimezone(data) } } : null;
}
export async function requireEmailScope(key: string) { const scope = await emailScope(key); if (!scope) throw new Error("This link is not valid"); return scope; }
export async function guestEmailData(db: DB, eventId: string) {
  const guests: EmailGuest[] = [];
  const history: EmailHistory[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("guests").select("id,name,email,invite_code,form_filled,checkin_token").eq("event_id", eventId).order("id").range(offset, offset + 999);
    if (error) throw new Error("Could not load guests.");
    guests.push(...(data ?? [])); if (!data || data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("email_outbox").select("guest_id,kind,status,dry_run,sent_at,created_at,skip_reason").eq("event_id", eventId).order("created_at", { ascending: false }).order("id").range(offset, offset + 999);
    if (error) throw new Error("Could not load email history.");
    history.push(...(data ?? [])); if (!data || data.length < 1000) break;
  }
  return { guests, history };
}
export async function connectionStatus(db: DB, eventId: string) {
  const { data, error } = await db.from("mail_connections").select("provider,from_address,from_name").eq("event_id", eventId).maybeSingle();
  if (error) throw new Error("Could not load the connected inbox."); return data;
}
export async function loadConnection(db: DB, eventId: string): Promise<Connection> {
  const { data, error } = await db.from("mail_connections").select("*").eq("event_id", eventId).maybeSingle();
  if (error || !data) throw new Error("Connect an inbox first."); return data;
}
const toBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function tokenKey(secret: string) {
  if (secret.length < 32) throw new Error("Inbox connection is not set up yet.");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function encryptMailToken(token: string, secret: string, context: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(context) }, await tokenKey(secret), new TextEncoder().encode(token));
  return `v1.${toBase64(iv)}.${toBase64(new Uint8Array(encrypted))}`;
}
export async function decryptMailToken(value: string, secret: string, context: string): Promise<string> {
  const [version, iv, bytes] = value.split(".");
  if (version !== "v1" || !iv || !bytes) throw new Error("Reconnect your inbox.");
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv), additionalData: new TextEncoder().encode(context) }, await tokenKey(secret), fromBase64(bytes))); }
  catch { throw new Error("Reconnect your inbox."); }
}
export function randomOAuthValue(): string { return toBase64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
export async function pkceChallenge(verifier: string) { return toBase64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
// The public prefix is required for provider callbacks to work without site sign in.
export const callbackURL = (provider: MailProvider) => `${PUBLIC_ORIGIN}/api/public/mail/${provider === "gmail" ? "google" : "microsoft"}/callback`;
export const providerScopes = (provider: MailProvider) => provider === "gmail" ? ["openid", "email", "https://www.googleapis.com/auth/gmail.send"] : ["openid", "email", "offline_access", "User.Read", "Mail.Send"];
const tokenURL = (provider: MailProvider) => provider === "gmail" ? "https://oauth2.googleapis.com/token" : "https://login.microsoftonline.com/common/oauth2/v2.0/token";
// Provider bodies may contain credentials or personal data. Never log or return them.
export async function providerRequest(url: string, init: RequestInit, label: string): Promise<Response> {
  let response: Response;
  try { response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(15000) }); }
  catch { throw new Error(`${label} could not be reached. Try again.`); }
  if (!response.ok) throw new Error(`${label} rejected the request (HTTP ${response.status}). Reconnect your inbox or check your account permissions.`);
  return response;
}
type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number; scope?: string };
export async function exchangeTokens(provider: MailProvider, fields: Record<string, string>): Promise<TokenResponse> {
  const config = mailConfig(provider);
  if (!config.configured || !config.clientId || !config.clientSecret) throw new Error("Not set up yet");
  const response = await providerRequest(tokenURL(provider), { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...fields }) }, provider === "gmail" ? "Google" : "Microsoft");
  const data = await response.json().catch(() => { throw new Error("Reconnect your inbox."); }) as Partial<TokenResponse>;
  if (!data.access_token || typeof data.expires_in !== "number") throw new Error("Reconnect your inbox.");
  return { access_token: data.access_token, expires_in: data.expires_in, ...(data.refresh_token ? { refresh_token: data.refresh_token } : {}), ...(data.scope ? { scope: data.scope } : {}) };
}
export async function storeTokens(db: DB, eventId: string, provider: MailProvider, address: string, name: string, tokens: TokenResponse, previousRefresh = "") {
  const secret = mailConfig(provider).encryptionKey;
  if (!secret) throw new Error("Not set up yet");
  const refresh = tokens.refresh_token ?? previousRefresh;
  if (!refresh) throw new Error("Offline access was not granted. Reconnect your inbox.");
  const [access_token_encrypted, refresh_token_encrypted] = await Promise.all([encryptMailToken(tokens.access_token, secret, `${eventId}:${provider}:access`), encryptMailToken(refresh, secret, `${eventId}:${provider}:refresh`)]);
  const { error } = await db.from("mail_connections").upsert({ event_id: eventId, provider, from_address: address, from_name: name, access_token_encrypted, refresh_token_encrypted, access_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(), scopes: tokens.scope?.split(" ") ?? providerScopes(provider), connected_at: new Date().toISOString() }, { onConflict: "event_id" });
  if (error) throw new Error("Could not save the inbox connection.");
}
async function accessToken(db: DB, connection: Connection) {
  const provider = connection.provider as MailProvider;
  const config = mailConfig(provider);
  if (!config.configured || !config.encryptionKey) throw new Error("Not set up yet");
  if (new Date(connection.access_expires_at).getTime() > Date.now() + 60000) return decryptMailToken(connection.access_token_encrypted, config.encryptionKey, `${connection.event_id}:${provider}:access`);
  const refresh = await decryptMailToken(connection.refresh_token_encrypted, config.encryptionKey, `${connection.event_id}:${provider}:refresh`);
  const tokens = await exchangeTokens(provider, { grant_type: "refresh_token", refresh_token: refresh });
  await storeTokens(db, connection.event_id, provider, connection.from_address, connection.from_name, tokens, refresh);
  return tokens.access_token;
}
export async function passQR(token: string): Promise<string> {
  const url = await QRCode.toDataURL(`RPL1:${token}`, { width: 320, margin: 4, errorCorrectionLevel: "M" });
  const encoded = url.split(",")[1]; if (!encoded) throw new Error("Could not create the entry pass."); return encoded;
}
export async function deliverEmail(db: DB, eventId: string, email: RenderedEmail, to: string, passToken?: string): Promise<{ provider: MailProvider; messageId: string | null }> {
  const connection = await loadConnection(db, eventId);
  const access = await accessToken(db, connection);
  const qr = passToken ? await passQR(passToken) : undefined;
  if (connection.provider === "gmail") {
    const raw = base64Url(buildMime(email, { name: connection.from_name, address: connection.from_address }, to, qr, `ripple-${crypto.randomUUID()}`));
    const response = await providerRequest("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" }, body: JSON.stringify({ raw }) }, "Gmail");
    const result = await response.json().catch(() => { throw new Error("Gmail accepted the request but its response could not be read. Check Sent mail before any further attempt."); }) as { id?: string };
    return { provider: "gmail", messageId: result.id ?? null };
  }
  await providerRequest("https://graph.microsoft.com/v1.0/me/sendMail", { method: "POST", headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" }, body: JSON.stringify(buildOutlookMessage(email, to, qr)) }, "Outlook");
  return { provider: "outlook", messageId: null };
}
export async function disconnectMailbox(db: DB, eventId: string) {
  const connection = await loadConnection(db, eventId);
  const secret = mailConfig(connection.provider as MailProvider).encryptionKey;
  let revoked = connection.provider !== "gmail";
  if (connection.provider === "gmail" && secret) {
    try {
      const refresh = await decryptMailToken(connection.refresh_token_encrypted, secret, `${eventId}:gmail:refresh`);
      await providerRequest("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }) }, "Google"); revoked = true;
    } catch { /* Always delete local tokens, even if Google is unavailable. */ }
  }
  const { error } = await db.from("mail_connections").delete().eq("event_id", eventId);
  if (error) throw new Error("Could not disconnect your inbox.");
  return { disconnected: true, revoked };
}