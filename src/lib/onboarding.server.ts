import { FACT_KEYS, QUESTION_TYPES, MAX_QUESTIONS, type Facts } from "./onboarding.logic";

/** The one place the model is named. */
export const ONBOARDING_MODEL = "anthropic/claude-haiku-4-5";
export const MODEL_TIMEOUT_MS = 6000;

const SYSTEM = `You run a short onboarding for small event organisers, one question at a time.
Each turn you receive the known facts, the questions already asked, and the latest answer.

Rules:
1. From the latest answer, pull out every event or organiser fact it mentions, not just the one asked about. Fields: stage (Planning or Running), source (Luma, Eventbrite, Website or Neither), kind, goals (what attendees should get out of it), name, date (YYYY-MM-DD), start (HH:MM), end (HH:MM), timezone, format (In person, Online or Hybrid), venue, address, link, people (a number), pricing (Free or Paid), ticket_price, budget (with currency symbol, e.g. £2000), help (what to take off their hands), organiser, website, guests (e.g. "120 rows"), audience (who it is for, e.g. "African founders"), sponsors, volunteers, programme, files (e.g. "3 files"). A CSV upload arrives as columns and sample rows: pull facts it reveals (people from row count, date, venue, ticket price) without inventing. Return only facts actually stated in the answer. Never infer help from the kind of event. Goals may come from wording that states them: a networking event states "Meet people". A city or town (e.g. London) always goes in address, even inside a longer sentence; a city alone goes in address, not venue; never repeat one value in two fields. Never invent a value. Use null for anything not stated.
2. "Still deciding", "No venue yet", "Not sure" and similar mean the field asked about is Open: return the string "Open" for it.
3. Never ask about anything already known or Open. Imported event facts are already confirmed, never overwrite or ask about them. Never ask source again once Luma, Eventbrite, Website or Neither is known.
4. Ask at most ${MAX_QUESTIONS} questions in total. Immediately after the stage fork, ask source: "Paste your event link, or tell us where it is listed" (id source, type choice, choices Luma and Eventbrite, escape Neither). Neither is the literal source value, not Open. Website means the organiser pasted their own event page. Once source is known, if stage is Running and guests is unknown, ask for a CSV upload (id guests, type upload), then ask only about gaps. Otherwise most useful first: kind of event (id kind, choice), what people should get out of it (id goals, multi: Meet people, Learn something, Find investors, Find customers, Build a community), name (id name), when (id when), where (id where), how many (id people), free or paid and budget (id money), what to take off their hands (id help, multi: Finding a venue, Finding sponsors, Setting a ticket price, Volunteers, Programme, Budget), then any files for the event (id files, type upload, escape Not now).
5. Pick the question type: choice (up to 6, single), multi (up to 6), text, when, place, number (choices are up to 4 quick picks), money, upload (CSV).
6. Questions are short and plain, under 10 words where possible. British spelling. No dashes of any kind. Never use the words AI, assistant, bot, chatbot, smart or magic. Never speak as "I". Helper text is one short optional line. Set escape to a short button like "Still deciding", "No venue yet" or "Not sure" when it helps.
7. Set done to true only when kind, goals, name, date, venue, people, money, help and files are all known or Open, or after ${MAX_QUESTIONS} questions. When done, question may be null.
8. understood: short plain phrases for each new fact you pulled out, e.g. "Networking event", "About 250 people".`;

const strOrNull = { type: ["string", "null"] };

const TOOL = {
  name: "next_step",
  description: "Record facts from the answer and choose the next question.",
  input_schema: {
    type: "object",
    properties: {
      facts: {
        type: "object",
        properties: Object.fromEntries(FACT_KEYS.map((k) => [k, strOrNull])),
      },
      understood: { type: "array", items: { type: "string" } },
      done: { type: "boolean" },
      question: {
        type: ["object", "null"],
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: [...QUESTION_TYPES] },
          text: { type: "string" },
          helper: strOrNull,
          choices: { type: ["array", "null"], items: { type: "string" } },
          escape: strOrNull,
          skippable: { type: "boolean" },
        },
        required: ["id", "type", "text"],
      },
    },
    required: ["facts", "understood", "done", "question"],
  },
};

export type ModelReply = {
  facts: Record<string, unknown>;
  understood: unknown;
  done: unknown;
  question: unknown;
};

/** Calls Claude via the Lovable AI Gateway with a forced tool. Streams and accumulates. */
export async function askModel(input: {
  facts: Facts;
  asked: { id: string; text: string; answer: string }[];
  latestQuestion: string;
  answer: string;
  questionCount: number;
  signal: AbortSignal;
}): Promise<ModelReply> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("LOVABLE_API_KEY missing");

  const user = JSON.stringify({
    known_facts: input.facts,
    questions_asked_so_far: input.questionCount,
    history: input.asked,
    latest_question: input.latestQuestion,
    latest_answer: input.answer,
  });

  const res = await fetch("https://ai.gateway.lovable.dev/v1/messages", {
    method: "POST",
    signal: input.signal,
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${key}`,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: ONBOARDING_MODEL,
      max_tokens: 1200,
      stream: true,
      system: SYSTEM,
      tools: [TOOL],
      tool_choice: { type: "tool", name: "next_step" },
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => "");
    throw new Error(`Gateway ${res.status}: ${t.slice(0, 200)}`);
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let json = "";
  let stop: string | null = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf("\n\n")) >= 0) {
      const frame = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const data = frame
        .split("\n")
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .join("");
      if (!data) continue;
      let ev: any;
      try {
        ev = JSON.parse(data);
      } catch {
        continue;
      }
      if (ev.type === "content_block_delta" && ev.delta?.type === "input_json_delta") {
        json += ev.delta.partial_json ?? "";
      } else if (ev.type === "message_delta" && ev.delta?.stop_reason) {
        stop = ev.delta.stop_reason;
      } else if (ev.type === "error") {
        throw new Error(`Gateway stream error: ${ev.error?.message ?? "unknown"}`);
      }
    }
  }
  if (stop === "refusal") throw new Error("Model refused");
  const parsed = JSON.parse(json) as ModelReply;
  if (!parsed || typeof parsed !== "object" || typeof parsed.facts !== "object") {
    throw new Error("Invalid tool reply");
  }
  return parsed;
}
