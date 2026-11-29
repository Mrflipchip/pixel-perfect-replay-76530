import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUp, MessageSquareText, Search, Star, X } from "lucide-react";
import { GUEST_ASK_SUGGESTIONS, GUEST_CHIPS, askGuests, chipCount, chipMatch, type Guest, type GuestChip } from "@/lib/event-home";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

const STATUS_LABEL = { going: "Going", invited: "Not replied", checked: "Checked in" } as const;
const HUES = [258, 295, 165, 75, 25, 200];

export function Initials({ name, i, size = "md" }: { name: string; i: number; size?: "md" | "lg" }) {
  const h = HUES[i % HUES.length];
  return (
    <span style={{ backgroundColor: `oklch(0.9 0.06 ${h})`, color: `oklch(0.35 0.12 ${h})` }} className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold", size === "lg" ? "size-14 text-lg" : "size-9 text-xs")}>
      {name.split(" ").map((p) => p[0]).join("")}
    </span>
  );
}

/** The full guest list, opened from the home. Ask it things in plain words, or tap a chip. */
export function GuestSheet({ open, onClose, guests, setGuests, onDone }: { open: boolean; onClose: () => void; guests: Guest[]; setGuests: (fn: (g: Guest[]) => Guest[]) => void; onDone: Notify }) {
  const [chip, setChip] = useState<GuestChip>("all");
  const [text, setText] = useState("");
  const [question, setQuestion] = useState("");
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && (focus ? setFocus(null) : onClose());
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, focus, onClose]);

  const answer = useMemo(() => askGuests(guests, question), [guests, question]);
  const shown = answer.guests.filter((g) => chipMatch(g, chip));
  const person = guests.find((g) => g.id === focus);

  const ask = (q: string) => { setQuestion(q); setText(q); setChip("all"); };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };
  const toggleVip = (g: Guest) => {
    setGuests((all) => all.map((x) => (x.id === g.id ? { ...x, vip: !x.vip } : x)));
    onDone(g.vip ? `${g.name} is no longer VIP` : `${g.name} tagged VIP`, () => setGuests((all) => all.map((x) => (x.id === g.id ? { ...x, vip: g.vip } : x))));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close guest list" onClick={onClose} className="absolute inset-0 bg-[oklch(0.2_0.03_275/0.35)] backdrop-blur-[2px]" />
          <motion.div role="dialog" aria-label="Guest list" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 36 }} className="relative flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-background shadow-2xl sm:rounded-3xl">
            <AnimatePresence mode="wait" initial={false}>
              {person ? (
                <motion.div key="person" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} className="overflow-y-auto p-5">
                  <button onClick={() => setFocus(null)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All guests</button>
                  <div className="flex items-center gap-3">
                    <Initials name={person.name} i={guests.indexOf(person)} size="lg" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-lg font-semibold">{person.name}{person.vip && <Star className="size-4 fill-[var(--warning)] text-[var(--warning)]" />}</p>
                      <p className="text-sm text-muted-foreground">{person.role}, {person.company}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded-full bg-muted px-2.5 py-1 font-medium">{STATUS_LABEL[person.status]}</span>
                    <span className="rounded-full bg-muted px-2.5 py-1 font-medium">{person.industry}</span>
                  </div>
                  <div className="mt-4 rounded-2xl bg-muted p-3.5">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Wants to meet</p>
                    <p className="mt-1 text-sm">{person.wants}</p>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button onClick={() => onDone(`Message to ${person.name} drafted for you to check`)} className="flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"><MessageSquareText className="size-4" />Message</button>
                    <button onClick={() => toggleVip(person)} className="flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium hover:bg-muted"><Star className="size-4" />{person.vip ? "Remove VIP" : "Tag VIP"}</button>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="list" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex min-h-0 flex-col">
                  <div className="border-b p-4 pb-3">
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold tracking-tight">Guests</h2>
                        <p className="text-sm text-muted-foreground">{chipCount(guests, "going")} going, {chipCount(guests, "invited")} not replied, sample list</p>
                      </div>
                      <button onClick={onClose} aria-label="Close" className="flex size-9 items-center justify-center rounded-full hover:bg-muted"><X className="size-4" /></button>
                    </div>
                    <form onSubmit={submit} className="flex items-center gap-2 rounded-2xl border bg-card p-1.5 pl-3.5 focus-within:ring-2 focus-within:ring-primary/25">
                      <Search className="size-4 shrink-0 text-muted-foreground" />
                      <input value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setQuestion(""); }} placeholder="Ask about your guests" aria-label="Ask about your guests" className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-muted-foreground" />
                      <button type="submit" disabled={!text.trim()} aria-label="Ask" className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-30"><ArrowUp className="size-4" /></button>
                    </form>
                    {!question && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {GUEST_ASK_SUGGESTIONS.map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">{s}</button>)}
                      </div>
                    )}
                    <div className="mt-3 flex gap-1.5 overflow-x-auto">
                      {GUEST_CHIPS.map((c) => (
                        <button key={c.id} onClick={() => setChip(c.id)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors", chip === c.id ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground")}>
                          {c.label} <span className="opacity-60">{chipCount(answer.guests, c.id)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  {question && (
                    <p className="flex items-center justify-between px-4 pt-3 text-sm text-muted-foreground">
                      <span>{answer.guests.length} {answer.guests.length === 1 ? "guest" : "guests"}, {answer.label}</span>
                      <button onClick={() => { setQuestion(""); setText(""); }} className="font-medium text-primary">Clear</button>
                    </p>
                  )}
                  <ul className="min-h-0 flex-1 overflow-y-auto p-2">
                    {shown.map((g) => (
                      <motion.li key={g.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        <button onClick={() => setFocus(g.id)} className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left hover:bg-muted">
                          <Initials name={g.name} i={guests.indexOf(g)} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1 truncate font-medium">{g.name}{g.vip && <Star className="size-3.5 shrink-0 fill-[var(--warning)] text-[var(--warning)]" />}</span>
                            <span className="block truncate text-sm text-muted-foreground">{g.role}, {g.company}</span>
                          </span>
                          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", g.status === "invited" ? "bg-[var(--warning-soft)] text-[var(--warning)]" : "bg-[var(--success-soft)] text-[var(--success)]")}>{STATUS_LABEL[g.status]}</span>
                        </button>
                      </motion.li>
                    ))}
                    {shown.length === 0 && (
                      <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                        {chip === "checked" ? "Nobody's checked in yet. That starts when doors open." : "No guests match that yet."}
                      </li>
                    )}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
