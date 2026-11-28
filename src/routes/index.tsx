import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Talk to your event · Ripple" },
    { name: "description", content: "Plan your event and bring the right people together with Ripple." },
    { property: "og:title", content: "Talk to your event · Ripple" },
    { property: "og:description", content: "Plan your event and bring the right people together with Ripple." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/onboarding" });
  },
});
