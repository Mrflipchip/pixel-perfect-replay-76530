import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ChatPanel, type Msg } from "@/components/onboarding/ChatPanel";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { saveFacts } from "@/lib/event-store";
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
  const navigate = useNavigate();
  useEffect(() => saveFacts(facts), [facts]);
  useEffect(() => {
    if (question) return;
    const t = setTimeout(() => navigate({ to: "/dashboard" }), 2500);
    return () => clearTimeout(t);
  }, [question, navigate]);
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
    <main className="chat-theme flex h-dvh flex-col bg-primary">
      <div role="progressbar" aria-label="Progress" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="h-1 bg-primary-foreground/10">
        <div className="h-full bg-accent-glow transition-[width] duration-500 ease-out" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <div className="flex justify-end px-5 pt-3">
        <Link to="/dashboard" className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-primary-foreground">
          {question ? "Skip to dashboard" : "Open your dashboard"} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mx-auto min-h-0 w-full max-w-2xl flex-1">
        <ChatPanel messages={messages} question={question} loading={loading} onAnswer={answer} />
      </div>
    </main>
  );
}
