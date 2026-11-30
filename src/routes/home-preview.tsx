import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EventHome } from "@/components/home/EventHome";
import { SAMPLE_EVENT, applyFacts, type Event } from "@/lib/event";
import { loadFacts } from "@/lib/event-store";

/** Test page for the event home idea. Nothing links here, so the dashboard stays as it is. */
export const Route = createFileRoute("/home-preview")({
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
  const [event, setEvent] = useState<Event>(SAMPLE_EVENT);
  useEffect(() => setEvent((e) => applyFacts(e, loadFacts())), []);
  return <EventHome event={event} />;
}
