import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Mic, Square, Upload } from "lucide-react";
import { GROUPS, type AnswerPayload, type Draft, type Facts, type Question } from "@/lib/onboarding.logic";
import { useSpeech } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";

type Props = {
  question: Question;
  draft?: Draft | undefined;
  loading: boolean;
  canGoBack: boolean;
  onBack: () => void;
  onAnswer: (a: AnswerPayload, draft: Draft) => void;
};

const OTHER = "Something else";
const singleKey = (id: string) => (GROUPS[id]?.length === 1 ? GROUPS[id][0] : null);

const field =
  "w-full rounded-lg border border-input bg-background px-3.5 py-3 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground";
const label = "mb-1.5 block text-sm text-muted-foreground";
const outlineBtn =
  "inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-40";
const option = (on: boolean) =>
  cn(
    "flex w-full items-center justify-between gap-3 rounded-lg border bg-background px-4 py-3.5 text-left text-base text-foreground transition-colors hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
    on ? "border-foreground" : "border-border",
  );

type State = {
  picked: string[];
  other: string;
  text: string;
  when: { date: string; start: string; end: string; timezone: string };
  place: { format: string; venue: string; address: string; link: string };
  num: string;
  money: { pricing: string; ticket_price: string; budget: string };
  csv: { name: string; rows: number; summary: string } | null;
};

const initial = (d?: Draft): State => ({
  picked: [],
  other: "",
  text: "",
  when: { date: "", start: "", end: "", timezone: "Europe/London" },
  place: { format: "", venue: "", address: "", link: "" },
  num: "",
  money: { pricing: "", ticket_price: "", budget: "" },
  csv: null,
  ...(d as Partial<State> | undefined),
});

export function QuestionCard({ question: q, draft, loading, canGoBack, onBack, onAnswer }: Props) {
  const [s, setS] = useState<State>(() => initial(draft));
  const set = (patch: Partial<State>) => setS((p) => ({ ...p, ...patch }));
  const speech = useSpeech((t) => onAnswer({ text: t }, s));
  const root = useRef<HTMLDivElement>(null);

  const choices = q.type === "choice" || q.type === "multi" ? [...(q.choices ?? []).slice(0, 6), OTHER] : [];

  const build = (st: State = s): AnswerPayload | null => {
    const fields: Facts = {};
    switch (q.type) {
      case "choice":
      case "multi": {
        const vals = st.picked.map((p) => (p === OTHER ? st.other.trim() : p)).filter(Boolean);
        if (!vals.length) return null;
        const v = vals.join(", ");
        if (q.id === "stage") fields.stage = /running|already/i.test(v) ? "Running" : "Planning";
        else {
          const k = singleKey(q.id);
          if (k) fields[k] = v;
        }
        return { text: v, fields };
      }
      case "text": {
        if (!st.text.trim()) return null;
        const k = singleKey(q.id);
        if (k) fields[k] = st.text.trim();
        return { text: st.text.trim(), fields };
      }
      case "when": {
        if (!st.when.date) return null;
        Object.assign(fields, Object.fromEntries(Object.entries(st.when).filter(([, v]) => v)));
        return { text: `On ${st.when.date} ${st.when.start}${st.when.end ? " to " + st.when.end : ""} (${st.when.timezone})`, fields };
      }
      case "place": {
        if (!st.place.format) return null;
        Object.assign(fields, Object.fromEntries(Object.entries(st.place).filter(([, v]) => v)));
        return { text: Object.values(st.place).filter(Boolean).join(", "), fields };
      }
      case "number": {
        if (!st.num) return null;
        fields.people = st.num;
        return { text: `${st.num} people`, fields };
      }
      case "money": {
        if (!st.money.pricing) return null;
        fields.pricing = st.money.pricing;
        if (st.money.ticket_price) fields.ticket_price = `£${st.money.ticket_price}`;
        if (st.money.budget) fields.budget = `£${st.money.budget}`;
        return {
          text: [st.money.pricing, st.money.ticket_price && `tickets £${st.money.ticket_price}`, st.money.budget && `budget £${st.money.budget}`]
            .filter(Boolean)
            .join(", "),
          fields,
        };
      }
      case "upload":
        if (!st.csv) return null;
        fields.guests = `${st.csv.rows} rows`;
        return { text: st.csv.summary, fields };
    }
  };

  const ready = !!build();
  const submit = () => {
    const a = build();
    if (a && !loading) onAnswer(a, s);
  };
  const skip = () => !loading && onAnswer({ text: "Skipped", skipped: true }, s);

  const pick = (c: string) => {
    if (q.type === "multi") {
      set({ picked: s.picked.includes(c) ? s.picked.filter((x) => x !== c) : [...s.picked, c] });
      return;
    }
    const next = { ...s, picked: [c] };
    setS(next);
    // Single choice moves on straight away, unless they need to type.
    if (c !== OTHER && !loading) {
      const a = build(next);
      if (a) onAnswer(a, next);
    }
  };

  // Keyboard: number keys pick options, Enter continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA");
      if (!typing && choices.length && /^[1-9]$/.test(e.key)) {
        const c = choices[Number(e.key) - 1];
        if (c) {
          e.preventDefault();
          pick(c);
        }
      } else if (e.key === "Enter" && !e.shiftKey && !(t && t.tagName === "BUTTON")) {
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const hint =
    q.type === "choice" ? "Pick one" : q.type === "multi" ? "Pick everything that applies" : null;

  return (
    <div ref={root} className={cn(loading && "pointer-events-none")}>
      <div className={cn("transition-opacity duration-200", loading && "opacity-40")}>
        <h2 className="text-question text-foreground">{q.text}</h2>
        <p className="mt-2 min-h-6 text-base text-muted-foreground">{q.helper || hint || "\u00a0"}</p>

        <div className="mt-8 space-y-2.5">
          {choices.length > 0 && (
            <>
              {q.helper && hint && <p className="text-sm text-muted-foreground">{hint}</p>}
              <div role={q.type === "multi" ? "group" : "radiogroup"} aria-label={q.text} className="grid gap-2.5">
                {choices.map((c, i) => {
                  const on = s.picked.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      role={q.type === "multi" ? "checkbox" : "radio"}
                      aria-checked={on}
                      onClick={() => pick(c)}
                      className={option(on)}
                    >
                      <span className="flex items-center gap-3">
                        <kbd className="hidden h-6 w-6 items-center justify-center rounded border border-border text-xs text-muted-foreground sm:inline-flex">
                          {i + 1}
                        </kbd>
                        {c}
                      </span>
                      {on && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
              {s.picked.includes(OTHER) && (
                <input
                  autoFocus
                  aria-label="Something else"
                  className={cn(field, "animate-rise")}
                  value={s.other}
                  onChange={(e) => set({ other: e.target.value })}
                  placeholder="Type it here"
                />
              )}
            </>
          )}

          {q.type === "text" && (
            <input autoFocus aria-label={q.text} className={field} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder="Type here" />
          )}

          {q.type === "when" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2"><span className={label}>Date</span>
                <input type="date" className={field} value={s.when.date} onChange={(e) => set({ when: { ...s.when, date: e.target.value } })} /></label>
              <label><span className={label}>Starts</span>
                <input type="time" className={field} value={s.when.start} onChange={(e) => set({ when: { ...s.when, start: e.target.value } })} /></label>
              <label><span className={label}>Ends</span>
                <input type="time" className={field} value={s.when.end} onChange={(e) => set({ when: { ...s.when, end: e.target.value } })} /></label>
              <label className="col-span-2"><span className={label}>Timezone</span>
                <select className={field} value={s.when.timezone} onChange={(e) => set({ when: { ...s.when, timezone: e.target.value } })}>
                  {["Europe/London", "Europe/Paris", "Africa/Lagos", "Africa/Nairobi", "America/New_York", "Asia/Dubai"].map((t) => <option key={t}>{t}</option>)}
                </select></label>
            </div>
          )}

          {q.type === "place" && (
            <>
              <div role="radiogroup" aria-label="Format" className="grid grid-cols-3 gap-2">
                {["In person", "Online", "Hybrid"].map((f) => (
                  <button key={f} type="button" role="radio" aria-checked={s.place.format === f} onClick={() => set({ place: { ...s.place, format: f } })}
                    className={cn(option(s.place.format === f), "justify-center px-2")}>{f}</button>
                ))}
              </div>
              {(s.place.format === "In person" || s.place.format === "Hybrid") && (
                <div className="animate-rise space-y-2.5">
                  <input aria-label="Venue name" className={field} placeholder="Venue name" value={s.place.venue} onChange={(e) => set({ place: { ...s.place, venue: e.target.value } })} />
                  <input aria-label="Address" className={field} placeholder="Address" value={s.place.address} onChange={(e) => set({ place: { ...s.place, address: e.target.value } })} />
                </div>
              )}
              {(s.place.format === "Online" || s.place.format === "Hybrid") && (
                <input aria-label="Meeting link" className={cn(field, "animate-rise")} placeholder="Meeting link" value={s.place.link} onChange={(e) => set({ place: { ...s.place, link: e.target.value } })} />
              )}
            </>
          )}

          {q.type === "number" && (
            <>
              <input type="number" min={1} autoFocus aria-label="Number of people" className={field} value={s.num} onChange={(e) => set({ num: e.target.value })} placeholder="Number of people" />
              <div className="flex flex-wrap gap-2">
                {(q.choices ?? []).slice(0, 4).map((c) => {
                  const v = c.replace(/\D/g, "");
                  return (
                    <button key={c} type="button" onClick={() => set({ num: v })}
                      className={cn("rounded-lg border px-4 py-2 text-sm font-medium transition-colors hover:border-foreground", s.num === v ? "border-foreground" : "border-border")}>{c}</button>
                  );
                })}
              </div>
            </>
          )}

          {q.type === "money" && (
            <>
              <div role="radiogroup" aria-label="Free or paid" className="grid grid-cols-2 gap-2">
                {["Free", "Paid"].map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={s.money.pricing === p} onClick={() => set({ money: { ...s.money, pricing: p } })}
                    className={cn(option(s.money.pricing === p), "justify-center")}>{p}</button>
                ))}
              </div>
              {s.money.pricing === "Paid" && (
                <label className="block animate-rise"><span className={label}>Ticket price in £, optional</span>
                  <input type="number" min={0} className={field} value={s.money.ticket_price} onChange={(e) => set({ money: { ...s.money, ticket_price: e.target.value } })} /></label>
              )}
              <label className="block"><span className={label}>Budget in £, optional</span>
                <input type="number" min={0} className={field} value={s.money.budget} onChange={(e) => set({ money: { ...s.money, budget: e.target.value } })} /></label>
            </>
          )}

          {q.type === "upload" && (
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground transition-colors hover:border-foreground focus-within:border-foreground">
              <Upload className="h-5 w-5" />
              <span className="text-foreground">{s.csv ? s.csv.name : "Drop a CSV here, or choose a file"}</span>
              {s.csv && <span className="text-sm">{s.csv.rows} rows</span>}
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const lines = (await f.text()).trim().split(/\r?\n/);
                const rows = Math.max(0, lines.length - 1);
                const summary = `Uploaded ${f.name}, ${rows} rows. Columns: ${lines[0] ?? ""}. First rows:\n${lines.slice(1, 6).join("\n")}`.slice(0, 3500);
                set({ csv: { name: f.name, rows, summary } });
              }} />
            </label>
          )}
        </div>

        {speech.listening && (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-border px-4 py-3 text-sm text-foreground">
            <span className="inline-block h-2 w-2 animate-breathe rounded-full bg-foreground" />
            {speech.interim || "Listening"}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          {speech.supported && (
            <button type="button" onClick={speech.listening ? speech.stop : speech.start} className={outlineBtn}>
              {speech.listening ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-4 w-4" />}
              {speech.listening ? "Stop" : "Speak instead"}
            </button>
          )}
          {q.escape && (
            <button type="button" onClick={() => onAnswer({ text: q.escape!, escaped: true }, s)} className={outlineBtn}>
              {q.escape}
            </button>
          )}
        </div>
      </div>

      <div className="mt-10 flex items-center gap-2 border-t border-border pt-5">
        <button type="button" onClick={onBack} disabled={!canGoBack} className={outlineBtn}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        {loading && <span aria-live="polite" className="ml-1 h-1.5 w-1.5 animate-breathe rounded-full bg-foreground" />}
        <div className="ml-auto flex gap-2">
          {q.id !== "stage" && (
            <button type="button" onClick={skip} className={outlineBtn}>Skip</button>
          )}
          <button type="button" onClick={submit} disabled={!ready || loading}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-30">
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
