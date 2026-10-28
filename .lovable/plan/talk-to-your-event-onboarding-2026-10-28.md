# Talk to your event: onboarding

A card-based flow at `/`: one question at a time on the left, a live event page building itself on the right (stacked on mobile).

## What the user sees
- Opening fork: "Are you planning an event, or already running one?"
- Fixed screens for each question type: fork, choice, multi, text, when (London default timezone), place (In person / Online / Hybrid, then venue and address or link), number (with quick picks), money (free/paid, price, budget), upload (CSV drop area).
- Every card: Back, Continue, "Speak instead" (hidden where the browser lacks speech recognition), and an optional escape button chosen per question ("Still deciding", "No venue yet", "Not sure").
- Progress bar that jumps forward when one answer covers several facts.
- After Continue, the answer appears on the event page straight away; the card shows a quiet loading state.
- Fields marked Open show as "Open" on the event page.
- A simple finish card when done.

## How the next question is chosen
- Lovable Cloud stores each session (facts collected, questions asked).
- Server function `onboarding_answer({ sessionId, kind, answer })` returns `{ question, understood, progress, done }`.
- It uses Claude Haiku 4.5 through Lovable's built-in AI (no Anthropic key). The model name lives in one constant.
- A forced tool call keeps replies structured; anything that fails the check is rejected.
- Model rules follow your brief: pull out every fact, never ask about known facts, never invent, at most 8 questions in your order, short plain British wording, no dashes, banned words filtered, done criteria as written.
- Fallback: if the reply takes over 6 seconds or is invalid, show the next unanswered question from the fixed order (kind, name, when, where, how many, money, help with).

## Design
Warm, editorial look: off-white paper background, deep ink text, one bright accent, serif headings with a clean sans body. Large tappable choice cards.

## Technical details
- Tables: `onboarding_sessions` (id, facts jsonb, asked jsonb, question_count, done). Access only through server functions (anonymous sessions, id kept in the browser).
- `src/lib/onboarding.functions.ts` (createServerFn), `onboarding.server.ts` (prompt, schema with zod, fallback logic, banned word and dash checks).
- Gateway: `/v1/messages` with `anthropic/claude-haiku-4-5`, streamed and accumulated server-side, `tool_choice` forcing the reply tool; 6s client-side race triggers the fallback.
- Tests for fallback order, done rule, Open handling and the banned word filter.
- Verify the brief's test: fork, then the networking sentence typed into the same path speech uses; next question must skip known facts.
