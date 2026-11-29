import { createFileRoute } from "@tanstack/react-router";
import { CrewDesk, crewDeskQuery } from "@/components/crew/CrewDesk";
export const Route = createFileRoute("/crew")({
  validateSearch: (search: Record<string, unknown>): { key?: string } => (typeof search["key"] === "string" ? { key: search["key"] } : {}),
  loaderDeps: ({ search }) => ({ key: search.key ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(crewDeskQuery(deps.key)),
  head: () => ({ meta: [
    { title: "Crew · Talk to your event" },
    { name: "description", content: "Plan roles and shifts, find helpers and brief your crew." },
    { property: "og:title", content: "Crew · Talk to your event" },
    { property: "og:description", content: "Plan roles and shifts, find helpers and brief your crew." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" },
  ] }),
  component: CrewPage,
  pendingComponent: () => <p className="p-8 text-muted-foreground">Loading your crew…</p>,
  errorComponent: () => <p role="alert" className="p-8">Could not load your crew. Open your event link again to retry.</p>,
});
function CrewPage() {
  const search = Route.useSearch();
  return <CrewDesk organiserKey={search.key ?? ""} />;
}
