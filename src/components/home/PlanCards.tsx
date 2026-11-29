import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Camera, Check, ChevronLeft, ChevronRight, CircleDot, DoorOpen, Handshake, UsersRound } from "lucide-react";
import { type Event } from "@/lib/event";
import { crewSummary, dueLabel, gbp, isoDay, monthGrids, shortDay, sponsorSummary, type Guest, type Milestone } from "@/lib/event-home";
import { PeopleTable } from "@/components/home/PeopleTable";
import { Bar } from "@/components/home/parts";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

/* ---------- People: guests and sponsors in one place ---------- */

export function SponsorStrip({ people, onOpen }: { people: Guest[]; onOpen: () => void }) {
  const s = sponsorSummary(people);
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl border bg-background px-4 py-3 text-left transition-colors hover:border-primary/30">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><Handshake className="size-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{gbp(s.confirmedAmount)} from sponsors so far</span>
        <span className="block truncate text-sm text-muted-foreground">{gbp(s.possibleAmount)} in talks, {s.notContacted} not contacted yet</span>
      </span>
      <span className="shrink-0 text-sm font-medium text-primary">See sponsors</span>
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

const ROLE_ICON: Record<string, typeof DoorOpen> = { "Door and check in": DoorOpen, Photography: Camera };

export function CrewCard({ event, onDone }: { event: Event; onDone: Notify }) {
  const c = crewSummary(event);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Crew</h2>
        <span className="text-sm text-muted-foreground">{c.filled} of {c.needed} shifts filled</span>
      </div>
      <div className="rounded-2xl border bg-background p-4">
        <ul className="space-y-3">
          {event.volunteers.roles.map((r) => {
            const Icon = ROLE_ICON[r.role] ?? UsersRound;
            const full = r.filled >= r.needed;
            return (
              <li key={r.role} className="flex items-center gap-3">
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", full ? "bg-[var(--success-soft)] text-[var(--success)]" : "bg-muted text-muted-foreground")}><Icon className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{r.role}</span>
                    <span className={cn("shrink-0 tabular-nums", full ? "text-[var(--success)]" : "text-muted-foreground")}>{full ? "Full" : `${r.filled} of ${r.needed}`}</span>
                  </span>
                  <Bar value={r.needed ? Math.round((Math.min(r.filled, r.needed) / r.needed) * 100) : 0} className="mt-1.5" />
                </span>
              </li>
            );
          })}
        </ul>
        {!c.full && (
          <button onClick={() => onDone(`Call out for ${c.open} more crew drafted for you to check`)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-muted py-2.5 text-sm font-medium hover:bg-accent">
            <UsersRound className="size-4" />Find {c.open} more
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
    <button onClick={onOpen} className="mt-4 flex w-full flex-wrap items-center gap-2 rounded-2xl bg-white/[0.07] px-3 py-2.5 text-left text-sm ring-1 ring-white/10 transition-colors hover:bg-white/10">
      <span className="text-white/60">Coming up</span>
      {items.map((m) => (
        <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1">
          <span className={cn("size-1.5 rounded-full", m.status === "late" ? "bg-[oklch(0.8_0.15_60)]" : "bg-[var(--lime)]")} />
          <span className="font-medium">{m.label}</span>
          <span className="text-white/60">{dueLabel(m.date, now)}</span>
        </span>
      ))}
      <span className="ml-auto text-white/60">Timeline</span>
    </button>
  );
}

const DOT = { done: "bg-[var(--success)]", late: "bg-[var(--warning)]", next: "bg-primary", later: "bg-muted-foreground/50" } as const;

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
        <h2 className="text-lg font-semibold tracking-tight">Timeline</h2>
        <span className="text-sm text-muted-foreground">{items.filter((m) => m.status === "done").length} of {items.length} settled</span>
      </div>
      <div className="grid gap-3 rounded-2xl border bg-background p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:gap-5">
        {month && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <button onClick={() => setMi(idx - 1)} disabled={idx === 0} aria-label="Previous month" className="flex size-7 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-30"><ChevronLeft className="size-4" /></button>
              <span className="text-sm font-medium">{month.label}</span>
              <button onClick={() => setMi(idx + 1)} disabled={idx >= months.length - 1} aria-label="Next month" className="flex size-7 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-30"><ChevronRight className="size-4" /></button>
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
                      "relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm tabular-nums transition-colors",
                      isEvent ? "bg-[var(--lime)] font-semibold text-[oklch(0.2_0.04_275)]" : ms.length ? "font-medium hover:bg-muted" : "text-muted-foreground",
                      d < today && !isEvent && "opacity-50",
                      d === today && !isEvent && "ring-1 ring-foreground/40",
                      picked === d && "ring-2 ring-primary",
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
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-2 overflow-hidden text-sm text-muted-foreground">
                  {shortDay(picked as string)}: {pickedItems.map((m) => m.label).join(", ")}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        )}
        <ol className="relative space-y-0.5 sm:border-l sm:pl-5">
          {items.map((m) => (
            <li key={m.id} className={cn("flex items-start gap-3 rounded-xl px-2 py-2", m.status === "next" && "bg-accent/60", picked === m.date && "ring-1 ring-primary/40")}>
              <span className="mt-0.5 shrink-0">
                {m.status === "done" ? <Check className="size-4 text-[var(--success)]" /> : m.status === "late" ? <AlertCircle className="size-4 text-[var(--warning)]" /> : <CircleDot className={cn("size-4", m.status === "next" ? "text-primary" : "text-muted-foreground/60")} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-sm font-medium", m.status === "done" && "text-muted-foreground line-through decoration-muted-foreground/40")}>{m.label}</span>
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
