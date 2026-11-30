import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, ChevronLeft, ChevronRight, CircleDot, Handshake, UsersRound } from "lucide-react";
import { type Event } from "@/lib/event";
import { crewByRole, crewShifts, crewTodoLine, crewTodoSummary, dueLabel, gbp, isoDay, monthGrids, shortDay, sponsorSummary, type CrewMember, type Guest, type Milestone } from "@/lib/event-home";
import { ROLE_ICON } from "@/components/home/CrewSheet";
import { PeopleTable } from "@/components/home/PeopleTable";
import { Bar, EASE_OUT } from "@/components/home/parts";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

/* ---------- People: guests and sponsors in one place ---------- */

export function SponsorStrip({ people, onOpen }: { people: Guest[]; onOpen: () => void }) {
  const s = sponsorSummary(people);
  return (
    <button onClick={onOpen} className="surface surface-hover flex w-full items-center gap-3 rounded-lg px-3.5 py-3 text-left">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted-foreground"><Handshake className="size-3.5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{gbp(s.confirmedAmount)} from sponsors so far</span>
        <span className="block truncate text-[13px] text-muted-foreground">{gbp(s.possibleAmount)} in talks, {s.notContacted} not contacted yet</span>
      </span>
      <span className="shrink-0 text-[13px] text-muted-foreground">See sponsors</span>
    </button>
  );
}

/** A few rows of the People table on the home, missing details first so the fill shows straight away. */
export function PeoplePreview({ people, setPeople, onOpen, onDone }: { people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; onOpen: (id: string) => void; onDone: Notify }) {
  // Rows stay where they started while cells fill, so nothing jumps.
  const [order] = useState(() => [...people].sort((a, b) => Number(a.enriched) - Number(b.enriched)).slice(0, 5).map((p) => p.id));
  const rows = order.map((id) => people.find((p) => p.id === id)).filter((p): p is Guest => !!p);
  return <PeopleTable people={rows} setPeople={setPeople} onOpen={onOpen} onDone={onDone} title="Missing details first" />;
}

/* ---------- Crew: helpers and shifts, kept apart from People ---------- */

export function CrewCard({ event, crew, onOpen, onDone }: { event: Event; crew: CrewMember[]; onOpen: () => void; onDone: Notify }) {
  const c = crewShifts(event, crew);
  const todo = crewTodoSummary(crew);
  return (
    <section>
      <button onClick={onOpen} className="group mb-3 flex w-full items-baseline justify-between text-left">
        <h2 className="flex items-center gap-0.5 text-sm font-semibold group-hover:underline group-hover:underline-offset-4">Crew<ChevronRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></h2>
        <span className="text-[13px] text-muted-foreground">{c.filled} of {c.needed} shifts filled</span>
      </button>
      <div className="surface rounded-lg p-3.5">
        <button onClick={onOpen} aria-label="Open crew" className="-m-1.5 block w-[calc(100%+0.75rem)] rounded-md p-1.5 text-left transition-colors hover:bg-muted/50">
          <ul className="flex flex-col gap-3">
            {crewByRole(event, crew).map((r) => {
              const Icon = ROLE_ICON[r.role] ?? UsersRound;
              const full = r.filled >= r.needed;
              return (
                <li key={r.role} className="flex items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted-foreground"><Icon className="size-3.5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{r.role}</span>
                      <span className="shrink-0 tabular-nums text-[13px] text-muted-foreground">{full ? "Full" : `${r.filled} of ${r.needed}`}</span>
                    </span>
                    <Bar value={r.needed ? Math.round((Math.min(r.filled, r.needed) / r.needed) * 100) : 0} className="mt-1.5" />
                  </span>
                </li>
              );
            })}
          </ul>
          <span className="mt-3 flex items-center justify-between gap-2 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              {todo.items > 0 && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
              <span className="truncate">{crewTodoLine(crew)}</span>
            </span>
            <span className="flex shrink-0 items-center gap-0.5 font-medium">See crew<ChevronRight className="size-3.5" /></span>
          </span>
        </button>
        {!c.full && (
          <button onClick={() => onDone(`Call out for ${c.open} more crew drafted for you to check`)} className="mt-3.5 flex h-8 w-full items-center justify-center gap-2 rounded-md rim-pale text-[13px] font-medium">
            <UsersRound className="size-3.5" />Find {c.open} more
          </button>
        )}
      </div>
    </section>
  );
}

/* ---------- Timeline: when each thing gets settled ---------- */

/** Under the countdown: the next two things to settle, tap to see the whole timeline. */
export function TimelineStrip({ items, now, onOpen }: { items: Milestone[]; now: Date | null; onOpen: () => void }) {
  if (!items.length || !now) return null;
  return (
    <button onClick={onOpen} className="mt-3 flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border px-3 py-2 text-left text-[13px] transition-colors hover:bg-muted/50">
      <span className="text-muted-foreground">Coming up</span>
      {items.map((m) => (
        <span key={m.id} className="inline-flex items-center gap-1.5">
          <span className={cn("size-1.5 rounded-full", m.status === "late" ? "bg-primary" : "bg-foreground/40")} />
          <span className="font-medium">{m.label}</span>
          <span className="text-muted-foreground">{dueLabel(m.date, now)}</span>
        </span>
      ))}
      <span className="ml-auto text-muted-foreground">Timeline</span>
    </button>
  );
}

const DOT = { done: "bg-foreground/40", late: "bg-primary", next: "bg-primary", later: "bg-muted-foreground/40" } as const;

export function TimelineCard({ event, items, now }: { event: Event; items: Milestone[]; now: Date | null }) {
  const today = now ? isoDay(now) : event.date;
  const months = useMemo(() => monthGrids(today < event.date ? today : event.date, event.date, 3), [today, event.date]);
  const focusDate = items.find((m) => m.status === "next" || m.status === "late")?.date ?? event.date;
  const startAt = Math.max(0, months.findIndex((g) => g.weeks.some((w) => w.includes(focusDate))));
  const [mi, setMi] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const idx = Math.min(mi ?? startAt, months.length - 1);
  const month = months[idx];
  const byDate = useMemo(() => {
    const map = new Map<string, Milestone[]>();
    items.forEach((m) => map.set(m.date, [...(map.get(m.date) ?? []), m]));
    return map;
  }, [items]);
  const pickedItems = picked ? byDate.get(picked) ?? [] : [];

  return (
    <section id="timeline" className="scroll-mt-6">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Timeline</h2>
        <span className="text-[13px] text-muted-foreground">{items.filter((m) => m.status === "done").length} of {items.length} settled</span>
      </div>
      <div className="grid gap-3 surface rounded-lg p-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:gap-5">
        {month && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <button onClick={() => setMi(idx - 1)} disabled={idx === 0} aria-label="Previous month" className="flex size-7 items-center justify-center rounded-md hover:bg-muted disabled:opacity-30"><ChevronLeft className="size-4" /></button>
              <span className="text-sm font-medium">{month.label}</span>
              <button onClick={() => setMi(idx + 1)} disabled={idx >= months.length - 1} aria-label="Next month" className="flex size-7 items-center justify-center rounded-md hover:bg-muted disabled:opacity-30"><ChevronRight className="size-4" /></button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] text-muted-foreground">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="py-1">{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {month.weeks.flat().map((d, i) => {
                if (!d) return <span key={i} />;
                const ms = byDate.get(d) ?? [];
                const isEvent = d === event.date;
                return (
                  <button
                    key={d}
                    onClick={() => setPicked(ms.length ? (picked === d ? null : d) : null)}
                    aria-label={`${shortDay(d)}${ms.length ? `: ${ms.map((m) => m.label).join(", ")}` : ""}`}
                    className={cn(
                      "relative flex aspect-square flex-col items-center justify-center rounded-md text-[13px] tabular-nums transition-colors",
                      isEvent ? "bg-foreground font-medium text-background" : ms.length ? "font-medium hover:bg-muted" : "text-muted-foreground",
                      d < today && !isEvent && "opacity-50",
                      d === today && !isEvent && "ring-1 ring-foreground/40",
                      picked === d && "ring-1 ring-primary",
                    )}
                  >
                    {Number(d.slice(8))}
                    {ms.length > 0 && !isEvent && (
                      <span className="absolute bottom-1 flex gap-0.5">{ms.map((m) => <span key={m.id} className={cn("size-1 rounded-full", DOT[m.status])} />)}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <AnimatePresence initial={false}>
              {pickedItems.length > 0 && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="mt-2 overflow-hidden text-[13px] text-muted-foreground">
                  {shortDay(picked as string)}: {pickedItems.map((m) => m.label).join(", ")}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        )}
        <ol className="relative flex flex-col gap-0.5 sm:border-l sm:pl-5">
          {items.map((m) => (
            <li key={m.id} className={cn("flex items-start gap-3 rounded-md px-2 py-2", m.status === "next" && "bg-muted", picked === m.date && "ring-1 ring-primary/40")}>
              <span className="mt-0.5 shrink-0">
                {m.status === "done" ? <Check className="size-3.5 text-muted-foreground" /> : m.status === "late" ? <AlertCircle className="size-3.5 text-primary" /> : <CircleDot className={cn("size-3.5", m.status === "next" ? "text-primary" : "text-muted-foreground/60")} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-[13px] font-medium", m.status === "done" && "text-muted-foreground line-through decoration-muted-foreground/40")}>{m.label}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{shortDay(m.date)}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {m.status === "done" ? "Done" : now ? `${dueLabel(m.date, now).replace(/^./, (c) => c.toUpperCase())}. ${m.detail}` : m.detail}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
