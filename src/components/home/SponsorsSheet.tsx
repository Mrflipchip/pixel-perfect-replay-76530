import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, X } from "lucide-react";
import { type Event } from "@/lib/event";
import {
  SPONSOR_NEXT, SPONSOR_STAGE_LABEL, gbp, pulseShare, sponsorGoal, sponsorSummary, sponsorTiers,
  type EventFile, type Guest, type SponsorStage,
} from "@/lib/event-home";
import { Initials } from "./GuestSheet";
import { Bar } from "./parts";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;
const NEXT: Record<SponsorStage, SponsorStage | null> = { "not-contacted": "talking", talking: "confirmed", confirmed: null };
const ORDER: SponsorStage[] = ["talking", "not-contacted", "confirmed"];

function Slot({ who, state }: { who?: Guest; state: "confirmed" | "talking" | "open" }) {
  return (
    <span
      title={who ? `${who.company}, ${state === "confirmed" ? "confirmed" : "in talks"}` : "Open slot"}
      className={cn(
        "flex h-7 min-w-0 max-w-[9rem] items-center truncate rounded-md px-2 text-[12px]",
        state === "confirmed" && "rim font-medium",
        state === "talking" && "border border-[oklch(0.78_0.14_75)] text-foreground",
        state === "open" && "border border-dashed text-muted-foreground",
      )}
    >
      {who ? who.company : "Open"}
    </span>
  );
}

/** Sponsors on their own page: money against the goal, tiers and who fills them, and one next move per company. */
export function SponsorsSheet({ open, onClose, event, people, setPeople, deck, openFile, openPerson, onDone }: {
  open: boolean; onClose: () => void; event: Event; people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void;
  deck: EventFile | null; openFile: (f: EventFile) => void; openPerson: (id: string) => void; onDone: Notify;
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  const s = sponsorSummary(people);
  const goal = sponsorGoal(event);
  const tiers = sponsorTiers(event, people);
  const target = event.sponsors.tiers.reduce((n, t) => n + t.amount * t.slots, 0);
  const contacts = people.filter((p) => p.sponsor);

  const move = (g: Guest) => {
    const stage = g.sponsor?.stage;
    const next = stage ? NEXT[stage] : null;
    const step = stage ? SPONSOR_NEXT[stage] : null;
    if (!g.sponsor || !next || !step) return;
    const before = g.sponsor;
    setPeople((all) => all.map((x) => (x.id === g.id && x.sponsor ? { ...x, sponsor: { ...x.sponsor, stage: next } } : x)));
    onDone(`${g.company}: ${step.done.toLowerCase()}`, () => setPeople((all) => all.map((x) => (x.id === g.id ? { ...x, sponsor: before } : x))));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close sponsors" onClick={onClose} className="absolute inset-0 bg-foreground/20" />
          <motion.div role="dialog" aria-label="Sponsors" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-xl bg-background shadow-lg sm:rounded-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h2 className="text-sm font-semibold">Sponsors</h2>
              <button onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
            </div>
            <div className="overflow-y-auto overscroll-contain p-5">
              <p className="text-[30px] font-medium leading-none tracking-[-0.03em] tabular-nums">{gbp(s.confirmedAmount)}<span className="text-base text-muted-foreground"> of {gbp(target)}</span></p>
              <p className="mt-1.5 text-[13px] text-muted-foreground">
                {gbp(s.possibleAmount)} more in talks.{goal ? ` Goal: ${goal} sponsors, ${s.confirmed} confirmed.` : ""}
              </p>
              <Bar value={pulseShare(s.confirmedAmount, target)} className="mt-3" />

              <h3 className="mb-2 mt-6 text-[13px] font-semibold">Tiers</h3>
              <ul className="flex flex-col gap-3">
                {tiers.map((t) => (
                  <li key={t.name} className="rounded-lg border p-3">
                    <div className="mb-2 flex items-baseline justify-between gap-2">
                      <span className="text-[14px] font-medium">{t.name}</span>
                      <span className="text-[12px] text-muted-foreground">{gbp(t.amount)} each, {t.open} of {t.slots} open</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {t.confirmed.map((g) => <Slot key={g.id} who={g} state="confirmed" />)}
                      {Array.from({ length: t.open }, (_, i) => <Slot key={`open-${i}`} state="open" />)}
                      {t.talking.map((g) => <Slot key={g.id} who={g} state="talking" />)}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-muted-foreground">Dark is confirmed, amber is in talks, dashed is open.</p>

              {ORDER.map((stage) => {
                const list = contacts.filter((p) => p.sponsor?.stage === stage);
                if (!list.length) return null;
                return (
                  <div key={stage}>
                    <h3 className="mb-1 mt-6 text-[13px] font-semibold">{SPONSOR_STAGE_LABEL[stage]} <span className="font-normal text-muted-foreground">{list.length}</span></h3>
                    <ul>
                      {list.map((g) => {
                        const step = SPONSOR_NEXT[stage];
                        return (
                          <li key={g.id} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
                            <button onClick={() => openPerson(g.id)} aria-label={`Open ${g.name}`} className="rounded-full"><Initials name={g.name} person={g} /></button>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14px] font-medium">{g.company} <span className="font-normal text-muted-foreground">{g.sponsor?.tier}, {gbp(g.sponsor?.amount ?? 0)}</span></span>
                              <span className="block truncate text-[12px] text-muted-foreground">{g.name}{g.wants ? `, wants ${g.wants.charAt(0).toLowerCase()}${g.wants.slice(1)}` : ""}</span>
                            </span>
                            {step
                              ? <button onClick={() => move(g)} className="inline-flex h-8 shrink-0 items-center rounded-md rim-pale px-3 text-[13px] font-medium">{step.label}</button>
                              : <span className="shrink-0 text-[12px] text-muted-foreground">Confirmed</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}

              <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                {deck && <button onClick={() => openFile(deck)} className="inline-flex h-9 items-center gap-1.5 rounded-md rim-pale px-3 text-[13px] font-medium"><FileText className="size-4" />Sponsor deck</button>}
                <button onClick={() => onDone("Finding companies that fit your guests comes once Treg is wired in")} className="inline-flex h-9 items-center rounded-md rim px-4 text-[13px] font-medium">Find more sponsors</button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
