import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ChatPanel } from "@/components/onboarding/ChatPanel";
import { HomePreview } from "@/components/onboarding/HomePreview";
import { SignInBackdrop } from "@/components/organiser/SignInBackdrop";
import { Wordmark } from "@/components/brand/Wordmark";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BookmarkCheck } from "lucide-react";
import { clearOnboardingFiles, loadImportedEventId, saveFacts, saveImportedEventId, savePendingSave } from "@/lib/event-store";
import { useOrganiser } from "@/hooks/use-organiser";
import { onboarding_answer } from "@/lib/onboarding.functions";
import {
  FORK_QUESTION,
  GROUPS,
  OPEN,
  STEP_ORDER,
  stepKnown,
  countdownLabel,
  fallbackQuestion,
  markOpen,
  mergeFacts,
  mergeLockedFacts,
  importedLine,
  nextOnboardingQuestion,
  questionFor,
  withName,
  type AnswerPayload,
  type Facts,
  type Question,
  nudgeProgress,
  PROGRESS_NUDGE,
  progressOf,
} from "@/lib/onboarding.logic";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Get started · Talk to your event" },
      { name: "description", content: "Answer a few short questions and watch your event dashboard fill itself in." },
      { property: "og:title", content: "Talk to your event" },
      { property: "og:description", content: "Answer a few short questions and watch your event dashboard fill itself in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#000000" },
    ],
  }),
  component: Onboarding,
});

const CLIENT_GUARD_MS = 9000;

function Onboarding() {
  const call = useServerFn(onboarding_answer);
  const who = useOrganiser();
  const navigate = useNavigate();
  const [importNote, setImportNote] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(FORK_QUESTION);
  const [facts, setFacts] = useState<Facts>({});
  const [progress, setProgress] = useState(0.04);
  const [loading, setLoading] = useState(false);
  const [newest, setNewest] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => saveFacts(facts), [facts]);
  useEffect(() => { saveImportedEventId(null); clearOnboardingFiles(); }, []);
  // Answers the user picked directly; a later free text answer never overrides them.
  const locked = useRef<Facts>({});
  const factsRef = useRef(facts);
  factsRef.current = facts;

  useEffect(() => {
    call({ data: { sessionId: null, kind: "start" } })
      .then((r) => setSessionId(r.sessionId))
      .catch(() => {});
  }, [call]);

  const next = (q: Question | null, done: boolean, f: Facts = factsRef.current) => {
    setEditing(null);
    setQuestion(done || !q ? null : withName(q, f));
  };

  const edit = (id: string) => {
    if (loading) return;
    const q = questionFor(id, factsRef.current);
    if (!q) return;
    setEditing(id);
    setQuestion(q);
  };

  const answer = async (a: AnswerPayload) => {
    if (!question || loading) return;
    const q = question;
    const fields = a.fields ?? {};
    let optimistic = mergeFacts(factsRef.current, fields);
    if (a.escaped || a.skipped) optimistic = markOpen(optimistic, q.id);
    // Skipping while changing an answer clears it back to Open.
    const reopen: Facts = {};
    if (editing && q.id !== "source" && (a.escaped || a.skipped)) for (const k of GROUPS[q.id] ?? []) reopen[k] = OPEN;
    if (q.id === "people" && reopen.people) reopen.people_range = OPEN;
    optimistic = { ...optimistic, ...reopen };
    locked.current = { ...locked.current, ...fields, ...(q.id === "source" && (a.escaped || a.skipped) ? { source: "Neither" } : {}) };
    for (const k of Object.keys(reopen) as (keyof Facts)[]) delete locked.current[k];
    setFacts(optimistic);
    setNewest(q.id);
    setLoading(true);
    setProgress((p) => nudgeProgress(p, progressOf(optimistic, false), PROGRESS_NUDGE.answer));

    let settled = false;
    const guard = setTimeout(() => {
      if (settled) return;
      settled = true;
      setLoading(false);
      const nq = fallbackQuestion(factsRef.current);
      next(nq, !nq);
    }, CLIENT_GUARD_MS);

    try {
      const r = await call({
        data: { sessionId, kind: "answer", questionId: q.id, questionText: q.text, answer: { ...a, fields } },
      });
      setSessionId(r.sessionId);
      // Keep what the screen just set, so an edit always wins.
      const merged = { ...mergeLockedFacts(r.facts, locked.current), ...reopen };
      setFacts(merged);
      setProgress((p) => nudgeProgress(p, r.progress));
      if (settled) return;
      settled = true;
      // Only follow the model when it asks one of the planned steps.
      const planned = q.id !== "stage" && r.question && (STEP_ORDER as readonly string[]).includes(r.question.id) && !stepKnown(r.question.id, merged) ? r.question : null;
      // Keep the model's wording but the step's own chips, type and skip chip.
      const std = planned ? questionFor(planned.id, merged) : null;
      const nq = nextOnboardingQuestion(merged, std && planned ? { ...std, text: planned.text } : null);
      next(nq, r.done || !nq, merged);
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

  const done = !question && !loading;
  const pct = Math.round((done ? 1 : progress) * 100);

  return (
    <main className="chat-theme brand-scene relative isolate flex h-dvh flex-col text-primary-foreground">
      <SignInBackdrop level={0.62} />
      <div role="progressbar" aria-label="Progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="brand-progress h-1.5">
        <div className="brand-progress-bar h-full transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }}>
          <span key={pct} aria-hidden className="brand-progress-sweep" />
        </div>
      </div>
      <div className="brand-head flex items-center justify-between gap-4 px-5 pt-3 sm:px-10 sm:pt-5">
        <Wordmark size="lg" className="brand-wordmark" />
        <div className="flex items-center gap-3">
        <span className="text-sm opacity-75 max-sm:hidden" aria-live="polite">{countdownLabel(facts, done)}</span>
        {done ? (
          <button
            onClick={() => {
              savePendingSave({ facts: factsRef.current, importedEventId: loadImportedEventId(), sessionId });
              void navigate(who.status === "signed-in" ? { to: "/events" } : { to: "/signin", search: { save: "1", next: "/events" } });
            }}
            className="brand-save flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium hover:opacity-90"
          >
            <BookmarkCheck className="h-4 w-4" /> Save your event
          </button>
        ) : (
          <Link to={who.status === "signed-in" ? "/events" : "/dashboard"} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm opacity-80 hover:opacity-100">
            {who.status === "signed-in" ? "Your events" : "Skip to your event"} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        </div>
      </div>
      <div className="brand-sheet mt-3 min-h-0 w-full flex-1 sm:mt-5">
      <div className="mx-auto h-full w-full max-w-[34rem]">
        <ChatPanel question={question} facts={facts} loading={loading} newest={newest} editing={editing} onAnswer={answer} onEdit={edit} sessionId={sessionId} importNote={importNote} onInteract={() => setProgress((p) => nudgeProgress(p, progressOf(factsRef.current, false), PROGRESS_NUDGE.click))} aside={<HomePreview facts={facts} />} onImported={(id, imported) => { locked.current = { ...locked.current, ...imported }; const merged = mergeLockedFacts(factsRef.current, imported); factsRef.current = merged; setFacts(merged); saveImportedEventId(id); setImportNote(importedLine(imported)); }} />
      </div>
      </div>
    </main>
  );
}
