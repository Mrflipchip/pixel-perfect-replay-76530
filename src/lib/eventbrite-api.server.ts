import { createServerOnlyFn } from "@tanstack/react-start";

// Groundwork only. No live requests, OAuth routes or token storage yet.
export const eventbriteApiConfig = createServerOnlyFn(() => {
  const clientId = process.env["EVENTBRITE_CLIENT_ID"];
  const clientSecret = process.env["EVENTBRITE_CLIENT_SECRET"];
  return clientId && clientSecret ? { status: "configured" as const, clientId, clientSecret } : { status: "not configured" as const };
});
export const eventbriteAuthoriseUrl = createServerOnlyFn((redirectUri: string): string | null => {
  const config = eventbriteApiConfig();
  if (config.status !== "configured") return null;
  const redirect = new URL(redirectUri);
  if (redirect.protocol !== "https:") throw new Error("Use a secure callback address.");
  const url = new URL("https://www.eventbrite.com/oauth/authorize");
  url.search = new URLSearchParams({ response_type: "code", client_id: config.clientId, redirect_uri: redirect.toString() }).toString();
  return url.toString();
});