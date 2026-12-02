import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EventHome } from "@/components/home/EventHome";
import { useEventPages } from "@/hooks/use-event-pages";
import { applyFacts, type Event } from "@/lib/event";
import { blankEvent } from "@/lib/home-live";
import { loadFacts, loadOnboardingFiles, onboardingFileUrl } from "@/lib/event-store";
import { filesFromOnboarding, type EventFile } from "@/lib/event-home";
import type { Facts } from "@/lib/onboarding.logic";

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
  // A real event starts empty: what onboarding learnt, then the saved event, never sample data.
  const [event, setEvent] = useState<Event>(() => blankEvent());
  const pages = useEventPages();
  const [tailor, setTailor] = useState<{ facts: Facts; files: EventFile[] } | undefined>(undefined);
  useEffect(() => {
    const facts = loadFacts();
    setEvent((e) => { const next = applyFacts(e, facts); return /^\d{4}-\d{2}-\d{2}$/.test(next.date) ? next : { ...next, date: e.date }; });
    // Onboarding answers decide which cards lead; files added there land in the Files card.
    setTailor({ facts, files: filesFromOnboarding(loadOnboardingFiles(), onboardingFileUrl) });
  }, []);
  return <EventHome event={event} tailor={tailor} pages={pages} />;
}
