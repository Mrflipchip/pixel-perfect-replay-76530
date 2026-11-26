import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import attCss from "@/components/join/attendee.css?url";

export const Route = createFileRoute("/join")({
  head: () => ({
    meta: [
      { title: "Join · Talk to your event" },
      { name: "description", content: "Enter your event code, set up a quick profile and meet the right people tonight." },
      { property: "og:title", content: "Join · Talk to your event" },
      { property: "og:description", content: "Enter your event code, set up a quick profile and meet the right people tonight." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: attCss }],
  }),
  component: Join,
});

function Join() {
  useEffect(() => {
    void import("@/components/join/attendee-app").then((m) => m.mountAttendee());
  }, []);
  return <section className="att" id="att" aria-label="Attendee app" />;
}
