import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Mic, Square, Upload } from "lucide-react";
import { GROUPS, type AnswerPayload, type Facts, type Question } from "@/lib/onboarding.logic";
import { useSpeech } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";

type Props = {
  question: Question;
  loading: boolean;
  canGoBack: boolean;
  onBack: () => void;
  onAnswer: (a: AnswerPayload) => void;
};

const singleKey = (id: string) => (GROUPS[id]?.length === 1 ? GROUPS[id][0] : null);

const fieldCls =
  "w-full rounded-xl border border-input bg-card px-4 py-3 text-base text-foreground outline-none transition focus:border-accent focus:ring-2 focus:ring-ring/30";
const labelCls = "mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground";

export function QuestionCard({ question: q, loading, canGoBack, onBack, onAnswer }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [when, setWhen] = useState({ date: "", start: "", end: "", timezone: "Europe/London" });
  const [place, setPlace] = useState({ format: "", venue: "", address: "", link: "" });
  const [num, setNum] = useState("");
  const [money, setMoney] = useState({ pricing: "", ticket_price: "", budget: "" });
  const [csv, setCsv] = useState<{ name: string; rows: number } | null>(null);
  const speech = useSpeech((t) => onAnswer({ text: t }));

  useEffect(() => {
    setPicked([]);
    setText("");
    setNum("");
    setCsv(null);
  }, [q.id, q.text]);

  const build = (): AnswerPayload | null => {
    const fields: Facts = {};
    switch (q.type) {
      case "fork":
      case "choice": {
        const v = picked[0];
        if (!v) return null;
        if (q.id === "stage") fields.stage = /running|already/i.test(v) ? "Running" : "Planning";
        else {
          const k = singleKey(q.id);
          if (k) fields[k] = v;
        }
        return { text: v, fields };
      }
      case "multi": {
        if (!picked.length) return null;
        const v = picked.join(", ");
        const k = singleKey(q.id);
        if (k) fields[k] = v;
        return { text: v, fields };
      }
      case "text": {
        if (!text.trim()) return null;
        const k = singleKey(q.id);
        if (k) fields[k] = text.trim();
        return { text: text.trim(), fields };
      }
      case "when": {
        if (!when.date) return null;
        Object.assign(fields, Object.fromEntries(Object.entries(when).filter(([, v]) => v)));
        return { text: `On ${when.date} ${when.start}${when.end ? " to " + when.end : ""} (${when.timezone})`, fields };
      }
      case "place": {
        if (!place.format) return null;
        Object.assign(fields, Object.fromEntries(Object.entries(place).filter(([, v]) => v)));
        return { text: [place.format, place.venue, place.address, place.link].filter(Boolean).join(", "), fields };
      }
      case "number": {
        if (!num) return null;
        fields.people = num;
        return { text: `${num} people`, fields };
      }
      case "money": {
        if (!money.pricing) return null;
        fields.pricing = money.pricing;
        if (money.ticket_price) fields.ticket_price = `£${money.ticket_price}`;
        if (money.budget) fields.budget = `£${money.budget}`;
        return {
          text: [money.pricing, money.ticket_price && `tickets £${money.ticket_price}`, money.budget && `budget £${money.budget}`]
            .filter(Boolean)
            .join(", "),
          fields,
        };
      }
      case "upload":
        if (!csv) return null;
        return { text: `Uploaded ${csv.name} with ${csv.rows} rows`, fields };
    }
  };

  const ready = !!build();
  const submit = () => {
    const a = build();
    if (a && !loading) onAnswer(a);
  };

  const toggle = (c: string) => {
    if (q.type === "multi") {
      setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
      return;
    }
    setPicked([c]);
    // Single choice: move on straight away.
    if (loading) return;
    const fields: Facts = {};
    if (q.id === "stage") fields.stage = /running|already/i.test(c) ? "Running" : "Planning";
    else {
      const k = singleKey(q.id);
      if (k) fields[k] = c;
    }
    onAnswer({ text: c, fields });
  };

  const choiceBtn = (c: string, big = false) => (
    <button
      key={c}
      type="button"
      onClick={() => toggle(c)}
      aria-pressed={picked.includes(c)}
      className={cn(
        "rounded-2xl border bg-card text-left font-medium text-foreground transition hover:border-foreground/40",
        big ? "p-6 font-display text-xl" : "px-4 py-3.5 text-base",
        picked.includes(c) ? "border-accent ring-2 ring-accent/30" : "border-border",
      )}
    >
      {c}
    </button>
  );

  return (
    <div className={cn("relative rounded-3xl border border-border bg-card p-6 shadow-card sm:p-8", loading && "pointer-events-none")}>
      <div key={q.id + q.text} className={cn("animate-rise transition-opacity", loading && "opacity-40")}>
        <h2 className="font-display text-3xl leading-tight text-foreground sm:text-4xl">{q.text}</h2>
        {q.helper && <p className="mt-2 text-muted-foreground">{q.helper}</p>}

        <div className="mt-7 space-y-3">
          {q.type === "fork" && <div className="grid gap-3 sm:grid-cols-2">{(q.choices ?? []).map((c) => choiceBtn(c, true))}</div>}
          {(q.type === "choice" || q.type === "multi") && (
            <div className="grid gap-2.5 sm:grid-cols-2">{(q.choices ?? []).slice(0, 6).map((c) => choiceBtn(c))}</div>
          )}
          {q.type === "text" && (
            <input
              autoFocus
              className={fieldCls}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Type here"
            />
          )}
          {q.type === "when" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2"><span className={labelCls}>Date</span>
                <input type="date" className={fieldCls} value={when.date} onChange={(e) => setWhen({ ...when, date: e.target.value })} /></label>
              <label><span className={labelCls}>Starts</span>
                <input type="time" className={fieldCls} value={when.start} onChange={(e) => setWhen({ ...when, start: e.target.value })} /></label>
              <label><span className={labelCls}>Ends</span>
                <input type="time" className={fieldCls} value={when.end} onChange={(e) => setWhen({ ...when, end: e.target.value })} /></label>
              <label className="sm:col-span-2"><span className={labelCls}>Timezone</span>
                <select className={fieldCls} value={when.timezone} onChange={(e) => setWhen({ ...when, timezone: e.target.value })}>
                  {["Europe/London", "Europe/Paris", "Africa/Lagos", "Africa/Nairobi", "America/New_York", "Asia/Dubai"].map((t) => <option key={t}>{t}</option>)}
                </select></label>
            </div>
          )}
          {q.type === "place" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {["In person", "Online", "Hybrid"].map((f) => (
                  <button key={f} type="button" onClick={() => setPlace({ ...place, format: f })}
                    className={cn("rounded-xl border bg-card px-3 py-3 font-medium transition", place.format === f ? "border-accent ring-2 ring-accent/30" : "border-border")}>{f}</button>
                ))}
              </div>
              {(place.format === "In person" || place.format === "Hybrid") && (
                <>
                  <input className={fieldCls} placeholder="Venue name" value={place.venue} onChange={(e) => setPlace({ ...place, venue: e.target.value })} />
                  <input className={fieldCls} placeholder="Address" value={place.address} onChange={(e) => setPlace({ ...place, address: e.target.value })} />
                </>
              )}
              {(place.format === "Online" || place.format === "Hybrid") && (
                <input className={fieldCls} placeholder="Meeting link" value={place.link} onChange={(e) => setPlace({ ...place, link: e.target.value })} />
              )}
            </>
          )}
          {q.type === "number" && (
            <>
              <input type="number" min={1} autoFocus className={fieldCls} value={num} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="Number of people" />
              <div className="flex flex-wrap gap-2">
                {(q.choices ?? []).slice(0, 4).map((c) => (
                  <button key={c} type="button" onClick={() => setNum(c.replace(/\D/g, ""))}
                    className={cn("rounded-full border px-4 py-1.5 text-sm font-medium", num === c.replace(/\D/g, "") ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card")}>{c}</button>
                ))}
              </div>
            </>
          )}
          {q.type === "money" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {["Free", "Paid"].map((p) => (
                  <button key={p} type="button" onClick={() => setMoney({ ...money, pricing: p })}
                    className={cn("rounded-xl border bg-card px-3 py-3 font-medium", money.pricing === p ? "border-accent ring-2 ring-accent/30" : "border-border")}>{p}</button>
                ))}
              </div>
              {money.pricing === "Paid" && (
                <label className="block"><span className={labelCls}>Ticket price, £ (optional)</span>
                  <input type="number" min={0} className={fieldCls} value={money.ticket_price} onChange={(e) => setMoney({ ...money, ticket_price: e.target.value })} /></label>
              )}
              <label className="block"><span className={labelCls}>Budget, £ (optional)</span>
                <input type="number" min={0} className={fieldCls} value={money.budget} onChange={(e) => setMoney({ ...money, budget: e.target.value })} /></label>
            </>
          )}
          {q.type === "upload" && (
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/50 p-10 text-center text-muted-foreground hover:border-accent">
              <Upload className="h-6 w-6" />
              <span>{csv ? `${csv.name}, ${csv.rows} rows` : "Drop a spreadsheet (CSV) here, or click to choose"}</span>
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const t = await f.text();
                setCsv({ name: f.name, rows: Math.max(0, t.trim().split(/\r?\n/).length - 1) });
              }} />
            </label>
          )}
        </div>

        {speech.listening && (
          <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm text-foreground">
            <span className="mr-2 inline-block h-2 w-2 animate-breathe rounded-full bg-accent" />
            {speech.interim || "Listening…"}
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-2">
          {canGoBack && (
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          )}
          {speech.supported && (
            <button type="button" onClick={speech.listening ? speech.stop : speech.start}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:border-foreground/40">
              {speech.listening ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-4 w-4" />}
              {speech.listening ? "Stop" : "Speak instead"}
            </button>
          )}
          {q.escape && (
            <button type="button" onClick={() => onAnswer({ text: q.escape!, escaped: true })}
              className="rounded-full px-4 py-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {q.escape}
            </button>
          )}
          <button type="button" onClick={submit} disabled={!ready}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-30">
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      {loading && (
        <div className="absolute inset-x-8 bottom-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="h-1.5 w-1.5 animate-breathe rounded-full bg-accent" /> Thinking about the next question
        </div>
      )}
    </div>
  );
}
