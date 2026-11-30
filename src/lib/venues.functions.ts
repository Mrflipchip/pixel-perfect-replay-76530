import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { FICTIONAL_SAMPLE_VENUES, FICTIONAL_VENUE_EVENT, filterAndRank, googleKind, googleQuery, missingVenueStorage, priceBand, safeVenueUrl, venueBriefSchema, venueCapabilitySchema, venuePatchSchema, type EventVenue, type Venue, type VenueBrief } from "./venues";

const scopeInput = z.object({ eventId: z.string().uuid(), key: z.string().max(100).default("") });
async function dbClient() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }
async function eventScope(eventId: string, key: string) {
  const valid = venueCapabilitySchema.safeParse(key);
  if (!valid.success) throw new Error("Use this event's private organiser key to save venue details.");
  const db = await dbClient();
  const { data, error } = await db.from("events").select("id").eq("id", eventId).eq("organiser_key", valid.data).maybeSingle();
  if (error || !data) throw new Error("That organiser key does not belong to this event.");
  return db;
}
async function rowScope(id: string, key: string) {
  const valid = venueCapabilitySchema.safeParse(key);
  if (!valid.success) throw new Error("Use this event's private organiser key to save venue details.");
  const db = await dbClient();
  const { data: row, error } = await db.from("event_venue").select("event_id").eq("id", id).maybeSingle();
  if (error || !row) throw new Error("Venue booking not found.");
  await eventScope(row.event_id, valid.data);
  return { db, eventId: row.event_id };
}

function fictionalSamples(brief: VenueBrief, reason: string) {
  return { mode: "sample" as const, reason, venues: filterAndRank(FICTIONAL_SAMPLE_VENUES, brief) };
}
export const getVenueEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ eventId: z.string().max(100).default(""), key: z.string().max(100).default("") }).parse(d))
  .handler(async ({ data }) => {
    let db;
    try { db = await dbClient(); void db.from; }
    catch (error) { if (missingVenueStorage(error)) return { found: true as const, event: FICTIONAL_VENUE_EVENT, canEdit: false as const }; throw error; }
    const validId = z.string().uuid().safeParse(data.eventId);
    if (data.eventId && !validId.success) return { found: false as const };
    let query = db.from("events").select("id,name,event_date,city,capacity");
    if (validId.success) query = query.eq("id", validId.data);
    const { data: event, error } = await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new Error("Could not load the event.");
    if (!event) return { found: false as const };
    let canEdit = false;
    if (data.key) { try { await eventScope(event.id, data.key); canEdit = true; } catch { /* Public browsing remains available, without booking data. */ } }
    return { found: true as const, event, canEdit };
  });

export const searchVenues = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ brief: venueBriefSchema, eventId: z.string().max(100).default(""), key: z.string().max(100).default(""), live: z.boolean().default(true) }).parse(d))
  .handler(async ({ data }) => {
    let db;
    try { db = await dbClient(); void db.from; }
    catch (error) { if (missingVenueStorage(error)) return fictionalSamples(data.brief, "Venue storage is not connected. Showing fictional samples."); throw error; }
    const fallback = async (reason: string | null) => {
      const { data: samples, error } = await db.from("venues").select("*").eq("is_sample", true).eq("source", "sample").order("name");
      return { mode: "sample" as const, reason: error ? "Sample venues could not be loaded. Try again." : reason, venues: filterAndRank(samples ?? [], data.brief) };
    };
    // A capability protects event edits, but billable Maps requests additionally require
    // a verified account session. Never expose a public paid Maps proxy.
    const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
    const gatewayKey = process.env["LOVABLE_API_KEY"];
    if (!data.live) return fallback(null);
    if (!mapsKey || !gatewayKey) return fallback(null);
    try { await eventScope(data.eventId, data.key); } catch { return fallback("Live search needs this event's private organiser access."); }
    const bearer = getRequestHeader("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!bearer) return fallback("Live search also needs organiser account access. Sample venues remain available.");
    const { data: auth, error: authError } = await db.auth.getUser(bearer);
    if (authError || !auth.user) return fallback("Live search also needs organiser account access. Sample venues remain available.");
    const queryText = googleQuery(data.brief);
    const cacheDate = new Date(Date.now() - 86400000).toISOString();
    const { data: cached } = await db.from("venues").select("*").eq("source", "google").eq("search_query", queryText).gte("fetched_at", cacheDate).limit(12);
    if (cached?.length) return { mode: "google" as const, reason: null, venues: filterAndRank(cached, data.brief) };
    const base = "https://connector-gateway.lovable.dev/google_maps";
    const headers = { Authorization: `Bearer ${gatewayKey}`, "X-Connection-Api-Key": mapsKey, "Content-Type": "application/json" };
    type Place = { id: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude?: number; longitude?: number }; priceLevel?: string; photos?: { name?: string; authorAttributions?: { displayName?: string; uri?: string }[] }[]; googleMapsUri?: string; websiteUri?: string; primaryType?: string };
    const googleRequest = async (url: string, init: RequestInit) => {
      const response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(10000) });
      if (response.status === 403) {
        const body = await response.json().catch(() => ({})) as { error?: { details?: { reason?: string }[] } };
        const reason = body.error?.details?.find(d => d.reason)?.reason;
        if (reason === "API_KEY_HTTP_REFERRER_BLOCKED") throw new Error("Google Maps server key is referrer restricted. Its application restrictions must allow server requests.");
        if (reason === "API_KEY_SERVICE_BLOCKED") throw new Error("Google Maps server key does not allow Places API. Add Places API to its allowed APIs.");
        throw new Error("Google Maps denied this search. Check the server key's restrictions.");
      }
      if (!response.ok) throw new Error("Google venue search is unavailable. Showing sample venues.");
      return response;
    };
    try {
      // Purge expired Google content on search; retain stable place IDs and booking references.
      const { error: expireError } = await db.from("venues").update({ name: "Venue details need refreshing", address: null, area: null, lat: null, lng: null, kind: null, price_band: null, photo_url: null, website: null, maps_url: null, photo_attributions: [], search_query: null, fetched_at: null }).eq("source", "google").lt("fetched_at", new Date(Date.now() - 30 * 86400000).toISOString());
      if (expireError) return fallback("Live venue records could not be refreshed. Showing samples.");
      const response = await googleRequest(`${base}/places/v1/places:searchText`, { method: "POST", headers: { ...headers, "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.priceLevel,places.photos,places.googleMapsUri,places.websiteUri,places.primaryType" }, body: JSON.stringify({ textQuery: queryText, pageSize: 12, languageCode: "en", regionCode: "US" }) });
      const body = await response.json() as { places?: Place[] };
      const results: Venue[] = [];
      const uniquePlaces = [...new Map((body.places ?? []).filter(p => typeof p.id === "string" && p.id.length < 255).map(p => [p.id, p])).values()].slice(0, 12);
      for (const place of uniquePlaces) {
        const name = place.displayName?.text?.slice(0, 300);
        if (!name) continue;
        let photoUrl: string | null = null;
        const photo = place.photos?.[0];
        if (photo?.name && /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(photo.name)) {
          try { const photoResponse = await googleRequest(`${base}/places/v1/${photo.name}/media?maxWidthPx=640&skipHttpRedirect=true`, { headers }); const media = await photoResponse.json() as { photoUri?: string }; photoUrl = safeVenueUrl(media.photoUri ?? null); }
          catch { /* Photos are optional; keep the venue usable without one. */ }
        }
        const { data: saved, error } = await db.from("venues").upsert({ name, address: place.formattedAddress ?? null, area: data.brief.area, lat: place.location?.latitude ?? null, lng: place.location?.longitude ?? null, kind: googleKind(place.primaryType, name), price_band: priceBand(place.priceLevel), photo_url: photoUrl, photo_attributions: (photo?.authorAttributions ?? []).map(a => ({ name: a.displayName ?? "", url: safeVenueUrl(a.uri ?? null) })), website: safeVenueUrl(place.websiteUri ?? null), maps_url: safeVenueUrl(place.googleMapsUri ?? null), google_place_id: place.id, source: "google", is_sample: false, search_query: queryText, fetched_at: new Date().toISOString() }, { onConflict: "google_place_id" }).select("*").single();
        if (error) throw new Error("Could not save live venue results. Showing sample venues.");
        results.push(saved);
      }
      return { mode: "google" as const, reason: null, venues: filterAndRank(results, data.brief) };
    } catch (error) {
      return fallback(error instanceof Error && error.message.startsWith("Google") ? error.message : "Live search is unavailable. Showing sample venues.");
    }
  });

export const listEventVenues = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => scopeInput.parse(d))
  .handler(async ({ data }): Promise<EventVenue[]> => {
    const db = await eventScope(data.eventId, data.key);
    const { data: rows, error } = await db.from("event_venue").select("*,venue:venues(*)").eq("event_id", data.eventId).order("created_at");
    if (error) throw new Error("Could not load your venues.");
    // Do not render expired Google location data from a stored shortlist.
    return (rows ?? []).filter((r): r is typeof r & { venue: Venue } => r.venue !== null).map(r => {
      if (r.venue.source !== "google" || (r.venue.fetched_at && Date.now() - +new Date(r.venue.fetched_at) <= 30 * 86400000)) return r;
      return { ...r, venue: { ...r.venue, name: "Venue details need refreshing", address: null, area: null, lat: null, lng: null, photo_url: null, website: null, maps_url: null, photo_attributions: [] } };
    });
  });
export const addToEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => scopeInput.extend({ venueId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const db = await eventScope(data.eventId, data.key);
    const { data: existing, error: readError } = await db.from("event_venue").select("id").eq("event_id", data.eventId).eq("venue_id", data.venueId).maybeSingle();
    if (readError) throw new Error("Could not add this venue.");
    if (existing) return existing;
    const { data: added, error } = await db.from("event_venue").insert({ event_id: data.eventId, venue_id: data.venueId }).select("id").single();
    if (error?.code === "23505") { const { data: raced } = await db.from("event_venue").select("id").eq("event_id", data.eventId).eq("venue_id", data.venueId).single(); if (raced) return raced; }
    if (error || !added) throw new Error("Could not add this venue."); return added;
  });
export const updateEventVenue = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), key: z.string().max(100), patch: venuePatchSchema }).parse(d))
  .handler(async ({ data }) => {
    const { db, eventId } = await rowScope(data.id, data.key);
    const patch = Object.fromEntries(Object.entries(data.patch).filter(([,v]) => v !== undefined)) as Database["public"]["Tables"]["event_venue"]["Update"];
    if (patch.contact_email === "") patch.contact_email = null;
    if (data.patch.status === "enquired") patch.enquired_at = new Date().toISOString();
    const { data: saved, error } = await db.from("event_venue").update(patch).eq("id", data.id).eq("event_id", eventId).select("id").single();
    if (error || !saved) throw new Error("Could not save venue details."); return saved;
  });
export const removeFromEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), key: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => {
    const { db, eventId } = await rowScope(data.id, data.key);
    const { error } = await db.from("event_venue").delete().eq("id", data.id).eq("event_id", eventId);
    if (error) throw new Error("Could not remove the venue."); return { removed: true };
  });