import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EventHome } from "@/components/home/EventHome";
import { SAMPLE_EVENT, applyFacts, type Event } from "@/lib/event";
import { loadFacts } from "@/lib/event-store";

/** Inter for the interface, Fraunces for event names, Plex Mono for times. Loaded on this page only. */
const FONTS = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500&family=IBM+Plex+Mono:wght@500&family=Inter:wght@400;500;600&display=swap";

/** Test page for the event home idea. Nothing links here, so the dashboard stays as it is. */
export const Route = createFileRoute("/home-preview")({
  head: () => ({
    meta: [
      { title: "Event home preview · Talk to your event" },
      { name: "description", content: "A preview of the event home: what's next, guests and what's in hand." },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "stylesheet", href: FONTS }],
  }),
  component: HomePreviewPage,
});

function HomePreviewPage() {
  const [event, setEvent] = useState<Event>(SAMPLE_EVENT);
  useEffect(() => setEvent((e) => applyFacts(e, loadFacts())), []);
  return <EventHome event={event} />;
}
