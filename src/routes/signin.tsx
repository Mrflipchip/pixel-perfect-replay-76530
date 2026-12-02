import { createFileRoute } from "@tanstack/react-router";
import { SignIn } from "@/components/organiser/SignIn";
import { safeNext } from "@/lib/organiser";

export const Route = createFileRoute("/signin")({
  validateSearch: (search: Record<string, unknown>): { next?: string; save?: string } => ({
    ...(typeof search["next"] === "string" ? { next: search["next"] } : {}),
    ...(search["save"] === "1" || search["save"] === 1 ? { save: "1" } : {}),
  }),
  head: () => ({ meta: [{ title: "Sign in · Ripple" }, { name: "description", content: "Sign in to Ripple with an email link." }, { property: "og:title", content: "Sign in · Ripple" }, { property: "og:description", content: "Your event awaits. Sign in with an email link to pick up where you left off." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }, { name: "theme-color", content: "#000000" }] }),
  component: SignInPage,
});

function SignInPage() {
  const search = Route.useSearch();
  return <SignIn next={safeNext(search.next)} saving={search.save === "1"} />;
}
