import { createFileRoute } from "@tanstack/react-router";
import { DoorScanner, doorQuery } from "@/components/checkin/DoorScanner";

export const Route = createFileRoute("/checkin")({
  validateSearch: (search: Record<string, unknown>): { key?: string } => typeof search["key"] === "string" ? { key: search["key"] } : {},
  loaderDeps: ({ search }) => ({ key: search.key ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(doorQuery(deps.key)),
  head: () => ({ meta: [
    { title: "Door check in" },
    { name: "description", content: "Check guest passes and arrivals at your Ripple event." },
    { property: "og:title", content: "Door check in · Ripple" },
    { property: "og:description", content: "Check guest passes and arrivals at your Ripple event." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: CheckIn,
  pendingComponent: () => <p className="p-6 text-muted-foreground">Loading door list…</p>,
  errorComponent: () => <p role="alert" className="p-6">Could not load the door list. Open the scanner link again to retry.</p>,
});
function CheckIn() {
  const { key } = Route.useSearch();
  return <DoorScanner doorKey={key ?? ""} />;
}