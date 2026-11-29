import { createFileRoute } from "@tanstack/react-router";
import { MyEvents } from "@/components/organiser/MyEvents";

export const Route = createFileRoute("/events")({
  head: () => ({ meta: [{ title: "Your events · Ripple" }, { name: "description", content: "Every event you run on Ripple, in one place." }, { name: "robots", content: "noindex" }] }),
  component: MyEvents,
});
