import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { shortDate } from "@/lib/onboarding.logic";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function InlineCalendar({ onConfirm, initial }: { onConfirm: (iso: string) => void; initial?: string | undefined }) {
  const now = new Date();
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const start = initial && /^\d{4}-\d{2}-\d{2}$/.test(initial) ? initial : null;
  const [y, setY] = useState(start ? Number(start.slice(0, 4)) : now.getFullYear());
  const [m, setM] = useState(start ? Number(start.slice(5, 7)) - 1 : now.getMonth());
  const [sel, setSel] = useState<string | null>(start);
  const cells = useMemo(() => {
    const first = (new Date(y, m, 1).getDay() + 6) % 7;
    const n = new Date(y, m + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)] as (number | null)[];
  }, [y, m]);
  const atStart = y === now.getFullYear() && m === now.getMonth();
  const shift = (d: number) => {
    const t = new Date(y, m + d, 1);
    setY(t.getFullYear());
    setM(t.getMonth());
  };
  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() + i);
  const selCls = "rounded-md border border-muted-foreground/30 bg-primary px-2 py-1 text-sm text-primary-foreground outline-none";

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="w-full max-w-[320px] rounded-xl border border-muted-foreground/25 bg-primary-foreground/5 p-3">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Previous month" disabled={atStart} onClick={() => shift(-1)} className="rounded p-1 disabled:opacity-30">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex gap-2">
            <select aria-label="Month" className={selCls} value={m} onChange={(e) => setM(Number(e.target.value))}>
              {MONTHS.map((n, i) => (
                <option key={n} value={i} disabled={y === now.getFullYear() && i < now.getMonth()}>{n}</option>
              ))}
            </select>
            <select aria-label="Year" className={selCls} value={y} onChange={(e) => setY(Number(e.target.value))}>
              {years.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="rounded p-1">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {DAYS.map((d) => <span key={d} className="py-1 text-[11px] text-muted-foreground">{d}</span>)}
          {cells.map((d, i) => {
            if (d == null) return <span key={`e${i}`} />;
            const v = iso(y, m, d);
            const past = v < today;
            const on = v === sel;
            return (
              <button
                key={v}
                type="button"
                disabled={past}
                onClick={() => setSel(v)}
                className={cn(
                  "relative mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sm transition-colors",
                  past ? "text-muted-foreground/40" : "hover:bg-primary-foreground/10",
                  on && "bg-accent-glow text-primary hover:bg-accent-glow",
                )}
              >
                {d}
                {v === today && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-accent-glow" />}
              </button>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        disabled={!sel}
        onClick={() => sel && onConfirm(sel)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent-glow px-4 py-2 text-sm font-medium text-primary disabled:bg-transparent disabled:text-muted-foreground disabled:outline disabled:outline-1 disabled:outline-muted-foreground/40"
      >
        {sel ? <>Confirm {shortDate(sel)} <ArrowRight className="h-4 w-4" /></> : "Pick a date"}
      </button>
    </div>
  );
}
