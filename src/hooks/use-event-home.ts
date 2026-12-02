import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getEventHome, saveListingLink } from "@/lib/home.functions";
import { fetchEventPoster } from "@/lib/event-poster.functions";
import { posterPage, type HomeData } from "@/lib/home-live";
import { matchImportedPoster } from "@/hooks/use-event-colour";

const posterKey = (id: string) => `ripple:poster:${id}`;
const ownPosterKey = (id: string) => `ripple:poster-own:${id}`;
const partifulKey = (id: string) => `ripple:partiful:${id}`;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* full or private window */ } };
const ONBOARDING_POSTER = "ripple:poster:onboarding";
/** The cover of the event page pasted in onboarding, kept so event home can show it before the event is saved. */
export function keepOnboardingPoster(dataUrl: string | null) { if (dataUrl && dataUrl.length < 1_500_000) write(ONBOARDING_POSTER, dataUrl); }
// A cover bigger than this is shown but not kept, so it can't crowd out the rest of the app's storage.
const KEEP_BYTES = 1_500_000;

export type EventHomeLive = {
  data: HomeData | null;
  loading: boolean;
  poster: string | null;
  /** True when the poster came from the ticket page rather than one the organiser added. */
  posterFromPage: boolean;
  setOwnPoster: (dataUrl: string | null) => void;
  partiful: string | null;
  setPartiful: (url: string) => void;
  saveLink: (url: string) => Promise<{ platform: "Luma" | "Eventbrite"; url: string }>;
};

/** The saved event's real details for event home, and its poster: the ticket page's cover, or one the organiser added. */
export function useEventHome(eventId: string | null): EventHomeLive {
  const load = useServerFn(getEventHome);
  const save = useServerFn(saveListingLink);
  const fetchPoster = useServerFn(fetchEventPoster);
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(!!eventId);
  const [pagePoster, setPagePoster] = useState<string | null>(null);
  const [own, setOwn] = useState<string | null>(null);
  const [partiful, setPartifulRaw] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) { setLoading(false); setOwn(read(ownPosterKey("draft"))); setPagePoster(read(ONBOARDING_POSTER)); return; }
    setOwn(read(ownPosterKey(eventId)));
    setPartifulRaw(read(partifulKey(eventId)));
    setPagePoster(read(posterKey(eventId)));
    let live = true;
    setLoading(true);
    load({ data: { eventId } })
      .then((d) => { if (live) setData(d); })
      .catch((e) => console.error("event home load failed:", (e as Error).message))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [eventId, load]);

  // The ticket page's cover is fetched once and kept on this device; it also sets the event colour until one is picked by hand.
  const page = posterPage(data?.event ?? null);
  useEffect(() => {
    if (!eventId || !page) return;
    let live = true;
    void fetchPoster({ data: { url: page } }).then(({ dataUrl }) => {
      if (!live || !dataUrl) return;
      setPagePoster(dataUrl);
      write(posterKey(eventId), dataUrl.length < KEEP_BYTES ? dataUrl : null);
      void matchImportedPoster(dataUrl);
    }).catch(() => { /* the made poster stands in */ });
    return () => { live = false; };
  }, [eventId, page, fetchPoster]);

  const setOwnPoster = useCallback((dataUrl: string | null) => {
    setOwn(dataUrl);
    write(ownPosterKey(eventId ?? "draft"), dataUrl && dataUrl.length < KEEP_BYTES ? dataUrl : null);
  }, [eventId]);
  const setPartiful = useCallback((url: string) => { setPartifulRaw(url); if (eventId) write(partifulKey(eventId), url); }, [eventId]);
  const saveLink = useCallback(async (url: string) => {
    if (!eventId) throw new Error("Save your event first");
    const r = await save({ data: { eventId, url } });
    setData((d) => d && { ...d, event: { ...d.event, ...(r.platform === "Luma" ? { lumaUrl: r.url } : { eventbriteId: r.url.split("/e/")[1] ?? d.event.eventbriteId }) } });
    return r;
  }, [eventId, save]);

  return { data, loading, poster: own ?? pagePoster, posterFromPage: !own && !!pagePoster, setOwnPoster, partiful, setPartiful, saveLink };
}
