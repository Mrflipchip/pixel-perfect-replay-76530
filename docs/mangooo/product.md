# Product: what Mangooo is

## Name and line
- Name: **Mangooo** (three o's). No tagline: Julian dropped "Talk to your event" on 2 Dec ("don't ever use the line Talk to Your Event. We're not using that anymore"). Earlier names: Ripple, Evelogy. Code, tables and the Lovable project still say Ripple.
- Brand kit: `mangooo-brand-kit-clean.pdf` (8 pages, in the team's project files, not in this repo). No logo yet; Julian plans it in Trazo.

## Who it is for
Organisers of small events, 25 to 200 guests, who find enterprise event tools too heavy and too expensive. The organiser pays; guests are free. Team Triple 3 (Julian, Sayry, Anuska), Tetr MP501 with Cornell Tech.

## The idea in one breath
Mangooo is the helpful back end for an event. The organiser talks to their event and it does the running: guests, crew, venue, sponsors, programme, messages. "Less running the event, more hosting it."

## Julian's product rules (his words in quotes)
- **No other brands in our copy.** "don't say it's built for Luma or like Eventbrite ... we aren't supposed to be saying other brands in this." Write in the product's own voice. "I think we need much better brand tailoring."
- **Tailored to each organiser.** Onboarding is "tailored for them and for them alone": paste the event link first, ask only for the gaps, answers decide which home cards lead, optional files step. Every onboarding question has an info icon: "don't worry if you haven't planned, we can plan it together".
- **The platform makes things for the organiser.** "I really want the platform to be so tailored towards them that the platform can basically create new things for the organizer." For now this is card answers in the talk bar (press "/").
- **Check in and ticketing.** Luma and Eventbrite "are there for a reason... We only want to be the helpful back end towards that." Ripple's own QR door only shows for events that don't check in on those platforms.
- **Matching is on hold.** "matching should, first of all, come out of the organiser's expense"; "in the end, it is still the attendee who's choosing who to talk to"; "we especially don't want to tell the organiser, hey, an AI is going to be matching your attendees". Don't suggest table matching.
- **Emails go through the organiser's own inbox** via a connector, with a copy link fallback.
- **Messaging matters.** "nobody wants to manage all of this during an event ... lets pin an actual messaging feature to the board." WhatsApp is the main channel. Built on branch `claude/project-thread-pium11`, blocked because Meta blocks Julian's Facebook account (options: a teammate makes the Meta app, or Twilio as backup).
- **Crew** is the word for volunteers everywhere a person reads it ("crew is good"). Crew and People are separate.
- **People:** CRM enrichment, sponsor finding and attendee enrichment "should be synced into one dashboard. Make crew and people different." Style reference: uiarc.dev enrich column.
- **Venue map:** Mapbox, with "a black outline over the chosen venue". Google search results must stay on a Google map (Google's terms).
- **Eventbrite** needs a plugin too, alongside Luma.

## Later (his words "ok lets keep this mind to add")
Server side matching, Luma API sync (needs Luma Plus), Hinge style swipe for guests.

## To do: matchmaking as an organiser tool (1 Dec, his words)
"I need to make the matchmaking an organiser platform side so that they can build it for their attendees and guests." The organiser sets up matching for their own guests; Mangooo never matches people itself and never calls it AI. Not started.

## Dates
- Deck due Tue 1 Dec, 11:59 PM ET. Semifinal demo 2 to 3 Dec (5 minutes). Showcase 10 Dec at Cornell Tech.

## To do: master dashboard for the Mangooo team (1 Dec, his words)
"build a master dashboard for our side so that we can track numbers from the organiser and the guests as well." An internal view for the team, separate from the organiser's event home. Not started.
