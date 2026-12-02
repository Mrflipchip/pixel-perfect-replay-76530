# Design system: the quiet look

Julian's verdict on the old style: "you're still using the really, really like colourful and poppy ui style, which still looks like ai slop". The answer is a restrained, Linear and Arc style look: greys, hairlines, one accent, small type, careful motion. All of it lives in `src/styles.css` under the `.quiet` class, so his older organiser screens stay untouched.

His rules on the design system PDF (named "Evelogy" at the time): "anything that we already disagreed with, disregard it" (so no tables, no AI wording) and "for now, focus on the ui design, not the colours".

## Layout rules
- **Layout is the organiser's choice.** Before event home first opens they pick one of three: tabs on the left (a sidebar on wide screens, a row across the top on phones), tabs across the top, or the bar at the bottom (`LayoutChoice.tsx`, rules in `src/lib/home-layout.ts`). Full pages still open from a home card, the toolbar search or the talk bar.
- **Wordmark.** The crayon mango from the brand kit beside lowercase "mangooo" in Fraunces 600 (`src/components/brand/Wordmark.tsx`, icon in `src/assets/mangooo-icon.png`). It sits at the top of the left tabs, above the event name in the other layouts, on sign in and on My events. Swap the icon when the drawn logo is ready.
- **Event colour everywhere.** The organiser picks one of the offered colours, any colour, or "Match your poster" (a poster picture is read in the browser and its main colours drive the countdown; a poster added to Files, or the cover of a Luma or Eventbrite event brought in during onboarding, does this by itself until a colour is picked by hand). It is saved (`src/lib/event-colour.ts`) and set as `--eh` on every page; standalone pages open with `PageBanner`, the same moving gradient as the countdown.
- **No tables** in organiser screens. Use rows and cards.
- Full pages (Sponsors, Programme, Crew, Guests, Files) open as dialogs over event home, animated with framer motion. Header: `border-b px-5 py-3.5` with the title and a close X.
- Standalone pages (Find a venue, Email centre, Door scanner, Crew) use the same header and the `.quiet` root.
- The account menu sits small in the bottom left corner, like Notion's.
- The bottom talk bar merges the old notch toolbar. Press "/" for card answers ("bring up my agenda" and so on).

## Tokens (in `.quiet`, `src/styles.css`)
- Root: add `className="quiet"` (and `quiet dim` for dark mode) on the page wrapper.
- `--radius: 0.5rem`. Base font size 14px, letter spacing -0.006em, text in Arimo and main headings in Bricolage Grotesque (self hosted in `public/fonts`). The wordmark alone uses Fraunces.
- Greys from oklch(1 0 0) page to oklch(0.21 0 0) text; muted text oklch(0.54 0 0); hairline border oklch(0.915 0 0).
- One accent: indigo, `--primary` oklch(0.51 0.15 272). Use it sparingly. Most "primary" actions are the black `rim` button, not indigo, so avoid `bg-primary` and `text-primary` for ordinary buttons.
- Dark mode `.quiet.dim`: near black page oklch(0.205 0 0), raised grey surfaces, the accent lifted to oklch(0.62 0.16 272).

## Pieces
- **Surface:** the `surface` utility gives a raised card with a soft shadow ring instead of a border (`--shadow-border`); `surface-hover` deepens the ring on hover.
- **Buttons:** `rim` is the black button with a metal edge (main action). `rim-pale` is the pale one (second action, or a done state such as "On your shortlist"). Both shrink to 0.96 when pressed.
- **Chips:** `rounded-md border px-3 py-1.5`.
- **Selected state:** `shadow-[0_0_0_1.5px_var(--foreground)]`, a crisp dark ring.
- **Icons:** Lucide at stroke 1.5, stroke 2 next to medium or semibold text (handled by CSS).
- **Type:** page title 26px semibold, tracking -0.03em. Section titles `text-sm font-semibold`. Secondary text 13px muted.
- **Motion:** ease out `[0.23, 1, 0.32, 1]` (`EASE_OUT`), short durations (160 to 320 ms), a small spring on button release. Respect reduced motion.
- **Focus:** always visible, 2px ring.
- Event home countdown has a moving gradient (Paper Shaders). Cards on hover use `glow-card` and `glow-text`.

## Open question: brand colours
The Mangooo brand kit says cream and mango and "never grey":
- Cream #FDF7F1, yellow #FFD23F, orange #FF7A1A, dark brown #2A0E05, #622A12, green #3DBE5A, red #841918.
- Gradient #FFD23F 0% to #FFA412 32%.

The app today is the grey quiet look, which Julian approved for the main homepage ("we should definitely keep for the main homepage and the app in general"). He has not decided whether to move it to cream and mango. Ask before recolouring anything.

## Reference
UI reference skills (better-ui, frontend-design, emil-design-eng and others) are in the team's project files under `ripple/skills`. Use them as reference for craft, not as rules that override the ones above.
