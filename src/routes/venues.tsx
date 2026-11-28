import { createFileRoute } from "@tanstack/react-router";
import { VenueSearch, venueScreenQuery } from "@/components/venues/VenueSearch";

export const Route = createFileRoute("/venues")({
  validateSearch: (search: Record<string, unknown>): { event?: string; key?: string } => ({ ...(typeof search["event"] === "string" ? { event: search["event"] } : {}), ...(typeof search["key"] === "string" ? { key: search["key"] } : {}) }),
  loaderDeps: ({ search }) => ({ event: search.event ?? "", key: search.key ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(venueScreenQuery(deps.event, deps.key)),
  head: () => ({ meta: [
    { title: "Find venues · Talk to your event" }, { name: "description", content: "Explore venues, prepare enquiries and keep your event shortlist in one place." },
    { property: "og:title", content: "Find venues · Talk to your event" }, { property: "og:description", content: "Explore venues, prepare enquiries and keep your event shortlist in one place." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" },
  ] }),
  component: VenuesPage,
  pendingComponent: () => <p className="p-8 text-muted-foreground">Loading venues…</p>,
  errorComponent: () => <p role="alert" className="p-8">Could not load venues. Open the event link again to retry.</p>,
});
function VenuesPage() {
  const search = Route.useSearch();
  return <VenueSearch key={`${search.event ?? ""}:${search.key ?? ""}`} eventId={search.event ?? ""} organiserKey={search.key ?? ""} />;
}