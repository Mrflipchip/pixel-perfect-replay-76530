import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, Camera, Check, ChevronDown, DoorOpen, Link2, UsersRound, X } from "lucide-react";
import { type Event } from "@/lib/event";
import { crewByRole, crewOpen, crewReminder, crewShifts, crewTodoLine, crewTodoSummary, toggleCrewItem, type CrewMember } from "@/lib/event-home";
import { Initials } from "./GuestSheet";
import { Bar, EASE_OUT } from "./parts";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;
export const ROLE_ICON: Record<string, typeof DoorOpen> = { "Door and check in": DoorOpen, Photography: Camera };

function Person({ c, open, onToggle, onTick, onRemind }: { c: CrewMember; open: boolean; onToggle: () => void; onTick: (itemId: string) => void; onRemind: () => void }) {
  const left = crewOpen(c).length;
  const done = c.checklist.length - left;
  return (
    <li className="border-b last:border-b-0">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 py-2.5 text-left">
        <Initials name={c.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[14px] font-medium">{c.name}</span>
            {c.status === "invited" && <span className="shrink-0 rounded border border-dashed px-1.5 text-[11px] text-muted-foreground">Invited</span>}
          </span>
          <span className="block truncate text-[12px] text-muted-foreground">{c.shift}, {c.doing.charAt(0).toLowerCase()}{c.doing.slice(1)}</span>
        </span>
        {left
          ? <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{done} of {c.checklist.length}</span>
          : <span className="flex shrink-0 items-center gap-1 text-[12px] text-muted-foreground"><Check className="size-3.5" />Ready</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} className="overflow-hidden">
            <div className="mb-3 ml-11 rounded-lg border p-3">
              <p className="text-[13px]">{c.about}</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">{c.from}</p>
              <p className="mt-3 text-[12px] font-medium text-muted-foreground">On the night</p>
              <p className="text-[13px]">{c.role}, {c.shift}. {c.doing}.</p>
              <p className="mt-3 text-[12px] font-medium text-muted-foreground">To fill in</p>
              <ul className="mt-1 flex flex-col">
                {c.checklist.map((x) => (
                  <li key={x.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[13px]">
                      <input type="checkbox" checked={x.done} onChange={() => onTick(x.id)} className="peer sr-only" />
                      <span aria-hidden className={cn("flex size-4 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring", x.done ? "border-foreground bg-foreground text-background" : "border-muted-foreground/50")}>
                        {x.done && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className={cn(x.done && "text-muted-foreground line-through")}>{x.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {left > 0 && (
                <button onClick={onRemind} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md rim-pale px-3 text-[13px] font-medium">
                  <BellRing className="size-3.5" />Remind {c.name.split(" ")[0]}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** Crew on its own panel: who is helping, what each person is doing, and a short checklist of what they still need to fill in. */
export function CrewSheet({ open, onClose, event, crew, setCrew, onDone, signupLink = null }: {
  open: boolean; onClose: () => void; event: Event; crew: CrewMember[]; setCrew: (fn: (c: CrewMember[]) => CrewMember[]) => void; onDone: Notify;
  /** The crew sign up page for this event, shared with volunteers. Null until the event is saved. */
  signupLink?: string | null;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  const shifts = crewShifts(event, crew);
  const roles = crewByRole(event, crew);
  const invited = crewTodoSummary(crew).invited;

  const tick = (c: CrewMember, itemId: string) => {
    const before = crew;
    const item = c.checklist.find((x) => x.id === itemId);
    setCrew((all) => toggleCrewItem(all, c.id, itemId));
    if (item && !item.done) onDone(`${c.name.split(" ")[0]}: ${item.label.charAt(0).toLowerCase()}${item.label.slice(1)} ticked off`, () => setCrew(() => before));
  };
  const copySignup = () => {
    if (!signupLink) { onDone("Your crew sign up link copies here once your event is saved"); return; }
    navigator.clipboard?.writeText(signupLink).then(() => onDone("Crew sign up link copied"), () => onDone("Couldn't copy the link"));
  };
  const remind = (c: CrewMember) => {
    const line = crewReminder(c);
    if (line) onDone(`${line} drafted for you to check`);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close crew" onClick={onClose} className="absolute inset-0 bg-foreground/20" />
          <motion.div role="dialog" aria-label="Crew" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-xl bg-background shadow-lg sm:rounded-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h2 className="text-sm font-semibold">Crew</h2>
              <button onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
            </div>
            <div className="overflow-y-auto overscroll-contain p-5">
              <p className="text-[30px] font-medium leading-none tracking-[-0.03em] tabular-nums">{shifts.filled}<span className="text-base text-muted-foreground"> of {shifts.needed} shifts filled</span></p>
              <p className="mt-1.5 text-[13px] text-muted-foreground">{crewTodoLine(crew)}.{invited ? ` ${invited} ${invited === 1 ? "person hasn't" : "people haven't"} confirmed yet.` : ""}</p>
              <Bar value={shifts.needed ? Math.round((shifts.filled / shifts.needed) * 100) : 0} className="mt-3" />
              <div className="mt-4 flex items-center gap-3 rounded-lg border px-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">Crew sign up link</span>
                  <span className="block truncate text-xs text-muted-foreground">Share it and volunteers pick a role themselves</span>
                </span>
                <button onClick={copySignup} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md rim-pale px-3 text-[13px] font-medium"><Link2 className="size-3.5" />Copy link</button>
              </div>

              {roles.map((r) => {
                const Icon = ROLE_ICON[r.role] ?? UsersRound;
                return (
                  <div key={r.role}>
                    <h3 className="mb-1 mt-6 flex items-center gap-2 text-[13px] font-semibold">
                      <Icon className="size-3.5 text-muted-foreground" />{r.role}
                      <span className="ml-auto font-normal tabular-nums text-muted-foreground">{r.filled >= r.needed ? "Full" : `${r.filled} of ${r.needed}`}</span>
                    </h3>
                    <ul>
                      {r.people.map((c) => (
                        <Person key={c.id} c={c} open={expanded === c.id} onToggle={() => setExpanded((x) => (x === c.id ? null : c.id))} onTick={(id) => tick(c, id)} onRemind={() => remind(c)} />
                      ))}
                    </ul>
                    {r.open > 0 && (
                      <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-dashed px-3 py-2">
                        <span className="min-w-0 flex-1 text-[13px] text-muted-foreground">{r.open} {r.open === 1 ? "place" : "places"} open</span>
                        <button onClick={() => onDone(`Call out for ${r.open} more for ${r.role.toLowerCase()} drafted for you to check`)} className="inline-flex h-8 shrink-0 items-center rounded-md rim-pale px-3 text-[13px] font-medium">Find {r.open} more</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
