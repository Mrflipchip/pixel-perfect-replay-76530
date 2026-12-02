<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Onboarding rules (fallback order, done rule, Open handling, copy checks) live in `src/lib/onboarding.logic.ts` as pure functions with tests; the server function only orchestrates, so rules stay testable.
- The question model is called through the Lovable AI Gateway `/v1/messages` with a forced tool; its id lives only in `ONBOARDING_MODEL` in `src/lib/onboarding.server.ts`.
- `onboarding_sessions` has RLS on with no policies; it is only touched by server functions via the admin client, because sessions are anonymous.
- Onboarding is its own full-page route `/onboarding` (`ChatPanel` only; `/` redirects there); the ops dashboard lives at `/dashboard`. Chat facts pass via sessionStorage (`src/lib/event-store.ts`) so the routes stay independent; chip to field mapping, free text fallback and the closing line live in `onboarding.logic.ts` so both the server and the chat share them.
- Ops dashboard rules (sample event, chat facts override, health, to do list, pending counts) live in `src/lib/event.ts` as pure tested functions; `OpsDashboard` only renders and holds panel state.
- Luma import rules (host check, page parsing, CSV mapping, invite codes) live in `src/lib/luma-import.ts` as pure tested functions; `src/lib/luma.functions.ts` only fetches and writes with the admin client, following redirects by hand so every hop stays on a Luma host.
- Door operations use an event's random capability key and conditional guest updates; pass tokens are separate from profile invite codes so a pass cannot edit a profile. Recent scanner links require authenticated event ownership because publishing a public key list would grant arrival editing to everyone.
- External entry detection is shared in the pure checkin module; invite passes, all door operations and recent scanner lists exclude imported events so platform entry cannot be bypassed.
- Email operations verify the event organiser capability on every call and never list it; guest email rules live in a pure tested module, tokens stay AES-GCM encrypted server-side, and the unique real-send claim prevents concurrent duplicate delivery.
- Mail OAuth callbacks use the public API prefix with cookie-bound PKCE and atomic state consumption because published callbacks must bypass site auth without allowing replay or inbox connection substitution; the requested non-public paths remain compatibility redirects.
- Venue ranking, marketplace links, enquiry drafts and status rules live in pure tested `venues.ts`; booking operations verify the event organiser capability, Places credentials stay server-only behind verified account access and the gateway, and missing setup returns labelled fictional samples.
- Venue Google content retains photo attribution and bounded lookup timestamps; a Google browser key loads the async Google map, `VITE_MAPBOX_TOKEN` loads Mapbox for sample venues only, and the illustrated pin board displays only fictional samples so Google content stays on a Google map.
- Eventbrite CSV and future API attendee mappings share pure tested rules; imports reparse CSV server-side and require the event organiser capability (or a short-lived HttpOnly cookie for a newly created event), because event IDs alone must not authorise guest writes. Keep Luma unchanged.
- Eventbrite OAuth stays disconnected until app registration, credentials, a verified single-use callback and encrypted token storage are implemented; later fetch organisations, their events and attending attendees with continuation paging, with optional order.placed and attendee.updated webhooks.

- Onboarding inline imports share the existing platform import functions; session association requires an event capability held in an HttpOnly import cookie, because a public event ID must not authorise writes. Imported facts remain explicit locked answers in both the session and browser.
- Crew (volunteers in code and tables, "Crew" in every organiser and helper facing word) keeps rota maths, email rules, pasted list parsing and pool matching in pure tested `volunteers.ts`; organiser operations verify the event organiser capability, helpers act only through their own random token, the public sign up code grants nothing beyond applying, pool members' emails stay masked until they confirm, crew emails go from the organiser's own inbox with a copy fallback, and missing crew tables show a setup needed page instead of an error.
- Imported event posters: `src/lib/event-poster.ts` (pure, tested) accepts only Luma or Eventbrite event links, keeps every redirect on the same site and fetches covers only from known cover hosts; `fetchEventPoster` returns the picture as a data address and the browser reads its colours, which become the event colour unless the organiser picked one by hand.
- Any event page link: `src/lib/event-page.ts` (pure, tested) checks the address is public, reads event data, meta tags and the title; `fetchEventPage` follows redirects by hand and refuses private addresses on every hop. A page from another site becomes source "Website" with its details as locked answers; Eventbrite links are read the same way. Guest CSVs accept common column names, and a list with no status column counts everyone as going.
- Fixed list steps (event type, goals, help) always keep their chips through `withChoices` in `onboarding.logic.ts`, even when the question model sends a question without them.
- People on real guests: `src/lib/event-people.ts` (pure, tested) turns an event's guests and their linked profiles into People rows and picks how to look each one up (their LinkedIn link first, then a work email, never free mail). `getEventPeople` and `enrichEventGuests` in `treg.functions.ts` check event ownership, look people up through Treg four at a time and save what is found to a profile linked to the guest, never overwriting what a guest typed. The home page starts lookups by itself for up to 120 guests a visit and remembers who was tried on this device, so a miss isn't paid for twice.
