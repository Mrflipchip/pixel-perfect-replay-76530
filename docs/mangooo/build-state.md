# Build state (1 December 2026)

## Stack
TanStack Start, React, Tailwind v4, shadcn/ui, framer motion. Backend is Lovable Cloud (Supabase: database, auth, secrets). Pushes to GitHub `main` sync into the Lovable project Rippleio without spending Lovable credits; the Lovable editor itself needs credits.

## Branches
- `main`: what Julian has seen and approved. Event home, tailored onboarding, Crew panel, Programme page, onboarding info icons and Treg wiring went on main on 30 November.
- `claude/project-thread-dwdtuc`: merged into `main` on 2 December on Julian's yes ("lets upload this to the main branch"). That brought the restyled older pages, the new Find a venue, the event home links, the layout choice, the event colour (any colour, or matched to a poster or to an imported Luma or Eventbrite cover) and the mango wordmark onto main.
- `claude/project-thread-pium11`: WhatsApp messaging for organisers. Separate yes. Blocked on a Meta business account.

## Routes (`src/routes`)
- `/` redirects to `/onboarding`.
- `/onboarding`: tailored onboarding chat (`ChatPanel`).
- `/dashboard`: event home for the signed in organiser's next event (falls back to the sample event).
- `/events`: My events. `/signin`.
- `/venues?event&key`: Find a venue. `/emails?key`: Email centre. `/checkin?key`: Door scanner. `/crew?key`: Crew for the organiser.
- `/join`: guest profile. `/join-crew?code`: crew sign up. `/shift?t`: a helper's own shift page.
- `/home-preview`: event home on sample data, used for previews.

## Key files
- Event home: `src/components/home/EventHome.tsx`, with `CrewSheet`, `GuestSheet`, `SponsorsSheet`, `ProgrammeSheet`, `FilesCard`, `VenueCard`, `TalkCards`, `AccountSheet`, `NotchToolbar`.
- Links from home to the event's pages: `src/lib/event-pages.ts` (pure, tested) and `src/hooks/use-event-pages.ts`.
- Business rules, all pure and tested in `src/lib/`: `event.ts`, `event-home.ts`, `onboarding.logic.ts`, `luma-import.ts`, `eventbrite-import.ts`, `checkin.ts`, `guest-emails.ts`, `venues.ts`, `volunteers.ts` (Crew), `treg-enrich.ts`, `organiser.ts`.
- Server functions sit beside them as `*.functions.ts` and `*.server.ts`.

## Secrets (names only; values live in Lovable Cloud Secrets)
`LOVABLE_API_KEY`, `TREG_TOKEN`, `VITE_MAPBOX_TOKEN`, `GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_BROWSER_KEY`, `MAIL_TOKEN_KEY`, `EVENTBRITE_CLIENT_ID`, `EVENTBRITE_CLIENT_SECRET`. Never write a value into the repo, a commit or a chat.

## Onboarding model
`ONBOARDING_MODEL` in `src/lib/onboarding.server.ts` is `anthropic/claude-haiku-4-5`, called through the Lovable gateway with a forced tool and a scripted fallback. Lovable reroutes Haiku 4.5 to Haiku 5.5 after 2 December, so the demo keeps working. Julian said "Not now" to switching it by hand; a one line patch sits in the team's project files (`ripple/onboarding-haiku-5-5.patch`).

## Open decisions (Julian's call)
1. Keep the grey quiet look or move to Mangooo cream and mango?
2. WhatsApp: a teammate (Sayry or Anuska) makes the Meta app, or use Twilio instead?
3. Switch the onboarding model by hand? (Currently "Not now".)

## Next up
- Money page (budget and spend as one home card and a full page).
- WhatsApp messaging once the Meta account question is settled.
- Venue photos need a source (Foursquare Places is the candidate).
- Matchmaking as an organiser tool: the organiser builds matching for their own attendees and guests (see product.md). Not started.
- Master dashboard for the Mangooo team: numbers from organisers and guests in one internal view (see product.md). Not started.

## Done since
- Event home has no sample data on a real event: real guest counts, ticket page links, crew, venues, mail and connections, empty states where nothing is set yet, and a poster beside the countdown (ticket page cover, the organiser's own picture, or a made one). The guest page lost its demo attendees and demo code (2 December).
- People shows the event's real guests (CSV, Luma or Eventbrite imports) and fills in role and company from registration answers, then Treg by LinkedIn link or work email (2 December).

## Built but not yet live
Guest emails through the organiser's inbox, venue search and booking, Eventbrite import, onboarding import and the QR door are in the code and on main, but need their secrets and setup in Lovable Cloud to run for real. Without them they show labelled samples or a setup needed page.
