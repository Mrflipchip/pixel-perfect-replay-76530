import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  FORK_QUESTION,
  fallbackQuestion,
  freeTextFields,
  statedGoals,
  isDone,
  markOpen,
  mergeFacts,
  mergeLockedFacts,
  nextOnboardingQuestion,
  progressOf,
  validateQuestion,
  type Facts,
  type Question,
  type StepResult,
} from "./onboarding.logic";

const inputSchema = z.object({
  sessionId: z.string().uuid().nullable(),
  kind: z.enum(["start", "answer"]),
  questionId: z.string().max(40).optional(),
  questionText: z.string().max(200).optional(),
  answer: z
    .object({
      text: z.string().max(4000),
      fields: z.record(z.string().max(300)).optional(),
      escaped: z.boolean().optional(),
      skipped: z.boolean().optional(),
    })
    .optional(),
});

type Asked = { id: string; text: string; answer: string };

export const onboarding_answer = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }): Promise<StepResult & { sessionId: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { askModel, MODEL_TIMEOUT_MS } = await import("./onboarding.server");

    // Load or create the session.
    let session: { id: string; facts: Facts; asked: Asked[]; question_count: number } | null = null;
    if (data.sessionId) {
      const { data: row } = await supabaseAdmin
        .from("onboarding_sessions")
        .select("id, facts, asked, question_count")
        .eq("id", data.sessionId)
        .maybeSingle();
      if (row) session = row as any;
    }
    if (!session || data.kind === "start") {
      const { data: row, error } = await supabaseAdmin
        .from("onboarding_sessions")
        .insert({})
        .select("id, facts, asked, question_count")
        .single();
      if (error || !row) throw new Error("Could not start a session");
      session = row as any;
      if (data.kind === "start") {
        return {
          sessionId: row.id,
          question: FORK_QUESTION,
          understood: [],
          progress: progressOf({}, false),
          done: false,
          facts: {},
          source: "start",
        };
      }
    }
    if (!session) throw new Error("Could not start a session");
    const s = session;
    const answer = data.answer ?? { text: "" };
    const qid = data.questionId ?? "";

    // Apply what the screen already knows for sure.
    let facts: Facts = mergeFacts(s.facts ?? {}, answer.fields ?? {});
    if (answer.escaped || answer.skipped) facts = markOpen(facts, qid);
    const questionCount = (s.question_count ?? 0) + 1;
    const asked: Asked[] = [...(s.asked ?? []), { id: qid, text: data.questionText ?? "", answer: answer.text }];

    let question: Question | null = null;
    let understood: string[] = [];
    let modelDone = false;
    let source: StepResult["source"] = "fallback";

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), MODEL_TIMEOUT_MS);
    try {
      const reply = await askModel({
        facts: facts as any,
        asked: asked.slice(0, -1),
        latestQuestion: data.questionText ?? "",
        answer: answer.text,
        questionCount,
        signal: ctrl.signal,
      });
      facts = mergeFacts(facts, reply.facts ?? {});
      // Confirmed imports survive subsequent model replies and are stored correctly.
      const importLocks: Facts = {};
      if (["Luma", "Eventbrite", "Website"].includes(s.facts.source ?? "")) {
        for (const k of ["source", "name", "date", "start", "venue", "address", "people", "link", "website", "guests"] as const) {
          const value = s.facts[k];
          if (value) importLocks[k] = value;
        }
      }
      facts = mergeLockedFacts(facts, { ...importLocks, ...answer.fields });
      if (answer.escaped || answer.skipped) facts = markOpen(facts, qid);
      understood = Array.isArray(reply.understood)
        ? reply.understood.filter((u): u is string => typeof u === "string").slice(0, 10)
        : [];
      modelDone = reply.done === true;
      question = reply.question ? validateQuestion(reply.question, statedGoals(facts)) : null;
      if (question || modelDone) source = "model";
    } catch (e) {
      console.error("onboarding model failed, using fallback:", (e as Error).message);
      if (!answer.escaped && !answer.skipped && !Object.keys(answer.fields ?? {}).length) {
        facts = mergeFacts(facts, freeTextFields(qid, answer.text));
      }
    } finally {
      clearTimeout(timer);
    }

    facts = statedGoals(facts);
    question = nextOnboardingQuestion(facts, question);
    let done = isDone(facts, questionCount) || (modelDone && isDone(facts, questionCount));
    if (!done && !question) {
      question = fallbackQuestion(facts);
      source = "fallback";
      if (!question) done = true;
    }
    if (done) question = null;

    await supabaseAdmin
      .from("onboarding_sessions")
      .update({
        facts: facts as any,
        asked: asked as any,
        question_count: questionCount,
        done,
        updated_at: new Date().toISOString(),
      })
      .eq("id", s.id);

    return {
      sessionId: s.id,
      question,
      understood,
      progress: progressOf(facts, done),
      done,
      facts,
      source,
    };
  });
