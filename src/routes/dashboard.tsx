import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EventHome } from "@/components/home/EventHome";
import { SAMPLE_EVENT, applyFacts, type Event } from "@/lib/event";
import { loadFacts } from "@/lib/event-store";

/** The organiser's event home: countdown, what's next, people and what's in hand, with the talk bar at the bottom. */
export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Your event · Ripple" },
      { name: "description", content: "Your event home: what's next, who's coming and what's in hand. Talk to your event to get things done." },
      { property: "og:title", content: "Your event · Ripple" },
      { property: "og:description", content: "Your event home, with everything checked by you before it goes out." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const [event, setEvent] = useState<Event>(SAMPLE_EVENT);
  useEffect(() => setEvent((e) => applyFacts(e, loadFacts())), []);
  return <EventHome event={event} />;
}
