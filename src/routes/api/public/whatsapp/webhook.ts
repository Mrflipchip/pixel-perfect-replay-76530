import { createFileRoute } from "@tanstack/react-router";

/** Meta posts organiser texts and Confirm taps here. Every delivery is signature checked before anything is read. */
export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/whatsapp.server")).handleVerify(request),
      POST: async ({ request }) => (await import("@/lib/whatsapp.server")).handleWebhook(request),
    },
  },
});
