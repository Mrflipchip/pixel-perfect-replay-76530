import { createFileRoute } from "@tanstack/react-router";
import { EmailCentre, emailCentreQuery } from "@/components/emails/EmailCentre";
export const Route = createFileRoute("/emails")({
  validateSearch: (search: Record<string, unknown>): { key?: string; connection?: string } => ({ ...(typeof search["key"] === "string" ? { key: search["key"] } : {}), ...(typeof search["connection"] === "string" ? { connection: search["connection"] } : {}) }),
  loaderDeps: ({ search }) => ({ key: search.key ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(emailCentreQuery(deps.key)),
  head: () => ({ meta: [
    { title: "Guest emails · Talk to your event" },
    { name: "description", content: "Preview guest invitations and entry passes, then send from your own inbox." },
    { property: "og:title", content: "Guest emails · Talk to your event" },
    { property: "og:description", content: "Preview guest invitations and entry passes, then send from your own inbox." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" },
  ] }),
  component: EmailsPage,
  pendingComponent: () => <p className="p-8 text-muted-foreground">Loading guest emails…</p>,
  errorComponent: () => <p role="alert" className="p-8">Could not load the email centre. Open your event link again to retry.</p>,
});
function EmailsPage() {
  const search = Route.useSearch();
  return <EmailCentre organiserKey={search.key ?? ""} {...(search.connection ? { connectionResult: search.connection } : {})} />;
}