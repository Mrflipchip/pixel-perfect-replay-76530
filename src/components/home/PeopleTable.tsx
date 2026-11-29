import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Linkedin, Globe, Pencil, Play, RotateCw, Star, Loader2 } from "lucide-react";
import { SPONSOR_STAGE_LABEL, detailLine, fillPlan, gbp, type DetailSource, type Guest } from "@/lib/event-home";
import { Initials, STATUS_LABEL } from "@/components/home/GuestSheet";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;
type Cell = { state: "idle" } | { state: "running"; label: string } | { state: "failed"; reason: string; attempt: number } | { state: "done"; source: DetailSource; fresh: boolean };

const STEP_MS = 900;
const AT_ONCE = 2;

/**
 * People as a table, with one column that fills itself in: press Fill column and each empty cell
 * looks the person up, two at a time, then settles into a one line answer with where it came from.
 */
export function PeopleTable({ people, setPeople, onOpen, onDone, limit, title = "People" }: { people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; onOpen: (id: string) => void; onDone: Notify; limit?: number; title?: string }) {
  const [cells, setCells] = useState<Record<string, Cell>>({});
  const [prompt, setPrompt] = useState("Role and company");
  const [editing, setEditing] = useState(false);
  const queue = useRef<string[]>([]);
  const busy = useRef(0);
  const attempts = useRef<Record<string, number>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const peopleRef = useRef(people);
  peopleRef.current = people;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  const setCell = (id: string, c: Cell) => setCells((all) => ({ ...all, [id]: c }));

  const pump = () => {
    while (busy.current < AT_ONCE && queue.current.length) {
      const id = queue.current.shift() as string;
      const p = peopleRef.current.find((x) => x.id === id);
      if (!p) continue;
      busy.current += 1;
      const attempt = attempts.current[id] ?? 0;
      const { steps, result } = fillPlan(p, attempt);
      steps.forEach((label, i) => later(() => setCell(id, { state: "running", label }), i * STEP_MS));
      later(() => {
        busy.current -= 1;
        attempts.current[id] = attempt + 1;
        if (result.ok) {
          setPeople((all) => all.map((x) => (x.id === id ? { ...x, enriched: true, role: result.role } : x)));
          setCell(id, { state: "done", source: result.source, fresh: true });
        } else {
          setCell(id, { state: "failed", reason: result.reason, attempt: attempt + 1 });
        }
        pump();
      }, steps.length * STEP_MS + 250);
    }
  };

  const run = (ids: string[]) => {
    const fresh = ids.filter((id) => !queue.current.includes(id) && cells[id]?.state !== "running");
    if (!fresh.length) return;
    fresh.forEach((id) => setCell(id, { state: "running", label: "Waiting" }));
    queue.current.push(...fresh);
    pump();
  };

  const empty = people.filter((p) => !p.enriched && cells[p.id]?.state !== "running").map((p) => p.id);
  const running = Object.values(cells).filter((c) => c.state === "running").length;
  const filled = people.filter((p) => p.enriched).length;
  const rows = limit ? people.slice(0, limit) : people;

  return (
    <div className="overflow-hidden rounded-3xl border bg-background shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-baseline gap-2">
          <h3 className="font-semibold tracking-tight">{title}</h3>
          <span className="text-sm text-muted-foreground">{people.length} {people.length === 1 ? "row" : "rows"}, {filled} filled in</span>
        </div>
        <button
          onClick={() => (empty.length ? run(empty) : onDone("Everyone's details are filled in"))}
          disabled={running > 0}
          className="flex items-center gap-1.5 rounded-xl bg-foreground px-3 py-1.5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5 fill-current" />}
          {running ? `Filling ${running}` : empty.length ? `Fill column (${empty.length})` : "All filled"}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Person</th>
              <th className="px-3 py-2 font-medium">Company</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="min-w-56 border-l px-3 py-2 font-medium">
                <span className="flex items-center gap-1.5 text-foreground"><Linkedin className="size-3.5 text-primary" />Details</span>
                {editing ? (
                  <input autoFocus value={prompt} onChange={(e) => setPrompt(e.target.value)} onBlur={() => setEditing(false)} onKeyDown={(e) => e.key === "Enter" && setEditing(false)} aria-label="What to find" className="mt-0.5 w-full rounded-md border bg-background px-1.5 py-0.5 text-xs font-normal text-foreground outline-none" />
                ) : (
                  <button onClick={() => setEditing(true)} className="group mt-0.5 flex items-center gap-1 text-xs font-normal hover:text-foreground">
                    Find: {prompt}<Pencil className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const i = people.indexOf(p);
              const c: Cell = cells[p.id] ?? (p.enriched ? { state: "done", source: "LinkedIn", fresh: false } : { state: "idle" });
              return (
                <tr key={p.id} className="group border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    <button onClick={() => onOpen(p.id)} className="flex items-center gap-2.5 text-left">
                      <Initials name={p.name} i={i} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 font-medium">{p.name}{p.vip && <Star className="size-3 fill-[var(--warning)] text-[var(--warning)]" />}</span>
                        {p.sponsor && <span className="block text-xs text-muted-foreground">Sponsor contact</span>}
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white" style={{ backgroundColor: `oklch(0.55 0.13 ${(p.company.length * 37) % 360})` }}>{p.company[0]}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.company}</span>
                        <span className="block truncate text-xs text-muted-foreground">{p.industry}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    {p.sponsor ? (
                      <span className="flex flex-col gap-0.5">
                        <Pill tone={p.sponsor.stage === "confirmed" ? "good" : p.sponsor.stage === "talking" ? "warn" : "quiet"}>{SPONSOR_STAGE_LABEL[p.sponsor.stage]}</Pill>
                        <span className="text-xs text-muted-foreground">{p.sponsor.tier}, {gbp(p.sponsor.amount)}</span>
                      </span>
                    ) : (
                      <Pill tone={p.status === "invited" ? "warn" : "good"}>{STATUS_LABEL[p.status]}</Pill>
                    )}
                  </td>
                  <td className="border-l px-3 py-2.5">
                    <DetailCell p={p} c={c} onRun={() => run([p.id])} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5 text-xs text-muted-foreground">
        <span>Details from LinkedIn, with company websites as backup. Sample people.</span>
        {limit && people.length > limit && <span>{people.length - limit} more</span>}
      </div>
    </div>
  );
}

function DetailCell({ p, c, onRun }: { p: Guest; c: Cell; onRun: () => void }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-2">
      <AnimatePresence mode="wait" initial={false}>
        {c.state === "running" ? (
          <motion.span key="run" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5">
            <span className="size-1.5 shrink-0 animate-breathe rounded-full bg-primary" />
            <span className="text-shimmer truncate">{c.label}</span>
          </motion.span>
        ) : c.state === "failed" ? (
          <motion.span key="fail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 text-[var(--warning)]">
            <AlertCircle className="size-3.5 shrink-0" /><span className="truncate">Failed: {c.reason.toLowerCase()}</span>
          </motion.span>
        ) : c.state === "done" ? (
          <motion.span key="done" initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="min-w-0">
            <span className="flex items-center gap-1.5">
              {c.fresh && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}><Check className="size-3.5 text-[var(--success)]" /></motion.span>}
              <span className="truncate">{detailLine(p)}</span>
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {c.source === "LinkedIn" ? <Linkedin className="size-3" /> : <Globe className="size-3" />}{c.source}
            </span>
          </motion.span>
        ) : (
          <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-muted-foreground">Not filled yet</motion.span>
        )}
      </AnimatePresence>
      {(c.state === "idle" || c.state === "failed") && (
        <button onClick={onRun} aria-label={c.state === "failed" ? `Try again for ${p.name}` : `Fill in ${p.name}`} className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg border text-muted-foreground transition-opacity hover:text-foreground", c.state === "idle" && "opacity-0 group-hover:opacity-100 focus:opacity-100")}>
          {c.state === "failed" ? <RotateCw className="size-3.5" /> : <Play className="size-3 fill-current" />}
        </button>
      )}
    </div>
  );
}

function Pill({ tone, children }: { tone: "good" | "warn" | "quiet"; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex w-fit rounded-full px-2 py-0.5 text-xs font-medium", tone === "good" ? "bg-[var(--success-soft)] text-[var(--success)]" : tone === "warn" ? "bg-[var(--warning-soft)] text-[var(--warning)]" : "bg-muted text-muted-foreground")}>{children}</span>
  );
}
