# Avatar in the chat header

Replace the small white dot at the top of the black chat box with a small animated character that reacts to what is happening.

## What you will see
- A 40px character next to "Talk to your event", top of the chat box (desktop and phone sheet).
- It hops when a new question appears, looks busy while the next question is being worked out, and dozes off once everything is done.
- Kept black and white to match the rest of the page (greyscale if the character comes in colour).
- With reduced motion turned on, it stays still.
- Before it loads, the current white dot shows in its place, so nothing jumps.

## Steps
1. Install the `bot-avatars` package.
2. Make a small avatar wrapper that only loads in the browser (it draws on a canvas), with the dot as fallback.
3. In the chat header, swap the dot for the wrapper and pass its state: busy while loading, asleep when done, normal otherwise; bump it on each new question.
4. Check it in the preview at desktop and phone size, including the loading and finished states, and make sure the page still loads without errors.

## Technical details
- `src/components/onboarding/EventAvatar.tsx`: `React.lazy(() => import("bot-avatars"))` inside `<ClientOnly fallback={dot}>` + `Suspense`, so the canvas library never runs during server rendering.
- State mapping in `ChatPanel.tsx`: `loading ? "working" : question === null ? "sleeping" : "idle"`; keyed on `lastQ.id` to retrigger the hop.
- Colour: use the package's monochrome/plastic option if available, otherwise `grayscale` filter on the wrapper, keeping the black and white rule.
- No server, database or question logic changes. Existing tests still run.
