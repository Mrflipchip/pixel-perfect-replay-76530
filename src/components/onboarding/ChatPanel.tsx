import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, Check, FileUp, Info, Mic, Square, Upload } from "lucide-react";
import { saveOnboardingFiles } from "@/lib/event-store";
import {
  chipsFor,
  detectEventLink,
  eventName,
  infoFor,
  splitName,
  type AnswerPayload,
  type Facts,
  type Question,
} from "@/lib/onboarding.logic";
import { looksLikeLink } from "@/lib/event-page";
import { useSpeech } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";
import { EventAvatar } from "./EventAvatar";
import { AnswerPills } from "./AnswerPills";
import { InlineCalendar } from "./InlineCalendar";
import { HeadcountSlider } from "./HeadcountSlider";
import { SummaryCard } from "./SummaryCard";
import { SourceImport } from "./SourceImport";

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

/** Types the question character by character, with the event name in italics. */
function Typed({ text, name, onDone, skip }: { text: string; name: string | null; onDone: () => void; skip: boolean }) {
  const total = text.length;
  const [n, setN] = useState(skip ? total : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (skip) setN(total);
  }, [skip, total]);
  useEffect(() => {
    if (n >= total) {
      done.current();
      return;
    }
    const step = Math.max(10, Math.round(1200 / Math.max(1, total)));
    const t = setTimeout(() => setN((x) => x + 1), step);
    return () => clearTimeout(t);
  }, [n, total]);
  let left = n;
  return (
    <>
      {splitName(text, name).map((p, i) => {
        const shown = p.text.slice(0, Math.max(0, left));
        const hidden = p.text.slice(shown.length);
        left -= p.text.length;
        const Tag = p.em ? "em" : "span";
        return (
          <Tag key={i}>
            {shown}
            <span className="invisible">{hidden}</span>
          </Tag>
        );
      })}
    </>
  );
}

const TIP_WIDTH = 256;

/** A small info icon after the question. Hover, focus or tap shows a reassuring line. */
function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<"center" | "left" | "right">("center");
  const anchor = useRef<HTMLSpanElement>(null);
  // Keep the box inside the chat: line it up to whichever side has room.
  const show = () => {
    const el = anchor.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const box = el.closest("[data-tip-bounds]")?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth };
      const mid = r.left + r.width / 2;
      setAlign(mid + TIP_WIDTH / 2 > box.right - 8 ? "right" : mid - TIP_WIDTH / 2 < box.left + 8 ? "left" : "center");
    }
    setOpen(true);
  };
  return (
    <span ref={anchor} className="relative ml-1.5 inline-flex align-middle" onMouseEnter={show} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label="More about this question"
        aria-describedby={open ? "question-info" : undefined}
        onClick={(e) => { e.stopPropagation(); if (open) setOpen(false); else show(); }}
        onFocus={show}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Info className="size-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            id="question-info"
            role="tooltip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "absolute bottom-full z-20 mb-2 w-64 max-w-[calc(100vw-2rem)] rounded-md border bg-popover px-3 py-2 text-left text-[13px] font-normal leading-snug tracking-normal text-popover-foreground shadow-md",
              align === "center" ? "left-1/2 -translate-x-1/2" : align === "right" ? "right-0" : "left-0",
            )}
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

const spring = { type: "spring" as const, stiffness: 400, damping: 15 };

type Props = {
  question: Question | null;
  facts: Facts;
  loading: boolean;
  newest: string | null;
  editing: string | null;
  onAnswer: (a: AnswerPayload) => void;
  onEdit: (id: string) => void;
  sessionId: string | null;
  onImported: (id: string | null, facts: Facts) => void;
  importNote: string | null;
  /** Shown at the top of the chat column, filling the space above the conversation. */
  aside?: ReactNode;
  /** Any click on an answer chip, so the page can show movement before an answer is sent. */
  onInteract?: () => void;
};

export function ChatPanel({ question, facts, loading, newest, editing, onAnswer, onEdit, sessionId, onImported, importNote, aside, onInteract }: Props) {
  const [platform, setPlatform] = useState<"Luma" | "Eventbrite" | "Website" | null>(null);
  const [pasted, setPasted] = useState("");
  const reduced = useReducedMotion();
  const [typedDone, setTypedDone] = useState(false);
  const [skipTyping, setSkipTyping] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [modify, setModify] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const docs = useRef<HTMLInputElement>(null);
  const speech = useSpeech((t) => send(t));
  const name = eventName(facts);
  const qKey = question ? `${question.id}:${question.text}` : "done";

  useEffect(() => {
    setTypedDone(false);
    setSkipTyping(false);
    setPicked([]);
    setPlatform(null);
    setPasted("");
    if (question) setModify(false);
  }, [qKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const spec = question ? chipsFor(question) : { chips: [], multi: false, key: null };
  const ready = !!question && (typedDone || reduced) && !loading;
  const escape = question ? (question.escape ?? "Not sure") : null;
  const isWhen = question?.type === "when";
  const isPeople = question?.id === "people" || (question?.type === "number" && !spec.chips.length);

  function send(t: string) {
    const v = t.trim();
    if (!v || loading || !question) return;
    setText("");
    if (question.id === "source") {
      // A pasted link goes straight into that site's import, already filled in.
      const site = detectEventLink(v);
      if (site) { setPasted(v); setPlatform(site); return; }
      // Any other event page is read too, so a link never goes nowhere.
      if (looksLikeLink(v)) { setPasted(v); setPlatform("Website"); return; }
      if (/^luma$/i.test(v)) { setPlatform("Luma"); return; }
      if (/^eventbrite$/i.test(v)) { setPlatform("Eventbrite"); return; }
      if (/^neither$/i.test(v)) { onAnswer({ text: "Neither", fields: { source: "Neither" } }); return; }
      onAnswer({ text: v });
      return;
    }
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
    if (question?.id === "source" && (c === "Luma" || c === "Eventbrite")) { setPlatform(c); return; }
    onInteract?.();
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

  const onDocs = (list: FileList) => {
    const kept = saveOnboardingFiles(Array.from(list));
    if (!kept.length) return;
    const n = kept.length;
    onAnswer({ text: `Added ${n} ${n === 1 ? "file" : "files"}: ${kept.map((f) => f.name).join(", ")}`.slice(0, 600), fields: { files: `${n} ${n === 1 ? "file" : "files"}` } });
  };

  const outline = "border-primary-foreground/60 text-primary-foreground hover:border-primary-foreground";
  const solid = "border-accent-glow bg-accent-glow text-primary";
  const chipBase = "answer-chip inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-glow";
  const pop = (i: number) => ({
    initial: reduced ? false : { opacity: 0, y: 6, scale: 0.9 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { ...spring, delay: reduced ? 0 : i * 0.045 },
  });

  const skipChip = (i: number) =>
    escape && (
      <motion.button
        key="__skip"
        type="button"
        {...pop(i)}
        whileTap={{ scale: 1.05 }}
        className={cn(chipBase, outline, "border-dashed")}
        onClick={() => onAnswer({ text: escape, escaped: true })}
      >
        {escape}
      </motion.button>
    );

  return (
    <div className="flex h-full flex-col text-primary-foreground">
      <div className="chat-head flex items-center gap-3 px-5 pb-2 pt-4">
        <span key={question?.id ?? "done"} className={cn(!loading && question && !reduced && "animate-hop")}>
          <EventAvatar state={loading ? "working" : question ? "default" : "sleeping"} reduced={reduced} />
        </span>
        <span className="chat-head-text flex flex-col">
          <span className="chat-head-title text-sm text-muted-foreground">Talk to your event</span>
          <span className="chat-head-sub hidden">A few quick questions build your event home</span>
        </span>
      </div>

      <div data-tip-bounds className="flex-1 overflow-y-auto px-5 pb-4" aria-live="polite">
        <div className="flex min-h-full flex-col justify-end gap-4 [&>*]:shrink-0">
          {aside && <div className="pb-2">{aside}</div>}
          {/* Equal space above and below the question keeps it near the middle of the screen. */}
          {aside && <div aria-hidden className="chat-spacer grow" />}
          <AnswerPills facts={facts} newest={newest} highlight={modify} editing={editing} onEdit={onEdit} />

          {importNote && <p className="text-sm text-muted-foreground">{importNote}</p>}

          {question ? (
            <p onClick={() => setSkipTyping(true)} className="chat-question text-xl font-medium leading-snug tracking-tight">
              <Typed key={qKey} text={question.text} name={name} skip={skipTyping || reduced} onDone={() => setTypedDone(true)} />
              {infoFor(question.id) && <InfoTip key={`${qKey}:info`} text={infoFor(question.id) ?? ""} />}
            </p>
          ) : modify ? (
            <p className="text-sm text-muted-foreground">Tap any answer above to change it.</p>
          ) : null}

          {loading && (
            <div className="flex gap-1.5" aria-label="Thinking">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-breathe rounded-full bg-primary-foreground" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          )}

          {ready && isWhen && (
            <div className="flex flex-col gap-3">
              <InlineCalendar initial={facts.date} onConfirm={(d) => onAnswer({ text: d, fields: { date: d } })} />
              <div>{skipChip(0)}</div>
            </div>
          )}

          {ready && !isWhen && isPeople && (
            <div className="flex flex-col gap-3">
              <HeadcountSlider onConfirm={(s) => onAnswer({ text: `${s.label} people`, fields: { people: s.value, people_range: s.label } })} />
              <div>{skipChip(0)}</div>
            </div>
          )}

          {ready && platform && question?.id === "source" && <SourceImport key={platform} source={platform} initialLink={pasted} sessionId={sessionId} onSaved={onImported} onDone={(fields) => { setPlatform(null); onAnswer({ text: fields.name ? `Use ${fields.source === "Website" ? "event page" : fields.source}: ${fields.name}` : fields.source ?? "Neither", fields }); }} />}

          {ready && !platform && !isWhen && !isPeople && (
            <div className="flex flex-wrap items-center gap-2">
              {question?.type === "upload" && question.id === "files" && (
                <motion.button type="button" {...pop(0)} whileTap={{ scale: 1.05 }} className={cn(chipBase, outline)} onClick={() => docs.current?.click()}>
                  <FileUp className="h-3.5 w-3.5" /> Add files
                </motion.button>
              )}
              {question?.type === "upload" && question.id !== "files" && (
                <motion.button type="button" {...pop(0)} whileTap={{ scale: 1.05 }} className={cn(chipBase, outline)} onClick={() => file.current?.click()}>
                  <Upload className="h-3.5 w-3.5" /> Upload CSV
                </motion.button>
              )}
              <AnimatePresence>
                {spec.chips.map((c, i) => {
                  const on = picked.includes(c);
                  return (
                    <motion.button
                      layout
                      key={c}
                      type="button"
                      aria-pressed={spec.multi ? on : undefined}
                      {...pop(i)}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      whileTap={{ scale: 1.05 }}
                      className={cn(chipBase, on ? solid : outline)}
                      onClick={() => tapChip(c)}
                    >
                      {on && <Check className="h-3.5 w-3.5" />}
                      {c}
                    </motion.button>
                  );
                })}
              </AnimatePresence>
              {skipChip(spec.chips.length + 1)}
              {spec.multi && (
                <>
                  <button
                    type="button"
                    className="px-1 text-sm text-muted-foreground underline-offset-4 hover:text-primary-foreground hover:underline"
                    onClick={() => setPicked(picked.length === spec.chips.length ? [] : spec.chips)}
                  >
                    {picked.length === spec.chips.length ? "Clear" : "Select all"}
                  </button>
                  <div className="basis-full" />
                  <motion.button
                    layout
                    type="button"
                    disabled={!picked.length}
                    onClick={() => chipAnswer(picked)}
                    className={cn(chipBase, "font-medium", picked.length ? solid : "border-muted-foreground/40 text-muted-foreground")}
                  >
                    {picked.length ? `Done · ${picked.length} selected` : "Done"}
                  </motion.button>
                </>
              )}
            </div>
          )}

          {!question && !loading && <SummaryCard facts={facts} onModify={() => setModify(true)} />}
          {aside && <div aria-hidden className="chat-spacer grow" />}
        </div>
      </div>

      <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      <input ref={docs} type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.key,.pages,.txt,.md,.png,.jpg,.jpeg" aria-label="Add files" className="hidden" onChange={(e) => { if (e.target.files?.length) onDocs(e.target.files); e.target.value = ""; }} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex items-center gap-2 border-t border-muted-foreground/30 px-4 py-3"
      >
        <input
          ref={input}
          value={speech.listening ? speech.interim : text}
          onChange={(e) => setText(e.target.value)}
          placeholder={speech.listening ? "Listening" : question?.id === "source" ? "Paste your event link" : question ? "Type an answer" : "All done"}
          disabled={!question || !!platform}
          aria-label="Your answer"
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-primary-foreground outline-none placeholder:text-muted-foreground"
        />
        {speech.supported && question && !platform && (
          <button
            type="button"
            aria-label={speech.listening ? "Stop speaking" : "Speak"}
            title="Speak"
            onClick={speech.listening ? speech.stop : speech.start}
            className={cn("flex h-10 w-10 items-center justify-center rounded-lg border border-muted-foreground/50", speech.listening && "border-accent-glow")}
          >
            {speech.listening ? <Square className="h-4 w-4 animate-breathe" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <button
          type="submit"
          aria-label="Send"
          disabled={!text.trim() || loading || !question || !!platform}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-glow text-primary transition-colors disabled:bg-primary-foreground/10 disabled:text-muted-foreground"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
