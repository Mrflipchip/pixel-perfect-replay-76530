# Build state (1 December 2026)

## Stack
TanStack Start, React, Tailwind v4, shadcn/ui, framer motion. Backend is Lovable Cloud (Supabase: database, auth, secrets). Pushes to GitHub `main` sync into the Lovable project Rippleio without spending Lovable credits; the Lovable editor itself needs credits.

## Branches
- `main`: what Julian has seen and approved. Event home, tailored onboarding, Crew panel, Programme page, onboarding info icons and Treg wiring went on main on 30 November.
- `claude/project-thread-dwdtuc` (this work): contains main plus three commits waiting for his yes:
  - `07509c7` restyle the older pages (emails, door, crew, venues, sign in) to the quiet look.
  - `2615828` redesign Find a venue to match event home.
  - `c022c55` open Find a venue, Email centre, Door scanner and the crew sign up link from event home.
  - `ac6826e` layout choice before event home (tabs on the left, tabs across the top or the bar at the bottom, kept, changeable in Settings) and the event colour saved and shown at the top of every page (`PageBanner`), with links back to the event on Email centre and Door scanner.
  - Later commits: tabs on the left at every width, profile at the foot of the side tabs, the mango wordmark and the event colour that can be any colour or match the poster. All need his yes.
  Main can fast forward to it. Do not merge until Julian says yes. His open question covers the first three commits only; the layout and colour work needs its own yes.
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
1. Put the restyled pages, the new Find a venue and the event home links on `main`?
2. Keep the grey quiet look or move to Mangooo cream and mango?
3. WhatsApp: a teammate (Sayry or Anuska) makes the Meta app, or use Twilio instead?
4. Switch the onboarding model by hand? (Currently "Not now".)

## Next up
- People page on real guests (it still shows sample guests).
- Money page (budget and spend as one home card and a full page).
- WhatsApp messaging once the Meta account question is settled.
- Venue photos need a source (Foursquare Places is the candidate).
- Matchmaking as an organiser tool: the organiser builds matching for their own attendees and guests (see product.md). Not started.
- Master dashboard for the Mangooo team: numbers from organisers and guests in one internal view (see product.md). Not started.

## Built but not yet live
Guest emails through the organiser's inbox, venue search and booking, Eventbrite import, onboarding import and the QR door are in the code and on main, but need their secrets and setup in Lovable Cloud to run for real. Without them they show labelled samples or a setup needed page.
