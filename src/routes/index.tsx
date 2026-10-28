import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { QuestionCard } from "@/components/onboarding/QuestionCard";
import { EventPreview } from "@/components/onboarding/EventPreview";
import { onboarding_answer } from "@/lib/onboarding.functions";
import {
  FORK_QUESTION,
  fallbackQuestion,
  markOpen,
  mergeFacts,
  progressOf,
  type AnswerPayload,
  type Draft,
  type Facts,
  type Question,
} from "@/lib/onboarding.logic";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Talk to your event · Set up in a minute" },
      { name: "description", content: "Answer a few short questions and watch your event page build itself." },
      { property: "og:title", content: "Talk to your event" },
      { property: "og:description", content: "Answer a few short questions and watch your event page build itself." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Onboarding,
});

const CLIENT_GUARD_MS = 9000;

function Onboarding() {
  const call = useServerFn(onboarding_answer);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(FORK_QUESTION);
  const [history, setHistory] = useState<Question[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [facts, setFacts] = useState<Facts>({});
  const [progress, setProgress] = useState(0.04);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const factsRef = useRef(facts);
  factsRef.current = facts;

  useEffect(() => {
    call({ data: { sessionId: null, kind: "start" } })
      .then((r) => setSessionId(r.sessionId))
      .catch(() => {});
  }, [call]);

  const advance = (from: Question, next: Question | null, isDone: boolean) => {
    setHistory((h) => [...h, from]);
    setQuestion(next);
    setDone(isDone || !next);
  };

  const answer = async (a: AnswerPayload, draft: Draft) => {
    if (!question || loading) return;
    const q = question;
    setDrafts((d) => ({ ...d, [q.id]: draft }));
    // Show the answer on the event page straight away.
    let optimistic = mergeFacts(factsRef.current, a.fields ?? {});
    if (a.escaped || a.skipped) optimistic = markOpen(optimistic, q.id);
    setFacts(optimistic);
    setHeard(a.fields && Object.keys(a.fields).length ? null : a.escaped || a.skipped ? null : a.text);
    setLoading(true);

    let settled = false;
    const guard = setTimeout(() => {
      if (settled) return;
      settled = true;
      advance(q, fallbackQuestion(factsRef.current), false);
      setLoading(false);
    }, CLIENT_GUARD_MS);

    try {
      const r = await call({
        data: { sessionId, kind: "answer", questionId: q.id, questionText: q.text, answer: a },
      });
      setSessionId(r.sessionId);
      setFacts(r.facts);
      setProgress(r.progress);
      setHeard(null);
      if (settled) return;
      settled = true;
      advance(q, r.question, r.done);
    } catch {
      if (settled) return;
      settled = true;
      const next = fallbackQuestion(optimistic);
      setProgress(progressOf(optimistic, !next));
      advance(q, next, false);
    } finally {
      clearTimeout(guard);
      setLoading(false);
    }
  };

  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setQuestion(prev);
    setDone(false);
  };

  return (
    <main className="min-h-screen bg-background">
      <div
        role="progressbar"
        aria-label="Progress"
        aria-valuenow={Math.round(progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="fixed inset-x-0 top-0 z-10 h-0.5 bg-border"
      >
        <div className="h-full bg-foreground transition-[width] duration-500 ease-out" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      <header className="mx-auto max-w-5xl px-5 pt-8 sm:px-8">
        <span className="text-sm font-medium text-foreground">Talk to your event</span>
      </header>

      <div className="mx-auto grid max-w-5xl gap-14 px-5 pb-20 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <section className="min-h-[28rem]">
          {done || !question ? (
            <div className="animate-rise">
              <h2 className="text-question text-foreground">Your event page is ready.</h2>
              <p className="mt-2 text-base text-muted-foreground">Everything you told us is on the page. Change it whenever you like.</p>
              <div className="mt-10 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={back}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:border-foreground"
                >
                  Back
                </button>
              </div>
            </div>
          ) : (
            <div key={question.id + question.text} className="animate-rise">
              <QuestionCard
                question={question}
                draft={drafts[question.id]}
                loading={loading}
                canGoBack={history.length > 0}
                onBack={back}
                onAnswer={answer}
              />
            </div>
          )}
        </section>
        <aside className="lg:sticky lg:top-12 lg:self-start">
          <EventPreview facts={facts} heard={loading ? heard : null} />
        </aside>
      </div>
    </main>
  );
}
