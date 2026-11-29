import { createFileRoute } from "@tanstack/react-router";
import { CrewShift, crewShiftQuery } from "@/components/crew/CrewShift";
export const Route = createFileRoute("/shift")({
  validateSearch: (search: Record<string, unknown>): { t?: string } => (typeof search["t"] === "string" ? { t: search["t"] } : {}),
  loaderDeps: ({ search }) => ({ t: search.t ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(crewShiftQuery(deps.t)),
  head: () => ({ meta: [
    { title: "Your crew page · Talk to your event" },
    { name: "description", content: "Your role, shift and where to go." },
    { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" },
  ] }),
  component: ShiftPage,
  pendingComponent: () => <p className="p-8 text-muted-foreground">Loading your crew page…</p>,
  errorComponent: () => <p role="alert" className="p-8">Could not load your crew page. Open your link again to retry.</p>,
});
function ShiftPage() {
  const search = Route.useSearch();
  return <CrewShift token={search.t ?? ""} />;
}
