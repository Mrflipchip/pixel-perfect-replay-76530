import { useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, Square, Upload } from "lucide-react";
import { chipsFor, type AnswerPayload, type Question } from "@/lib/onboarding.logic";
import { useSpeech } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";
import { EventAvatar } from "./EventAvatar";

export type Msg = { id: number; role: "q" | "a"; text: string };

const OTHER = "Something else";

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

function Typed({ text, onDone, skip }: { text: string; onDone: () => void; skip: boolean }) {
  const words = text.split(" ");
  const [n, setN] = useState(skip ? words.length : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (skip) setN(words.length);
  }, [skip, words.length]);
  useEffect(() => {
    if (n >= words.length) {
      done.current();
      return;
    }
    const t = setTimeout(() => setN((x) => x + 1), 55);
    return () => clearTimeout(t);
  }, [n, words.length]);
  return (
    <>
      {words.slice(0, n).join(" ")}
      <span className="invisible">{" " + words.slice(n).join(" ")}</span>
    </>
  );
}

type Props = {
  messages: Msg[];
  question: Question | null;
  loading: boolean;
  onAnswer: (a: AnswerPayload) => void;
};

export function ChatPanel({ messages, question, loading, onAnswer }: Props) {
  const reduced = useReducedMotion();
  const [typedDone, setTypedDone] = useState(false);
  const [skipTyping, setSkipTyping] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const speech = useSpeech((t) => send(t));
  const last = messages[messages.length - 1];
  const lastQ = last?.role === "q" ? last : null;

  useEffect(() => {
    setTypedDone(false);
    setSkipTyping(false);
    setPicked([]);
  }, [lastQ?.id]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: reduced ? "auto" : "smooth" });
  }, [messages.length, typedDone, loading, reduced]);

  const spec = question ? chipsFor(question) : { chips: [], multi: false, key: null };
  const showChips = !!question && !!lastQ && (typedDone || reduced) && !loading;

  function send(t: string) {
    const v = t.trim();
    if (!v || loading || !question) return;
    setText("");
    onAnswer({ text: v });
  }

  const chipAnswer = (vals: string[]) => {
    const v = vals.join(", ");
    const fields: Record<string, string> = {};
    if (spec.key === "stage") fields["stage"] = /running|already/i.test(v) ? "Running" : "Planning";
    else if (spec.key) fields[spec.key] = v;
    onAnswer({ text: v, fields });
  };

  const tapChip = (c: string) => {
    if (loading) return;
    if (c === OTHER) {
      input.current?.focus();
      return;
    }
    if (spec.multi) setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
    else chipAnswer([c]);
  };

  const onFile = async (f: File) => {
    const body = await f.text();
    const lines = body.split(/\r?\n/).filter((l) => l.trim());
    const rows = Math.max(0, lines.length - 1);
    onAnswer({
      text: `Uploaded ${f.name}: ${rows} rows. Columns: ${lines[0] ?? ""}. Sample: ${lines.slice(1, 4).join(" | ")}`.slice(0, 3500),
      fields: { guests: `${rows} rows` },
    });
  };

  const chips = [...spec.chips, ...(spec.chips.length ? [OTHER] : [])];
  const chipCls = (on: boolean) =>
    cn(
      "rounded-lg border px-3.5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground",
      on ? "border-primary-foreground bg-primary-foreground text-primary" : "border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary",
    );

  return (
    <div className="flex h-full flex-col bg-primary text-primary-foreground">
      <div className="flex items-center gap-3 px-5 pb-3 pt-4 lg:px-7 lg:pt-7">
        <span key={lastQ?.id ?? 0} className={cn(!loading && question && !reduced && "animate-hop")}>
          <EventAvatar state={loading ? "working" : question ? "default" : "sleeping"} reduced={reduced} />
        </span>
        <span className="text-sm text-muted-foreground">Talk to your event</span>
      </div>

      <div ref={scroller} className="flex-1 overflow-y-auto px-5 pb-4 lg:px-7" aria-live="polite">
        <div className="flex min-h-full flex-col justify-end gap-4">
          {messages.map((m) =>
            m.role === "a" ? (
              <p key={m.id} className="animate-rise ml-10 self-end text-right text-sm text-muted-foreground">
                {m.text}
              </p>
            ) : (
              <p
                key={m.id}
                onClick={() => m === lastQ && setSkipTyping(true)}
                className={cn("text-xl font-medium leading-snug tracking-tight", m !== lastQ && "text-muted-foreground")}
              >
                {m === lastQ ? <Typed text={m.text} skip={skipTyping || reduced} onDone={() => setTypedDone(true)} /> : m.text}
              </p>
            ),
          )}

          {loading && (
            <div className="flex gap-1.5" aria-label="Thinking">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-breathe rounded-full bg-primary-foreground" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          )}

          {showChips && (chips.length > 0 || question.escape || question.type === "upload") && (
            <div className="flex flex-wrap gap-2">
              {question.type === "upload" && (
                <button type="button" className={cn(chipCls(false), "animate-pop inline-flex items-center gap-1.5")} onClick={() => file.current?.click()}>
                  <Upload className="h-3.5 w-3.5" /> Upload CSV
                </button>
              )}
              {chips.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={spec.multi ? picked.includes(c) : undefined}
                  className={cn(chipCls(picked.includes(c)), "animate-pop")}
                  style={{ animationDelay: `${i * 45}ms` }}
                  onClick={() => tapChip(c)}
                >
                  {c}
                </button>
              ))}
              {question.escape && (
                <button
                  type="button"
                  className={cn(chipCls(false), "animate-pop border-dashed")}
                  style={{ animationDelay: `${chips.length * 45}ms` }}
                  onClick={() => onAnswer({ text: question.escape!, escaped: true })}
                >
                  {question.escape}
                </button>
              )}
              {spec.multi && picked.length > 0 && (
                <button type="button" className="animate-pop rounded-lg bg-primary-foreground px-3.5 py-2 text-sm font-medium text-primary" onClick={() => chipAnswer(picked)}>
                  Done
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex items-center gap-2 border-t border-muted-foreground/40 px-4 py-3 lg:px-6 lg:py-4"
      >
        <input
          ref={input}
          value={speech.listening ? speech.interim : text}
          onChange={(e) => setText(e.target.value)}
          placeholder={speech.listening ? "Listening" : question ? "Type an answer" : "All done"}
          disabled={!question}
          aria-label="Your answer"
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-primary-foreground outline-none placeholder:text-muted-foreground"
        />
        {speech.supported && question && (
          <button
            type="button"
            aria-label={speech.listening ? "Stop speaking" : "Speak"}
            onClick={speech.listening ? speech.stop : speech.start}
            className={cn("flex h-10 w-10 items-center justify-center rounded-lg border border-muted-foreground/60", speech.listening && "border-primary-foreground")}
          >
            {speech.listening ? <Square className="h-4 w-4 animate-breathe" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <button
          type="submit"
          aria-label="Send"
          disabled={!text.trim() || loading || !question}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-foreground text-primary disabled:opacity-30"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
