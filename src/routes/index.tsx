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
  const [facts, setFacts] = useState<Facts>({});
  const [progress, setProgress] = useState(0.06);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<string[]>([]);
  const factsRef = useRef(facts);
  factsRef.current = facts;

  useEffect(() => {
    call({ data: { sessionId: null, kind: "start" } })
      .then((r) => setSessionId(r.sessionId))
      .catch(() => {});
  }, [call]);

  const answer = async (a: AnswerPayload) => {
    if (!question) return;
    const q = question;
    // Show the answer on the event page straight away.
    let optimistic = mergeFacts(factsRef.current, a.fields ?? {});
    if (a.escaped) optimistic = markOpen(optimistic, q.id);
    setFacts(optimistic);
    setHeard(a.fields && Object.keys(a.fields).length ? null : a.escaped ? null : a.text);
    setLoading(true);

    let settled = false;
    const guard = setTimeout(() => {
      if (settled) return;
      settled = true;
      const next = fallbackQuestion(factsRef.current);
      setHistory((h) => [...h, q]);
      setQuestion(next);
      if (!next) setDone(true);
      setLoading(false);
    }, CLIENT_GUARD_MS);

    try {
      const r = await call({
        data: { sessionId, kind: "answer", questionId: q.id, questionText: q.text, answer: a },
      });
      setSessionId(r.sessionId);
      setFacts(r.facts);
      setProgress(r.progress);
      setUnderstood(r.understood);
      setHeard(null);
      if (settled) return;
      settled = true;
      setHistory((h) => [...h, q]);
      setQuestion(r.question);
      setDone(r.done);
    } catch {
      if (settled) return;
      settled = true;
      const next = fallbackQuestion(optimistic);
      setHistory((h) => [...h, q]);
      setQuestion(next);
      setProgress(progressOf(optimistic, !next));
      if (!next) setDone(true);
    } finally {
      clearTimeout(guard);
      setLoading(false);
    }
  };

  const back = () => {
    setHistory((h) => {
      const prev = h[h.length - 1];
      if (prev) {
        setQuestion(prev);
        setDone(false);
      }
      return h.slice(0, -1);
    });
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 pt-6">
        <span className="font-display text-lg text-foreground">Talk to your event</span>
        <div className="flex w-40 items-center gap-3 sm:w-64">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-700 ease-out"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{Math.round(progress * 100)}%</span>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[1.05fr_1fr] lg:py-16">
        <section className="lg:pt-6">
          {done || !question ? (
            <div className="animate-rise rounded-3xl border border-border bg-card p-8 shadow-card">
              <h2 className="font-display text-4xl text-foreground">Your event page is ready.</h2>
              <p className="mt-3 text-muted-foreground">Everything you said is on the page. Change any of it whenever you like.</p>
              {history.length > 0 && (
                <button onClick={back} className="mt-6 text-sm font-medium text-muted-foreground hover:text-foreground">
                  Go back a step
                </button>
              )}
            </div>
          ) : (
            <QuestionCard question={question} loading={loading} canGoBack={history.length > 0} onBack={back} onAnswer={answer} />
          )}
          {understood.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {understood.map((u) => (
                <span key={u} className="animate-rise rounded-full bg-highlight px-3 py-1 text-xs font-medium text-foreground">
                  {u}
                </span>
              ))}
            </div>
          )}
        </section>
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <EventPreview facts={facts} heard={loading ? heard : null} />
        </aside>
      </div>
    </main>
  );
}
