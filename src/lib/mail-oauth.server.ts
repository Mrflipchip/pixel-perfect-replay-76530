import { z } from "zod";
import { PUBLIC_ORIGIN, type MailProvider } from "./guest-emails";
import { callbackURL, emailScope, exchangeTokens, mailConfig, pkceChallenge, providerRequest, providerScopes, randomOAuthValue, storeTokens } from "./guest-emails.server";

const response = (body: string, status: number) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
const redirect = (location: string, cookie?: string) => new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...(cookie ? { "Set-Cookie": cookie } : {}) } });
const cookieName = (provider: MailProvider) => `ripple_mail_${provider}`;
const cookie = (provider: MailProvider, value: string, maxAge: number, secure: boolean) => `${cookieName(provider)}=${value}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
const stateSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export async function startMailOAuth(request: Request, provider: MailProvider): Promise<Response> {
  const url = new URL(request.url);
  const scope = await emailScope(url.searchParams.get("key") ?? "");
  if (!scope) return response("This link is not valid", 403);
  const config = mailConfig(provider);
  if (!config.configured || !config.clientId) return response("Not set up yet", 503);
  const state = randomOAuthValue(); const verifier = randomOAuthValue();
  const { error: cleanupError } = await scope.db.from("mail_oauth_states").delete().eq("event_id", scope.event.id).lt("expires_at", new Date().toISOString());
  if (cleanupError) return response("Could not start the inbox connection. Try again.", 500);
  const { error } = await scope.db.from("mail_oauth_states").insert({ state, event_id: scope.event.id, provider, pkce_verifier: verifier, expires_at: new Date(Date.now() + 600000).toISOString() });
  if (error) return response("Could not start the inbox connection. Try again.", 500);
  const auth = new URL(provider === "gmail" ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
  auth.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: callbackURL(provider), response_type: "code", scope: providerScopes(provider).join(" "), state, code_challenge: await pkceChallenge(verifier), code_challenge_method: "S256", ...(provider === "gmail" ? { access_type: "offline", prompt: "consent" } : { prompt: "select_account" }) }).toString();
  return redirect(auth.toString(), cookie(provider, state, 600, url.protocol === "https:"));
}

export async function finishMailOAuth(request: Request, provider: MailProvider): Promise<Response> {
  const url = new URL(request.url);
  const state = stateSchema.safeParse(url.searchParams.get("state"));
  const browserState = request.headers.get("cookie")?.split(";").map(c => c.trim()).find(c => c.startsWith(`${cookieName(provider)}=`))?.slice(cookieName(provider).length + 1);
  if (!state.success || browserState !== state.data) return response("This inbox connection link has expired. Start again from your email page.", 403);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  // DELETE RETURNING is single use even if two callbacks race.
  const { data: saved, error } = await db.from("mail_oauth_states").delete().eq("state", state.data).eq("provider", provider).gt("expires_at", new Date().toISOString()).select("event_id,pkce_verifier").maybeSingle();
  if (error || !saved) return response("This inbox connection link has expired. Start again from your email page.", 403);
  const { data: event, error: eventError } = await db.from("events").select("organiser_key").eq("id", saved.event_id).single();
  if (eventError || !event) return response("This link is not valid", 403);
  const destination = `${PUBLIC_ORIGIN}/emails?key=${encodeURIComponent(event.organiser_key)}`;
  const clearCookie = cookie(provider, "", 0, url.protocol === "https:");
  if (url.searchParams.has("error")) return redirect(`${destination}&connection=cancelled`, clearCookie);
  const code = z.string().min(1).max(4096).safeParse(url.searchParams.get("code"));
  if (!code.success || !mailConfig(provider).configured) return redirect(`${destination}&connection=failed`, clearCookie);
  try {
    const tokens = await exchangeTokens(provider, { grant_type: "authorization_code", code: code.data, redirect_uri: callbackURL(provider), code_verifier: saved.pkce_verifier });
    const accountResponse = await providerRequest(provider === "gmail" ? "https://openidconnect.googleapis.com/v1/userinfo" : "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName", { headers: { Authorization: `Bearer ${tokens.access_token}` } }, provider === "gmail" ? "Google" : "Microsoft");
    const account = await accountResponse.json() as Record<string, unknown>;
    const address = z.string().email().parse(provider === "gmail" ? account["email"] : account["mail"] || account["userPrincipalName"]);
    const name = provider === "gmail" ? account["name"] : account["displayName"];
    await storeTokens(db, saved.event_id, provider, address, typeof name === "string" ? name.slice(0, 160) : "", tokens);
    return redirect(`${destination}&connection=connected`, clearCookie);
  } catch { return redirect(`${destination}&connection=failed`, clearCookie); }
}