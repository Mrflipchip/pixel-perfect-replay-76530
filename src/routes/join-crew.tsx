import { createFileRoute } from "@tanstack/react-router";
import { CrewSignup, crewSignupQuery } from "@/components/crew/CrewSignup";
export const Route = createFileRoute("/join-crew")({
  validateSearch: (search: Record<string, unknown>): { code?: string } => (typeof search["code"] === "string" ? { code: search["code"] } : {}),
  loaderDeps: ({ search }) => ({ code: search.code ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(crewSignupQuery(deps.code)),
  head: () => ({ meta: [
    { title: "Join the crew · Talk to your event" },
    { name: "description", content: "Pick a role and help out at this event." },
    { property: "og:title", content: "Join the crew" },
    { property: "og:description", content: "Pick a role and help out at this event." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" },
  ] }),
  component: JoinCrewPage,
  pendingComponent: () => <p className="p-8 text-muted-foreground">Loading…</p>,
  errorComponent: () => <p role="alert" className="p-8">Could not load this page. Try the link again.</p>,
});
function JoinCrewPage() {
  const search = Route.useSearch();
  return <CrewSignup code={search.code ?? ""} />;
}
