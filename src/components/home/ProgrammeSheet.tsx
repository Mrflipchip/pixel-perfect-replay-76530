import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, ChevronRight, FileText, Mic, Plus, X } from "lucide-react";
import {
  addSlot, programmeLine, programmeSummary, shiftFrom, slotNeedsSpeaker, slotOpen, toggleSlotItem,
  type CrewMember, type EventFile, type ProgrammeSlot,
} from "@/lib/event-home";
import { EASE_OUT } from "./parts";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;
type SetSlots = (fn: (s: ProgrammeSlot[]) => ProgrammeSlot[]) => void;

/** The programme on the home: the running order at a glance, tap to open the full page. */
export function ProgrammeCard({ slots, onOpen }: { slots: ProgrammeSlot[]; onOpen: () => void }) {
  const s = programmeSummary(slots);
  return (
    <section>
      <button onClick={onOpen} className="group mb-3 flex w-full items-baseline justify-between text-left">
        <h2 className="flex items-center gap-0.5 text-sm font-semibold group-hover:underline group-hover:underline-offset-4">Programme<ChevronRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></h2>
        <span className="text-[13px] tabular-nums text-muted-foreground">{s.start} to {s.end}</span>
      </button>
      <button onClick={onOpen} aria-label="Open programme" className="surface surface-hover block w-full rounded-lg p-3.5 text-left">
        <ol className="flex flex-col gap-2">
          {slots.map((x) => (
            <li key={x.id} className="flex items-center gap-3 text-[14px]">
              <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{x.time}</span>
              <span className="min-w-0 flex-1 truncate">{x.title}</span>
              {slotNeedsSpeaker(x) && <span className="shrink-0 text-[12px] text-muted-foreground">No speaker yet</span>}
            </li>
          ))}
        </ol>
        <span className="mt-3 flex items-center justify-between gap-2 border-t pt-3 text-[13px]">
          <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
            {s.needSpeaker.length > 0 && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
            <span className="truncate">{programmeLine(slots)}</span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 font-medium">See programme<ChevronRight className="size-3.5" /></span>
        </span>
      </button>
    </section>
  );
}

function Slot({ x, open, onToggle, crew, setSlots, openCrew, onDone }: {
  x: ProgrammeSlot; open: boolean; onToggle: () => void; crew: CrewMember[]; setSlots: SetSlots; openCrew: () => void; onDone: Notify;
}) {
  const needs = slotNeedsSpeaker(x);
  const left = slotOpen(x).length;
  const helper = crew.find((c) => c.name === x.crew);
  const shift = (m: number) => {
    let before: ProgrammeSlot[] = [];
    setSlots((all) => { before = all; return shiftFrom(all, x.id, m); });
    onDone(`${x.title} and everything after moved ${m > 0 ? "later" : "earlier"} by ${Math.abs(m)} minutes`, () => setSlots(() => before));
  };
  const tick = (itemId: string) => {
    const item = x.checklist.find((i) => i.id === itemId);
    setSlots((all) => toggleSlotItem(all, x.id, itemId));
    if (item && !item.done) onDone(`${x.title}: ${item.label.charAt(0).toLowerCase()}${item.label.slice(1)} ticked off`, () => setSlots((all) => toggleSlotItem(all, x.id, itemId)));
  };
  return (
    <li className="relative pl-16">
      <span className="absolute left-0 top-3 w-12 text-right text-[13px] tabular-nums text-muted-foreground">{x.time}</span>
      <span aria-hidden className={cn("absolute left-[3.75rem] top-[1.05rem] size-2 -translate-x-1/2 rounded-full ring-4 ring-background", needs ? "bg-primary" : "bg-foreground/40")} />
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 rounded-md py-2.5 pl-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium">{x.title}</span>
          <span className="block truncate text-[12px] text-muted-foreground">
            {x.time} to {x.end}, {x.where.charAt(0).toLowerCase()}{x.where.slice(1)}{x.who.length ? `, ${x.who.join(" and ")}` : needs ? ", no speaker yet" : ""}
          </span>
        </span>
        {left
          ? <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{x.checklist.length - left} of {x.checklist.length}</span>
          : x.checklist.length > 0 && <span className="flex shrink-0 items-center gap-1 text-[12px] text-muted-foreground"><Check className="size-3.5" />Sorted</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} className="overflow-hidden">
            <div className="mb-3 ml-3 rounded-lg border p-3">
              {needs && (
                <div className="mb-3 flex items-center gap-3 rounded-md border border-dashed px-3 py-2">
                  <Mic className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 text-[13px] text-muted-foreground">No speaker yet</span>
                  <button onClick={() => onDone(`Ask for a ${x.title.toLowerCase()} speaker drafted for you to check`)} className="inline-flex h-8 shrink-0 items-center rounded-md rim-pale px-3 text-[13px] font-medium">Find a speaker</button>
                </div>
              )}
              {helper && (
                <button onClick={openCrew} className="mb-3 block w-full text-left">
                  <span className="block text-[12px] font-medium text-muted-foreground">Crew on it</span>
                  <span className="block text-[13px]">{helper.name}, {helper.doing.charAt(0).toLowerCase()}{helper.doing.slice(1)}</span>
                </button>
              )}
              {x.checklist.length > 0 && (
                <>
                  <p className="text-[12px] font-medium text-muted-foreground">To sort</p>
                  <ul className="mt-1 flex flex-col">
                    {x.checklist.map((i) => (
                      <li key={i.id}>
                        <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[13px]">
                          <input type="checkbox" checked={i.done} onChange={() => tick(i.id)} className="peer sr-only" />
                          <span aria-hidden className={cn("flex size-4 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring", i.done ? "border-foreground bg-foreground text-background" : "border-muted-foreground/50")}>
                            {i.done && <Check className="size-3" strokeWidth={3} />}
                          </span>
                          <span className={cn(i.done && "text-muted-foreground line-through")}>{i.label}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                <span className="text-[12px] text-muted-foreground">Move this and everything after</span>
                <button onClick={() => shift(-15)} className="inline-flex h-7 items-center rounded-md rim-pale px-2.5 text-[12px] font-medium">15 min earlier</button>
                <button onClick={() => shift(15)} className="inline-flex h-7 items-center rounded-md rim-pale px-2.5 text-[12px] font-medium">15 min later</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** The programme on its own page: the running order, who is on, and what each slot still needs. */
export function ProgrammeSheet({ open, onClose, slots, setSlots, crew, agenda, openFile, openCrew, onDone }: {
  open: boolean; onClose: () => void; slots: ProgrammeSlot[]; setSlots: SetSlots; crew: CrewMember[];
  agenda: EventFile | null; openFile: (f: EventFile) => void; openCrew: () => void; onDone: Notify;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [time, setTime] = useState("20:30");
  const [title, setTitle] = useState("");
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  const s = programmeSummary(slots);
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !/^\d{2}:\d{2}$/.test(time)) return;
    setSlots((all) => addSlot(all, time, title));
    onDone(`${title.trim()} added at ${time}`);
    setTitle(""); setAdding(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close programme" onClick={onClose} className="absolute inset-0 bg-foreground/20" />
          <motion.div role="dialog" aria-label="Programme" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-xl bg-background shadow-lg sm:rounded-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h2 className="text-sm font-semibold">Programme</h2>
              <button onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
            </div>
            <div className="overflow-y-auto overscroll-contain p-5">
              <p className="text-[30px] font-medium leading-none tracking-[-0.03em] tabular-nums">{s.start}<span className="text-base text-muted-foreground"> to {s.end}, {s.slots} slots</span></p>
              <p className="mt-1.5 text-[13px] text-muted-foreground">{programmeLine(slots)}.</p>

              <ol className="relative mt-5">
                <span aria-hidden className="absolute bottom-4 left-[3.75rem] top-4 w-px -translate-x-1/2 bg-border" />
                {slots.map((x) => (
                  <Slot key={x.id} x={x} open={expanded === x.id} onToggle={() => setExpanded((e) => (e === x.id ? null : x.id))} crew={crew} setSlots={setSlots} openCrew={openCrew} onDone={onDone} />
                ))}
              </ol>

              {adding ? (
                <form onSubmit={add} className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-3">
                  <input id="programme-time" aria-label="Start time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-8 w-24 rounded-md border bg-background px-2 text-[13px] tabular-nums" />
                  <input id="programme-title" aria-label="What's on" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What's on, like a sponsor spotlight" maxLength={80} className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-[13px]" />
                  <button type="submit" disabled={!title.trim()} className="inline-flex h-8 items-center rounded-md rim px-3 text-[13px] font-medium disabled:opacity-50">Add</button>
                  <button type="button" onClick={() => setAdding(false)} className="inline-flex h-8 items-center rounded-md px-2 text-[13px] text-muted-foreground hover:text-foreground">Cancel</button>
                </form>
              ) : (
                <button onClick={() => setAdding(true)} className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed text-[13px] text-muted-foreground hover:text-foreground"><Plus className="size-3.5" />Add a slot</button>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-2 border-t pt-4">
                {agenda && <button onClick={() => openFile(agenda)} className="inline-flex h-9 items-center gap-1.5 rounded-md rim-pale px-3 text-[13px] font-medium"><FileText className="size-4" />Agenda file</button>}
                <span className="text-[12px] text-muted-foreground">The running order shows on the night screen.</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
