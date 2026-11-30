import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { EventHome } from "@/components/home/EventHome";
import { TextYourEvent } from "@/components/home/TextYourEvent";
import { SAMPLE_EVENT, applyFacts, type Event } from "@/lib/event";
import { loadFacts } from "@/lib/event-store";
import { applyLiveEvent } from "@/lib/whatsapp";
import { getTexting, linkWhatsApp, type Texting } from "@/lib/whatsapp.functions";

/**
 * Test page for the event home idea. Nothing links here, so the dashboard stays as it is.
 * With an event's private key (?key=) it also shows texting for that event, and texted changes land live.
 */
export const Route = createFileRoute("/home-preview")({
  validateSearch: (s: Record<string, unknown>) => z.object({ key: z.string().regex(/^[a-f0-9]{32}$/).optional().catch(undefined) }).parse(s),
  head: () => ({
    meta: [
      { title: "Event home preview · Talk to your event" },
      { name: "description", content: "A preview of the event home: what's next, guests and what's in hand." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: HomePreviewPage,
});

function HomePreviewPage() {
  const { key } = Route.useSearch();
  const [sample, setSample] = useState<Event>(SAMPLE_EVENT);
  const [texting, setTexting] = useState<Texting | null>(null);
  useEffect(() => setSample((e) => applyFacts(e, loadFacts())), []);

  const refresh = useCallback(async () => {
    if (!key) return;
    try { setTexting(await getTexting({ data: { key } })); } catch { /* keep what is showing and try again on the next tick */ }
  }, [key]);
  // A confirmed text should show up within a few seconds, so the page checks quietly while it is open.
  useEffect(() => {
    if (!key) return;
    void refresh();
    const t = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 4000);
    return () => clearInterval(t);
  }, [key, refresh]);

  const live = texting?.found && !texting.setupNeeded ? texting : null;
  const event = useMemo(() => (live ? applyLiveEvent(sample, live.event) : sample), [sample, live]);
  const onLink = async (phone: string) => {
    if (!key) return "This link is not valid.";
    const res = await linkWhatsApp({ data: { key, phone } });
    if (!res.ok) return res.message;
    await refresh();
    return null;
  };

  return <EventHome event={event} subtitle={live ? "Your event, with sample guests and plans" : "Sample event"} top={<TextYourEvent texting={key ? texting : null} onLink={key ? onLink : undefined} />} />;
}
