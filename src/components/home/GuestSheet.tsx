import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUp, Globe, Handshake, LayoutList, Linkedin, MessageSquareText, Search, Star, Table2, X } from "lucide-react";
import { GUEST_ASK_SUGGESTIONS, GUEST_CHIPS, PEOPLE_VIEWS, SPONSOR_ASK_SUGGESTIONS, SPONSOR_CHIPS, SPONSOR_STAGE_LABEL, askGuests, chipCount, chipMatch, detailLine, gbp, inView, sponsorChipMatch, sponsorSummary, type Guest, type GuestChip, type PeopleView, type SponsorChip, type SponsorStage } from "@/lib/event-home";
import { PeopleTable } from "@/components/home/PeopleTable";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

export const STATUS_LABEL = { going: "Going", invited: "Not replied", checked: "Checked in", contact: "Not invited" } as const;
const HUES = [258, 295, 165, 75, 25, 200];

export function Initials({ name, i, size = "md" }: { name: string; i: number; size?: "md" | "lg" }) {
  const h = HUES[i % HUES.length];
  return (
    <span style={{ backgroundColor: `oklch(0.9 0.06 ${h})`, color: `oklch(0.35 0.12 ${h})` }} className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold", size === "lg" ? "size-14 text-lg" : "size-9 text-xs")}>
      {name.split(" ").map((p) => p[0]).join("")}
    </span>
  );
}

const ASK = { guests: GUEST_ASK_SUGGESTIONS, sponsors: SPONSOR_ASK_SUGGESTIONS, everyone: ["Who is missing details?", "Show VIPs", "Fintech"] } as const;
const NEXT_STAGE: Record<SponsorStage, SponsorStage | null> = { "not-contacted": "talking", talking: "confirmed", confirmed: null };

/**
 * Everyone around the event in one place: guests, sponsor contacts, or both.
 * Ask it things in plain words, tap a chip, and switch between a list and a table that fills in details.
 */
export function PeopleSheet({ open, onClose, view, setView, focus, setFocus, people, setPeople, onDone }: { open: boolean; onClose: () => void; view: PeopleView; setView: (v: PeopleView) => void; focus: string | null; setFocus: (id: string | null) => void; people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; onDone: Notify }) {
  const [chip, setChip] = useState<GuestChip>("all");
  const [sChip, setSChip] = useState<SponsorChip>("all");
  const [layout, setLayout] = useState<"table" | "list">("table");
  const [text, setText] = useState("");
  const [question, setQuestion] = useState("");

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && (focus ? setFocus(null) : onClose());
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, focus, setFocus, onClose]);

  const pool = useMemo(() => people.filter((p) => inView(p, view)), [people, view]);
  const answer = useMemo(() => askGuests(pool, question), [pool, question]);
  const shown = answer.guests.filter((g) => (view === "guests" ? chipMatch(g, chip) : view === "sponsors" ? sponsorChipMatch(g, sChip) : true));
  const person = people.find((g) => g.id === focus);
  const sp = sponsorSummary(people);

  const ask = (q: string) => { setQuestion(q); setText(q); setChip("all"); setSChip("all"); };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };
  const switchView = (v: PeopleView) => { setView(v); setQuestion(""); setText(""); setChip("all"); setSChip("all"); };
  const toggleVip = (g: Guest) => {
    setPeople((all) => all.map((x) => (x.id === g.id ? { ...x, vip: !x.vip } : x)));
    onDone(g.vip ? `${g.name} is no longer VIP` : `${g.name} tagged VIP`, () => setPeople((all) => all.map((x) => (x.id === g.id ? { ...x, vip: g.vip } : x))));
  };
  const moveStage = (g: Guest) => {
    const next = g.sponsor ? NEXT_STAGE[g.sponsor.stage] : null;
    if (!g.sponsor || !next) return;
    const before = g.sponsor;
    setPeople((all) => all.map((x) => (x.id === g.id && x.sponsor ? { ...x, sponsor: { ...x.sponsor, stage: next } } : x)));
    onDone(`${g.company} moved to ${SPONSOR_STAGE_LABEL[next].toLowerCase()}`, () => setPeople((all) => all.map((x) => (x.id === g.id ? { ...x, sponsor: before } : x))));
  };

  const summary = view === "guests"
    ? `${chipCount(people, "going")} going, ${chipCount(people, "invited")} not replied`
    : view === "sponsors"
      ? `${sp.confirmed} confirmed (${gbp(sp.confirmedAmount)}), ${sp.talking} in talks, ${sp.notContacted} not contacted`
      : `${pool.length} people, ${pool.filter((p) => !p.enriched).length} missing details`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close people" onClick={onClose} className="absolute inset-0 bg-[oklch(0.2_0.03_275/0.35)] backdrop-blur-[2px]" />
          <motion.div role="dialog" aria-label="People" layout initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 36 }} className={cn("relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl sm:rounded-3xl", layout === "table" && !person ? "max-w-4xl" : "max-w-lg")}>
            <AnimatePresence mode="wait" initial={false}>
              {person ? (
                <motion.div key="person" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} className="overflow-y-auto bg-background p-5">
                  <button onClick={() => setFocus(null)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All people</button>
                  <div className="flex items-center gap-3">
                    <Initials name={person.name} i={people.indexOf(person)} size="lg" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-lg font-semibold">{person.name}{person.vip && <Star className="size-4 fill-[var(--warning)] text-[var(--warning)]" />}</p>
                      <p className="text-sm text-muted-foreground">{detailLine(person)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded-full bg-muted px-2.5 py-1 font-medium">{person.sponsor ? "Sponsor contact" : STATUS_LABEL[person.status]}</span>
                    <span className="rounded-full bg-muted px-2.5 py-1 font-medium">{person.industry}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium">
                      {person.enriched ? <><Linkedin className="size-3" />Details filled in</> : <><Globe className="size-3" />Details missing</>}
                    </span>
                  </div>
                  {person.sponsor && (
                    <div className="mt-4 flex items-center gap-3 rounded-2xl border p-3.5">
                      <Handshake className="size-5 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{person.sponsor.tier} sponsor, {gbp(person.sponsor.amount)}</span>
                        <span className="block text-sm text-muted-foreground">{SPONSOR_STAGE_LABEL[person.sponsor.stage]}</span>
                      </span>
                      {NEXT_STAGE[person.sponsor.stage] && (
                        <button onClick={() => moveStage(person)} className="rounded-xl bg-muted px-3 py-1.5 text-sm font-medium hover:bg-accent">
                          Mark {SPONSOR_STAGE_LABEL[NEXT_STAGE[person.sponsor.stage] as SponsorStage].toLowerCase()}
                        </button>
                      )}
                    </div>
                  )}
                  <div className="mt-4 rounded-2xl bg-muted p-3.5">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{person.sponsor ? "What they want from it" : "Wants to meet"}</p>
                    <p className="mt-1 text-sm">{person.wants}</p>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button onClick={() => onDone(`Message to ${person.name} drafted for you to check`)} className="flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"><MessageSquareText className="size-4" />Message</button>
                    <button onClick={() => toggleVip(person)} className="flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium hover:bg-muted"><Star className="size-4" />{person.vip ? "Remove VIP" : "Tag VIP"}</button>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="list" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex min-h-0 flex-col">
                  <div className="border-b bg-background p-4 pb-3">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold tracking-tight">People</h2>
                        <p className="text-sm text-muted-foreground">{summary}, sample list</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="hidden rounded-xl bg-muted p-0.5 sm:flex" role="group" aria-label="Layout">
                          <button onClick={() => setLayout("table")} aria-pressed={layout === "table"} aria-label="Table" className={cn("flex size-8 items-center justify-center rounded-lg", layout === "table" ? "bg-background shadow-sm" : "text-muted-foreground")}><Table2 className="size-4" /></button>
                          <button onClick={() => setLayout("list")} aria-pressed={layout === "list"} aria-label="List" className={cn("flex size-8 items-center justify-center rounded-lg", layout === "list" ? "bg-background shadow-sm" : "text-muted-foreground")}><LayoutList className="size-4" /></button>
                        </div>
                        <button onClick={onClose} aria-label="Close" className="flex size-9 items-center justify-center rounded-full hover:bg-muted"><X className="size-4" /></button>
                      </div>
                    </div>
                    <div className="mb-3 flex gap-1 rounded-2xl bg-muted p-1" role="tablist" aria-label="Who to show">
                      {PEOPLE_VIEWS.map((v) => (
                        <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => switchView(v.id)} className={cn("relative flex-1 rounded-xl py-1.5 text-sm font-medium transition-colors", view === v.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                          {view === v.id && <motion.span layoutId="people-view" className="absolute inset-0 rounded-xl bg-background shadow-sm" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                          <span className="relative">{v.label} <span className="opacity-60">{people.filter((p) => inView(p, v.id)).length}</span></span>
                        </button>
                      ))}
                    </div>
                    <form onSubmit={submit} className="flex items-center gap-2 rounded-2xl border bg-card p-1.5 pl-3.5 focus-within:ring-2 focus-within:ring-primary/25">
                      <Search className="size-4 shrink-0 text-muted-foreground" />
                      <input value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setQuestion(""); }} placeholder={view === "sponsors" ? "Ask about your sponsors" : "Ask about your people"} aria-label="Ask about your people" className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-muted-foreground" />
                      <button type="submit" disabled={!text.trim()} aria-label="Ask" className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-30"><ArrowUp className="size-4" /></button>
                    </form>
                    {!question && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {ASK[view].map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">{s}</button>)}
                      </div>
                    )}
                    {view !== "everyone" && (
                      <div className="mt-3 flex gap-1.5 overflow-x-auto">
                        {view === "guests"
                          ? GUEST_CHIPS.map((c) => <Chip key={c.id} on={chip === c.id} onClick={() => setChip(c.id)} label={c.label} n={chipCount(answer.guests, c.id)} />)
                          : SPONSOR_CHIPS.map((c) => <Chip key={c.id} on={sChip === c.id} onClick={() => setSChip(c.id)} label={c.label} n={answer.guests.filter((g) => sponsorChipMatch(g, c.id)).length} />)}
                      </div>
                    )}
                  </div>
                  {question && (
                    <p className="flex items-center justify-between bg-background px-4 pt-3 text-sm text-muted-foreground">
                      <span>{answer.guests.length} {answer.guests.length === 1 ? "person" : "people"}, {answer.label}</span>
                      <button onClick={() => { setQuestion(""); setText(""); }} className="font-medium text-primary">Clear</button>
                    </p>
                  )}
                  {layout === "table" ? (
                    <div className="hidden min-h-0 flex-1 overflow-y-auto p-3 sm:block">
                      {shown.length ? <PeopleTable people={shown} setPeople={setPeople} onOpen={setFocus} onDone={onDone} title={PEOPLE_VIEWS.find((v) => v.id === view)?.label ?? "People"} /> : <Empty view={view} chip={chip} />}
                    </div>
                  ) : null}
                  <ul className={cn("min-h-0 flex-1 overflow-y-auto bg-background p-2", layout === "table" && "sm:hidden")}>
                    {shown.map((g) => (
                      <motion.li key={g.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        <button onClick={() => setFocus(g.id)} className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left hover:bg-muted">
                          <Initials name={g.name} i={people.indexOf(g)} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1 truncate font-medium">{g.name}{g.vip && <Star className="size-3.5 shrink-0 fill-[var(--warning)] text-[var(--warning)]" />}</span>
                            <span className="block truncate text-sm text-muted-foreground">{g.role ? `${g.role}, ${g.company}` : g.company}</span>
                          </span>
                          {g.sponsor ? (
                            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", g.sponsor.stage === "confirmed" ? "bg-[var(--success-soft)] text-[var(--success)]" : g.sponsor.stage === "talking" ? "bg-[var(--warning-soft)] text-[var(--warning)]" : "bg-muted text-muted-foreground")}>{SPONSOR_STAGE_LABEL[g.sponsor.stage]}</span>
                          ) : (
                            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", g.status === "invited" ? "bg-[var(--warning-soft)] text-[var(--warning)]" : "bg-[var(--success-soft)] text-[var(--success)]")}>{STATUS_LABEL[g.status]}</span>
                          )}
                        </button>
                      </motion.li>
                    ))}
                    {shown.length === 0 && <li><Empty view={view} chip={chip} /></li>}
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

function Chip({ on, onClick, label, n }: { on: boolean; onClick: () => void; label: string; n: number }) {
  return (
    <button onClick={onClick} className={cn("shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors", on ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground")}>
      {label} <span className="opacity-60">{n}</span>
    </button>
  );
}

function Empty({ view, chip }: { view: PeopleView; chip: GuestChip }) {
  return (
    <p className="px-4 py-10 text-center text-sm text-muted-foreground">
      {view === "guests" && chip === "checked" ? "Nobody's checked in yet. That starts when doors open." : "Nobody matches that yet."}
    </p>
  );
}
