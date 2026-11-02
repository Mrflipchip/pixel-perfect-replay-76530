import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { OpsDashboard } from "@/components/ops/OpsDashboard";
import { SAMPLE_EVENT, applyFacts, type Event } from "@/lib/event";
import { loadFacts } from "@/lib/event-store";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Ops dashboard · Talk to your event" },
      { name: "description", content: "Your private event ops dashboard: money, venue, sponsors, volunteers, programme and approvals." },
      { property: "og:title", content: "Ops dashboard · Talk to your event" },
      { property: "og:description", content: "Your private event ops dashboard with approvals before anything goes out." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const [event, setEvent] = useState<Event>(SAMPLE_EVENT);
  useEffect(() => setEvent((e) => applyFacts(e, loadFacts())), []);
  return <OpsDashboard event={event} setEvent={setEvent} />;
}
