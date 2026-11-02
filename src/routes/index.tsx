import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ChatPanel, type Msg } from "@/components/onboarding/ChatPanel";
import { OpsDashboard } from "@/components/ops/OpsDashboard";
import { SAMPLE_EVENT, applyFacts, type Event } from "@/lib/event";
import { onboarding_answer } from "@/lib/onboarding.functions";
import {
  FORK_QUESTION,
  doneLine,
  fallbackQuestion,
  markOpen,
  mergeFacts,
  type AnswerPayload,
  type FactKey,
  type Facts,
  type Question,
} from "@/lib/onboarding.logic";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Talk to your event · Your event dashboard" },
      { name: "description", content: "Answer a few short questions and watch your event dashboard fill itself in." },
      { property: "og:title", content: "Talk to your event" },
      { property: "og:description", content: "Answer a few short questions and watch your event dashboard fill itself in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Onboarding,
});

const CLIENT_GUARD_MS = 9000;
let nextId = 1;

function Onboarding() {
  const call = useServerFn(onboarding_answer);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(FORK_QUESTION);
  const [messages, setMessages] = useState<Msg[]>([{ id: 0, role: "q", text: FORK_QUESTION.text }]);
  const [facts, setFacts] = useState<Facts>({});
  const [progress, setProgress] = useState(0.04);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(true);
  const [event, setEventState] = useState<Event>(SAMPLE_EVENT);
  const setEvent = (fn: (e: Event) => Event) => setEventState(fn);
  const edits = useRef<Facts>({});
  const factsRef = useRef(facts);
  factsRef.current = facts;

  useEffect(() => {
    call({ data: { sessionId: null, kind: "start" } })
      .then((r) => setSessionId(r.sessionId))
      .catch(() => {});
  }, [call]);

  const say = (role: Msg["role"], text: string) => setMessages((m) => [...m, { id: nextId++, role, text }]);

  const next = (q: Question | null, done: boolean, f: Facts) => {
    const nq = done ? null : q;
    setQuestion(nq);
    say("q", nq ? nq.text : doneLine(f));
  };

  const onEdit = (k: FactKey, v: string) => {
    edits.current = { ...edits.current, [k]: v };
    setFacts((f) => ({ ...f, [k]: v }));
  };

  const answer = async (a: AnswerPayload) => {
    if (!question || loading) return;
    const q = question;
    say("a", a.text.startsWith("Uploaded ") ? (a.text.split(":")[0] ?? a.text) : a.text);
    const fields = { ...edits.current, ...(a.fields ?? {}) };
    edits.current = {};
    let optimistic = mergeFacts(factsRef.current, fields);
    if (a.escaped || a.skipped) optimistic = markOpen(optimistic, q.id);
    setFacts(optimistic);
    setLoading(true);

    let settled = false;
    const guard = setTimeout(() => {
      if (settled) return;
      settled = true;
      setLoading(false);
      const nq = fallbackQuestion(factsRef.current);
      next(nq, !nq, factsRef.current);
    }, CLIENT_GUARD_MS);

    try {
      const r = await call({
        data: { sessionId, kind: "answer", questionId: q.id, questionText: q.text, answer: { ...a, fields } },
      });
      setSessionId(r.sessionId);
      const merged = mergeFacts(r.facts, edits.current);
      setFacts(merged);
      setProgress(r.progress);
      if (settled) return;
      settled = true;
      next(r.question, r.done, merged);
    } catch {
      if (settled) return;
      settled = true;
      const nq = fallbackQuestion(optimistic);
      next(nq, !nq, optimistic);
    } finally {
      clearTimeout(guard);
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background lg:flex">
      <div
        role="progressbar"
        aria-label="Progress"
        aria-valuenow={Math.round(progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="fixed inset-x-0 top-0 z-30 h-0.5 bg-border lg:left-[420px]"
      >
        <div className="h-full bg-foreground transition-[width] duration-500 ease-out" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      <aside
        className={cn(
          "fixed inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-lg bg-primary transition-[height] duration-300 ease-out motion-reduce:transition-none",
          open ? "h-[72dvh]" : "h-[8.5rem]",
          "lg:sticky lg:top-0 lg:h-dvh lg:w-[420px] lg:shrink-0 lg:rounded-none",
        )}
      >
        <button
          type="button"
          aria-label={open ? "Show dashboard" : "Show conversation"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          onTouchStart={(e) => ((e.currentTarget as any)._y = (e.touches[0]?.clientY ?? 0))}
          onTouchEnd={(e) => {
            const dy = (e.changedTouches[0]?.clientY ?? 0) - ((e.currentTarget as any)._y ?? 0);
            if (Math.abs(dy) > 24) {
              e.preventDefault();
              setOpen(dy < 0);
            }
          }}
          className="flex h-6 shrink-0 items-center justify-center lg:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-muted-foreground" />
        </button>
        <div className="min-h-0 flex-1">
          <ChatPanel messages={messages} question={question} loading={loading} onAnswer={answer} />
        </div>
      </aside>

      <div className={cn("min-w-0 flex-1", open ? "pb-[74dvh]" : "pb-40", "lg:pb-0")}>
        <OpsDashboard event={applyFacts(event, facts)} setEvent={setEvent} />
      </div>
    </main>
  );
}
