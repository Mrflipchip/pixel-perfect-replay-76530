# Mangooo

This repo is the Mangooo app. The Lovable project is still called Rippleio, and the code and tables still say Ripple in places. Claude Code loads this file and the files it imports below, so a new session starts with the whole plan.

@AGENTS.md
@docs/mangooo/product.md
@docs/mangooo/design-system.md
@docs/mangooo/build-state.md

## How Julian works (follow these)

- New UI goes on a side branch and a preview first. It goes on `main` only after Julian has seen it and said yes. His words: "dont put it on any main, cuz I haven;t see it yet". A bare "yes" answers only the question just before it.
- Bug fixes and needed changes to the existing app can go straight in without asking.
- Never create a new Lovable project, and never change his organiser side unless he asks. Pushing to `main` syncs into his Lovable project, so keep `main` working.
- Post a short update at each milestone and always report a finished result. He likes plain explanations of technical terms and bullet summaries.
- Never use the line "Talk to your event" anywhere (dropped 2 Dec). Call the talk bar "Ask Mangooo".
- Writing: British English, no dashes as punctuation (no em dashes, no hyphens used as dashes), plain direct words. Never the words AI, assistant, bot, chatbot, smart or magic in product copy.
- Never commit secrets, tokens or keys. Secrets live in Lovable Cloud (Project settings, Secrets). Only their names appear in code.
- Use Treg for people and company enrichment, Firecrawl as backup. Not Apollo.

## Checks before every push

```
npx tsc --noEmit -p .
npx vitest run
npx vite build
```

Keep business rules in pure tested modules in `src/lib/` (see AGENTS.md), and components thin.
