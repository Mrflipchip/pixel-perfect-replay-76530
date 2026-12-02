import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EventHome } from "@/components/home/EventHome";
import { DEMO_EVENT, DEMO_HOME } from "@/lib/demo-event";
import { setMoneySign } from "@/lib/event-home";

/** The made up event used to film the demo. Every guest and crew member on it is invented. Nothing links here. */
export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "Demo event · Talk to your event" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: DemoPage,
});

function DemoPage() {
  // A New York event shows dollars. The sign is set in the browser before the home shows, and put back on the way out.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setMoneySign("$");
    setReady(true);
    return () => setMoneySign("£");
  }, []);
  return ready ? <EventHome event={DEMO_EVENT} demo={DEMO_HOME} /> : <div className="quiet min-h-screen bg-background" />;
}
