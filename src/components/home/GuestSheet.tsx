import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUp, Globe, Handshake, LayoutGrid, LayoutList, Linkedin, MessageSquareText, Search, Star, Table2, X } from "lucide-react";
import { GUEST_ASK_SUGGESTIONS, GUEST_CHIPS, PEOPLE_VIEWS, SPONSOR_ASK_SUGGESTIONS, SPONSOR_CHIPS, SPONSOR_STAGE_LABEL, askGuests, faceCue, faceHue, chipCount, chipMatch, detailLine, gbp, inView, sponsorChipMatch, sponsorSummary, type Guest, type GuestChip, type PeopleView, type PeopleLayout, type SponsorChip, type SponsorStage } from "@/lib/event-home";
import { PeopleTable, StatusDot } from "@/components/home/PeopleTable";
import { EASE_OUT } from "@/components/home/parts";
import { cn } from "@/lib/utils";
import { usePeopleLive } from "@/hooks/use-event-people";

type Notify = (t: string, undo?: () => void) => void;

export const STATUS_LABEL = { going: "Going", invited: "Not replied", checked: "Checked in", contact: "Not invited" } as const;
const CUE_RING = { vip: "ring-2 ring-[oklch(0.76_0.14_75)]", sponsor: "ring-2 ring-[oklch(0.66_0.13_160)]", missing: "", none: "" } as const;
const STATUS_TONE = { going: "bg-[oklch(0.66_0.15_150)]", invited: "bg-[oklch(0.78_0.14_75)]", checked: "bg-[oklch(0.6_0.15_250)]", contact: "bg-muted-foreground/50" } as const;

/**
 * A person's face. Photos come from LinkedIn enrichment or a photo column in the CSV; the preview uses a steady colour as a stand-in.
 * Ring: amber for VIP, green for sponsor. Dashed and grey when details are still missing. The dot shows going, not replied or checked in.
 */
export function Initials({ name, person, size = "md", dot = false }: { name: string; person?: Guest; i?: number; size?: "sm" | "md" | "lg" | "xl"; dot?: boolean }) {
  const cue = person ? faceCue(person) : "none";
  const has = person ? !!person.photo : false;
  const h = faceHue(name);
  const box = size === "xl" ? "size-16 text-lg" : size === "lg" ? "size-11 text-sm" : size === "sm" ? "size-6 text-[10px]" : "size-8 text-[11px]";
  return (
    <span className="relative shrink-0">
      <span
        className={cn("flex items-center justify-center rounded-full font-medium ring-offset-2 ring-offset-background", box, CUE_RING[cue], has ? "text-white" : "border border-dashed border-muted-foreground/40 bg-muted text-muted-foreground")}
        style={has && !person?.photoUrl ? { backgroundImage: `radial-gradient(circle at 30% 25%, oklch(0.78 0.09 ${h}), oklch(0.5 0.11 ${(h + 40) % 360}))` } : undefined}
      >
        {person?.photoUrl ? <img src={person.photoUrl} alt="" loading="lazy" className="size-full rounded-full bg-white object-cover" /> : name.split(" ").map((p) => p[0]).join("")}
      </span>
      {dot && person && <span aria-hidden className={cn("absolute bottom-0 right-0 rounded-full ring-2 ring-background", size === "xl" ? "size-3.5" : "size-2.5", STATUS_TONE[person.status])} />}
    </span>
  );
}

/** What the rings and dots mean, shown above the faces. */
export function FaceKey() {
  const item = (el: ReactNode, label: string) => <span className="inline-flex items-center gap-1.5">{el}{label}</span>;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {item(<span className="size-2.5 rounded-full ring-2 ring-[oklch(0.76_0.14_75)]" />, "VIP")}
      {item(<span className="size-2.5 rounded-full ring-2 ring-[oklch(0.66_0.13_160)]" />, "Sponsor")}
      {item(<span className="size-2.5 rounded-full border border-dashed border-muted-foreground/60" />, "Details missing")}
      {item(<span className={cn("size-2 rounded-full", STATUS_TONE.going)} />, "Going")}
      {item(<span className={cn("size-2 rounded-full", STATUS_TONE.invited)} />, "Not replied")}
    </div>
  );
}

const ASK = { guests: GUEST_ASK_SUGGESTIONS, sponsors: SPONSOR_ASK_SUGGESTIONS, everyone: ["Who is missing details?", "Show VIPs", "Fintech"] } as const;
const NEXT_STAGE: Record<SponsorStage, SponsorStage | null> = { "not-contacted": "talking", talking: "confirmed", confirmed: null };

/**
 * Everyone around the event in one place: guests, sponsor contacts, or both.
 * Ask it things in plain words, tap a chip, and switch between a list and a table that fills in details.
 */
export function PeopleSheet({ open, onClose, view, setView, focus, setFocus, people, setPeople, onDone, layout, setLayout }: { layout: PeopleLayout; setLayout: (l: PeopleLayout) => void; open: boolean; onClose: () => void; view: PeopleView; setView: (v: PeopleView) => void; focus: string | null; setFocus: (id: string | null) => void; people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; onDone: Notify }) {
  const live = usePeopleLive();
  const [chip, setChip] = useState<GuestChip>("all");
  const [sChip, setSChip] = useState<SponsorChip>("all");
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
          <button aria-label="Close people" onClick={onClose} className="absolute inset-0 bg-foreground/20" />
          <motion.div role="dialog" aria-label="People" layout initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className={cn("relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-xl bg-card shadow-lg sm:rounded-xl", layout === "table" && !person ? "max-w-4xl" : "max-w-lg")}>
            <AnimatePresence mode="wait" initial={false}>
              {person ? (
                <motion.div key="person" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-y-auto overscroll-contain bg-background p-5">
                  <button onClick={() => setFocus(null)} className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All people</button>
                  <div className="flex items-center gap-3">
                    <Initials name={person.name} person={person} size="lg" dot />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-base font-medium">{person.name}{person.vip && <Star className="size-3.5 fill-muted-foreground/60 text-muted-foreground/60" />}</p>
                      <p className="text-sm text-muted-foreground">{detailLine(person)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded border px-2 py-0.5 text-muted-foreground">{person.sponsor ? "Sponsor contact" : STATUS_LABEL[person.status]}</span>
                    <span className="rounded border px-2 py-0.5 text-muted-foreground">{person.industry}</span>
                    <span className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-muted-foreground">
                      {person.enriched ? <><Linkedin className="size-3" />Details filled in</> : <><Globe className="size-3" />Details missing</>}
                    </span>
                    <span className="rounded border px-2 py-0.5 text-muted-foreground">
                      {person.photo === "linkedin" ? "Photo from LinkedIn" : person.photo === "csv" ? "Photo from your CSV" : "No photo yet"}
                    </span>
                  </div>
                  {person.sponsor && (
                    <div className="mt-4 flex items-center gap-3 rounded-lg border p-3.5">
                      <Handshake className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{person.sponsor.tier} sponsor, {gbp(person.sponsor.amount)}</span>
                        <span className="block text-sm text-muted-foreground">{SPONSOR_STAGE_LABEL[person.sponsor.stage]}</span>
                      </span>
                      {NEXT_STAGE[person.sponsor.stage] && (
                        <button onClick={() => moveStage(person)} className="rounded-md rim-pale px-2.5 py-1 text-[13px] font-medium">
                          Mark {SPONSOR_STAGE_LABEL[NEXT_STAGE[person.sponsor.stage] as SponsorStage].toLowerCase()}
                        </button>
                      )}
                    </div>
                  )}
                  <div className="mt-4 rounded-lg bg-muted p-3.5">
                    <p className="text-xs text-muted-foreground">{person.sponsor ? "What they want from it" : "Wants to meet"}</p>
                    <p className="mt-1 text-sm">{person.wants}</p>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button onClick={() => onDone(`Message to ${person.name} drafted for you to check`)} className="flex h-9 items-center justify-center gap-2 rounded-md rim text-[13px] font-medium"><MessageSquareText className="size-4" />Message</button>
                    <button onClick={() => toggleVip(person)} className="flex h-9 items-center justify-center gap-2 rounded-md rim-pale text-[13px] font-medium"><Star className="size-4" />{person.vip ? "Remove VIP" : "Tag VIP"}</button>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="list" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="flex min-h-0 flex-col">
                  <div className="border-b bg-background p-4 pb-3">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold">People</h2>
                        <p className="text-sm text-muted-foreground">{summary}{live ? "" : ", sample list"}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="flex rounded-md border p-0.5" role="group" aria-label="Layout">
                          <button onClick={() => setLayout("faces")} aria-pressed={layout === "faces"} aria-label="Faces" className={cn("flex size-7 items-center justify-center rounded-md", layout === "faces" ? "bg-muted" : "text-muted-foreground")}><LayoutGrid className="size-4" /></button>
                          <button onClick={() => setLayout("table")} aria-pressed={layout === "table"} aria-label="Table" className={cn("hidden size-7 items-center justify-center rounded-md sm:flex", layout === "table" ? "bg-muted" : "text-muted-foreground")}><Table2 className="size-4" /></button>
                          <button onClick={() => setLayout("list")} aria-pressed={layout === "list"} aria-label="List" className={cn("flex size-7 items-center justify-center rounded-md", layout === "list" ? "bg-muted" : "text-muted-foreground")}><LayoutList className="size-4" /></button>
                        </div>
                        <button onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-md hover:bg-muted"><X className="size-4" /></button>
                      </div>
                    </div>
                    <div className="mb-3 flex gap-1 rounded-md border p-0.5" role="tablist" aria-label="Who to show">
                      {PEOPLE_VIEWS.map((v) => (
                        <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => switchView(v.id)} className={cn("relative flex-1 rounded-md py-1 text-[13px] font-medium transition-colors", view === v.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                          {view === v.id && <motion.span layoutId="people-view" className="absolute inset-0 rounded-[3px] bg-muted" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                          <span className="relative">{v.label} <span className="opacity-60">{people.filter((p) => inView(p, v.id)).length}</span></span>
                        </button>
                      ))}
                    </div>
                    <form onSubmit={submit} className="flex items-center gap-2 rounded-lg border bg-background p-1 pl-3 focus-within:border-foreground/30">
                      <Search className="size-4 shrink-0 text-muted-foreground" />
                      <input value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setQuestion(""); }} placeholder={view === "sponsors" ? "Ask about your sponsors" : "Ask about your people"} aria-label="Ask about your people" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground" />
                      <button type="submit" disabled={!text.trim()} aria-label="Ask" className="flex size-8 items-center justify-center rounded-md rim disabled:opacity-30"><ArrowUp className="size-4" /></button>
                    </form>
                    {!question && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {ASK[view].map((s) => <button key={s} onClick={() => ask(s)} className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">{s}</button>)}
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
                      <button onClick={() => { setQuestion(""); setText(""); }} className="font-medium text-foreground hover:underline">Clear</button>
                    </p>
                  )}
                  {layout === "table" ? (
                    <div className="hidden min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:block">
                      {shown.length ? <PeopleTable people={shown} setPeople={setPeople} onOpen={setFocus} onDone={onDone} title={PEOPLE_VIEWS.find((v) => v.id === view)?.label ?? "People"} /> : <Empty view={view} chip={chip} />}
                    </div>
                  ) : null}
                  {layout === "faces" && (
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background p-4">
                      <FaceKey />
                      {shown.length ? (
                        <ul className="mt-4 grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5">
                          {shown.map((g) => (
                            <motion.li key={g.id} layout transition={{ duration: 0.2, ease: EASE_OUT }}>
                              <button onClick={() => setFocus(g.id)} className="flex w-full flex-col items-center gap-1.5 rounded-md p-1.5 text-center hover:bg-muted">
                                <Initials name={g.name} person={g} size="xl" dot />
                                <span className="w-full truncate text-[13px] font-medium">{g.name}</span>
                                <span className="-mt-1 w-full truncate text-[11px] text-muted-foreground">{g.company}</span>
                              </button>
                            </motion.li>
                          ))}
                        </ul>
                      ) : <Empty view={view} chip={chip} />}
                      {!live && <p className="mt-5 text-center text-[11px] text-muted-foreground">Sample faces. Real photos come from LinkedIn when details are filled in, or a photo column in your guest CSV.</p>}
                    </div>
                  )}
                  <ul className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background p-2", layout === "table" && "sm:hidden", layout === "faces" && "hidden")}>
                    {shown.map((g) => (
                      <motion.li key={g.id} layout transition={{ duration: 0.2, ease: EASE_OUT }}>
                        <button onClick={() => setFocus(g.id)} className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-muted">
                          <Initials name={g.name} person={g} dot />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1 truncate font-medium">{g.name}{g.vip && <Star className="size-3 shrink-0 fill-muted-foreground/60 text-muted-foreground/60" />}</span>
                            <span className="block truncate text-[13px] text-muted-foreground">{g.role ? `${g.role}, ${g.company}` : g.company}</span>
                          </span>
                          {g.sponsor ? (
                            <StatusDot tone={g.sponsor.stage === "confirmed" ? "good" : g.sponsor.stage === "talking" ? "warn" : "quiet"}>{SPONSOR_STAGE_LABEL[g.sponsor.stage]}</StatusDot>
                          ) : (
                            <StatusDot tone={g.status === "invited" ? "warn" : "good"}>{STATUS_LABEL[g.status]}</StatusDot>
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
    <button onClick={onClick} className={cn("shrink-0 rounded-md border px-2.5 py-1 text-[13px] font-medium transition-colors", on ? "border-foreground/25 bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>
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
