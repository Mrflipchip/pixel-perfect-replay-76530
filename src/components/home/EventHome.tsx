import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Check, CheckCircle2, ChevronDown, Clock, CreditCard, DoorOpen, Inbox, Link2, Mail, MapPin, Megaphone, Plus, Repeat, ScanLine, Search, Target as TargetIcon, Users } from "lucide-react";
import { type Event } from "@/lib/event";
import { PHASES, SAMPLE_GUESTS, SAMPLE_LISTINGS, SAMPLE_OWED, TALK_SUGGESTIONS, countdown, eventStart, gbp, goalTargets, isPartifulLink, listedCount, moneySummary, phaseFor, pulseShare, talkReply, upNext, venuesFor, crewSummary, sponsorSummary, timelineFor, type Guest, type Milestone, type MilestoneId, type PeopleView, type Listing, type Phase, type Pulse, type TalkReply, type UpNext } from "@/lib/event-home";
import { PeopleSheet } from "@/components/home/GuestSheet";
import { CrewCard, PeoplePreview, SponsorStrip, TimelineCard } from "@/components/home/PlanCards";
import { VenueCard } from "@/components/home/VenueCard";
import { AnimatedNumber, AvatarGroup, BTN, Bar, Digit, EASE_OUT, Segmented, useToast } from "@/components/home/parts";
import { cn } from "@/lib/utils";

const PULSE: Pulse = { going: 182, capacity: 250, replied: 196, invited: 237, profiles: 118, newThisWeek: 23 };
const RECENT = ["Amara Okafor", "Tunde Bello", "Sara Mensah", "Kofi Asante"];
const IN_HAND = [
  { icon: CheckCircle2, text: "Ticket link is live on Luma" },
  { icon: Mail, text: "Shift emails sent to your 6 crew" },
  { icon: Clock, text: "Guest reminder goes out Tue 8 Dec at 9:00" },
];

export function EventHome({ event }: { event: Event }) {
  const [now, setNow] = useState<Date | null>(null);
  const [phase, setPhase] = useState<Phase>("before");
  useEffect(() => {
    const first = new Date();
    setNow(first);
    setPhase(phaseFor(event, first));
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [event]);
  const toast = useToast();
  const [guests, setGuests] = useState<Guest[]>(SAMPLE_GUESTS);
  const [sheet, setSheet] = useState(false);
  const [view, setView] = useState<PeopleView>("guests");
  const [focus, setFocus] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(event.venue.selected);
  const openPeople = (v: PeopleView, id: string | null = null) => { setView(v); setFocus(id); setSheet(true); };
  const done = useMemo<MilestoneId[]>(() => {
    const sp = sponsorSummary(guests);
    return [
      "page", "invites",
      ...(picked ? (["venue"] as const) : []),
      ...(sp.total > 0 && sp.talking + sp.notContacted === 0 ? (["sponsors"] as const) : []),
      ...(crewSummary(event).full ? (["crew"] as const) : []),
    ];
  }, [guests, picked, event]);
  const milestones = useMemo(() => (now ? timelineFor(event, now, done) : []), [event, now, done]);
  const shared: Shared = { picked, setPicked, openPeople, people: guests, setPeople: setGuests, milestones, onDone: toast.show };

  const day = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className={cn("quiet min-h-screen bg-card text-foreground transition-colors duration-200", phase === "night" && "night")}>
      <div className={cn("mx-auto max-w-xl px-4 pt-6 sm:pt-10", phase === "before" ? "pb-48" : phase === "night" ? "pb-36" : "pb-16")}>
        <header className="mb-8 flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted-foreground">Sample event</p>
          <Segmented value={phase} options={PHASES} onChange={setPhase} />
        </header>

        <AnimatePresence mode="wait">
          <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15, ease: EASE_OUT }} className="flex flex-col gap-10">
            {phase === "before" && <Before event={event} now={now} day={day} s={shared} />}
            {phase === "night" && <Night event={event} now={now} onDone={toast.show} />}
            {phase === "after" && <After event={event} onDone={toast.show} />}
          </motion.div>
        </AnimatePresence>
      </div>
      {phase === "before" && <TalkDock event={event} onDone={toast.show} />}
      <PeopleSheet open={sheet} onClose={() => { setSheet(false); setFocus(null); }} view={view} setView={setView} focus={focus} setFocus={setFocus} people={guests} setPeople={setGuests} onDone={toast.show} />
      {toast.node}
    </div>
  );
}

type Notify = (t: string, undo?: () => void) => void;
type Shared = { picked: string | null; setPicked: (n: string | null) => void; openPeople: (v: PeopleView, id?: string | null) => void; people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; milestones: Milestone[]; onDone: Notify };

/** Section heading: card title size, with an optional quiet count on the right. */
function Head({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.015em]">{title}</h2>
      {aside && <span className="text-[13px] text-muted-foreground">{aside}</span>}
    </div>
  );
}

/* ---------- Before ---------- */

function Before({ event, now, day, s }: { event: Event; now: Date | null; day: string; s: Shared }) {
  return (
    <>
      <EventCard event={event} now={now} day={day} s={s} />
      <NextSteps event={event} onDone={s.onDone} onPick={s.setPicked} />
      <ToSend event={event} onDone={s.onDone} />
      <More event={event} now={now} s={s} />
    </>
  );
}

/** The event itself: name, when and where, the countdown, who's coming and where the money stands. */
function EventCard({ event, now, day, s }: { event: Event; now: Date | null; day: string; s: Shared }) {
  const c = now ? countdown(eventStart(event), now) : null;
  const venue = venuesFor(event).find((v) => v.name === s.picked);
  const m = moneySummary(event, PULSE.going, SAMPLE_OWED);
  return (
    <section className="surface rounded-lg p-5 sm:p-6">
      <h1 className="font-display text-[32px] leading-[1.1]">{event.name}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
        <span>{day}, doors <span className="font-mono text-[13px]">{event.programme[0]?.time ?? "18:00"}</span></span>
        <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{venue ? `${venue.name}, ${venue.area}` : `${event.city}, venue to pick`}</span>
      </p>
      <div className="mt-6 flex gap-5 sm:gap-7" aria-label={c ? `${c.days} days ${c.hours} hours ${c.minutes} minutes to go` : "Counting down"}>
        <Digit value={c?.days ?? 0} label="days" />
        <Digit value={c?.hours ?? 0} label="hours" />
        <Digit value={c?.minutes ?? 0} label="mins" />
        <Digit value={c?.seconds ?? 0} label="secs" />
      </div>
      <div className="mt-6 flex items-center justify-between gap-4 border-t pt-4">
        <button onClick={() => s.openPeople("guests")} className="group flex min-w-0 items-center gap-3 text-left">
          <AvatarGroup names={RECENT.slice(0, 3)} extra={PULSE.going - 3} />
          <span className="min-w-0">
            <span className="block font-semibold tabular-nums"><AnimatedNumber value={PULSE.going} /> going</span>
            <span className="block text-[13px] text-muted-foreground group-hover:text-foreground">of {PULSE.capacity} spots, +{PULSE.newThisWeek} this week</span>
          </span>
        </button>
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums">{m.profit >= 0 ? "+" : ""}{gbp(m.profit)}</span>
          <span className="block text-[13px] text-muted-foreground">on track</span>
        </span>
      </div>
    </section>
  );
}

const KIND_ICON = { approve: Mail, pay: CreditCard, choose: MapPin, crew: Users, task: CheckCircle2 } as const;
const KIND_ACTION = { approve: "Approve", pay: "Mark as paid", choose: "Compare venues", crew: "Ask your crew list", task: "Mark done" } as const;

/** Three next steps, each a card with one line of why and one main action. Drafts to send live in the tray below. */
function NextSteps({ event, onDone, onPick }: { event: Event; onDone: Notify; onPick: (n: string | null) => void }) {
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => upNext(event, done, Infinity).filter((i) => i.kind !== "approve"), [event, done]);
  const items = all.slice(0, 3);
  const finish = (item: UpNext, text: string) => {
    setDone((d) => [...d, item.id]);
    setOpen(null);
    onDone(text, () => setDone((d) => d.filter((x) => x !== item.id)));
  };
  return (
    <section>
      <Head title="Next steps" aside={all.length === 0 ? "All clear" : `${all.length} waiting on you`} />
      <div className="flex flex-col gap-3">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind];
            const action = event.actions.find((a) => a.id === item.id);
            return (
              <motion.article key={item.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.15, ease: EASE_OUT } }} transition={{ duration: 0.2, ease: EASE_OUT }} className="surface rounded-lg p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[18px] font-semibold leading-snug tracking-[-0.01em]">{item.title}</h3>
                    <p className="mt-0.5 text-[15px] text-muted-foreground">{item.kind === "pay" && action ? `${item.detail}. ${action.body}` : item.detail}</p>
                    <AnimatePresence initial={false}>
                      {item.kind === "choose" && open === item.id && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
                          <div className="grid gap-2 pt-3 sm:grid-cols-2">
                            {event.venue.shortlist.slice(0, 2).map((v) => (
                              <button key={v.name} onClick={() => { onPick(v.name); finish(item, `${v.name} picked`); }} className="rounded-md border bg-background p-3 text-left hover:bg-muted">
                                <span className="block font-medium">{v.name}</span>
                                <span className="block text-[13px] text-muted-foreground">{v.area}, fits {v.capacity}, £{v.price.toLocaleString("en-GB")}</span>
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          if (item.kind === "choose") setOpen(open === item.id ? null : item.id);
                          else finish(item, item.kind === "pay" ? `${action?.title ?? "Payment"} marked as paid` : item.kind === "crew" ? "Call out sent to your crew list" : "Marked done");
                        }}
                        className={BTN.ink}
                      >
                        {item.kind === "choose" && open === item.id ? "Hide venues" : KIND_ACTION[item.kind]}
                      </button>
                      <button onClick={() => finish(item, "Moved to later")} className={BTN.line}>Later</button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
        {items.length === 0 && (
          <div className="flex flex-col items-center rounded-lg border border-dashed bg-background py-10 text-center">
            <Inbox className="size-6 text-muted-foreground" />
            <p className="mt-2 font-medium">Nothing waiting on you</p>
            <p className="text-[13px] text-muted-foreground">New steps land here as the date gets closer.</p>
          </div>
        )}
      </div>
    </section>
  );
}

type Draft = { id: string; kind: "Email" | "Announce"; title: string; reason: string; body: string; state: "todo" | "later" | "sent" };
const REASON: Record<string, string> = {
  venue: "You haven't picked a venue yet",
  sponsors: "The headline sponsor slot is still open",
  volunteers: "Door and photo shifts are short",
};

/** Drafts waiting for a yes, one row each, inbox style. Nothing goes out until you approve it. */
function ToSend({ event, onDone }: { event: Event; onDone: Notify }) {
  const [drafts, setDrafts] = useState<Draft[]>(() => [
    ...event.actions.filter((a) => a.kind === "email" && a.status === "draft").map<Draft>((a) => ({ id: a.id, kind: "Email", title: a.title, reason: REASON[a.panel] ?? (a.to ? `To ${a.to}` : "Ready to check"), body: a.body, state: "todo" })),
    { id: "ann1", kind: "Announce", title: "Doors and dress code reminder", reason: `Goes to your ${PULSE.going} guests on the morning`, body: `See you tonight at ${event.name}. Doors open at ${event.programme[0]?.time ?? "18:00"}, smart casual, bring your ticket QR.`, state: "todo" },
  ]);
  const [tab, setTab] = useState<"todo" | "sent">("todo");
  const [open, setOpen] = useState<string | null>(null);
  const move = (id: string, state: Draft["state"], text: string) => {
    const before = drafts;
    setDrafts((d) => d.map((x) => (x.id === id ? { ...x, state } : x)));
    setOpen(null);
    onDone(text, () => setDrafts(before));
  };
  const todo = drafts.filter((d) => d.state === "todo");
  const sent = drafts.filter((d) => d.state === "sent");
  const rows = tab === "todo" ? todo : sent;
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.015em]">To send</h2>
        <div className="flex gap-1.5">
          {([["todo", `To send ${todo.length}`], ["sent", `Sent ${sent.length}`]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={cn("rounded-sm border px-2.5 py-1 text-[13px] font-medium tabular-nums", tab === id ? "border-foreground/20 bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>{label}</button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <ul className="surface divide-y overflow-hidden rounded-lg">
          <AnimatePresence initial={false}>
            {rows.map((d) => (
              <motion.li key={d.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-[4.75rem] shrink-0"><span className="inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{d.kind === "Email" ? <Mail className="size-3" /> : <Megaphone className="size-3" />}{d.kind}</span></span>
                  <button onClick={() => setOpen(open === d.id ? null : d.id)} aria-expanded={open === d.id} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-medium">{d.title}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{d.reason}</span>
                  </button>
                  {d.state === "todo" ? (
                    <div className="hidden shrink-0 gap-1.5 sm:flex">
                      <button onClick={() => move(d.id, "sent", `${d.title} approved`)} className={cn(BTN.ink, BTN.sm)}>Approve</button>
                      <button onClick={() => move(d.id, "later", "Moved to later")} className={cn(BTN.line, BTN.sm)}>Later</button>
                    </div>
                  ) : (
                    <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted-foreground"><Check className="size-3.5" />Sent</span>
                  )}
                </div>
                <AnimatePresence initial={false}>
                  {open === d.id && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
                      <blockquote className="mt-3 border-l-2 pl-3 text-[15px] leading-relaxed text-foreground/80 sm:ml-[5.5rem]">“{d.body}”</blockquote>
                    </motion.div>
                  )}
                </AnimatePresence>
                {d.state === "todo" && (
                  <div className="mt-3 flex gap-1.5 sm:hidden">
                    <button onClick={() => move(d.id, "sent", `${d.title} approved`)} className={cn(BTN.ink, BTN.sm)}>Approve</button>
                    <button onClick={() => move(d.id, "later", "Moved to later")} className={cn(BTN.line, BTN.sm)}>Later</button>
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed bg-background px-4 py-6 text-center text-[13px] text-muted-foreground">
          {tab === "todo" ? "Nothing to send. New drafts show up here for your yes." : "Nothing sent yet. Approved drafts move here."}
        </p>
      )}
    </section>
  );
}

/** Everything else, one tap away: people, crew, timeline, venue, money, listings. */
function More({ event, now, s }: { event: Event; now: Date | null; s: Shared }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="group flex items-center gap-1.5 text-[15px] font-medium">
        {open ? "Less" : "More"}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
      </button>
      {!open && <p className="mt-0.5 text-[13px] text-muted-foreground">People, crew, timeline, venue, money and where it's listed</p>}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
            <div className="flex flex-col gap-10 pt-6">
              <People event={event} s={s} />
              <CrewCard event={event} onDone={s.onDone} />
              <TimelineCard event={event} items={s.milestones} now={now} />
              <VenueCard venues={venuesFor(event)} picked={s.picked} onPick={s.setPicked} onDone={s.onDone} />
              <MoneyCard event={event} onDone={s.onDone} />
              <Targets event={event} />
              <Listings onDone={s.onDone} />
              <InHand />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Talk bar pinned to the bottom, with one suggestion chip and the event's suggestion card just above it. */
function TalkDock({ event, onDone }: { event: Event; onDone: Notify }) {
  const [text, setText] = useState("");
  const [card, setCard] = useState<TalkReply | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [seq, setSeq] = useState(1);
  const ask = (q: string) => {
    if (!q.trim()) return;
    const r = talkReply(q, event, seq);
    setCard(r); setDraft(r.body); setEditing(false);
    setSeq((n) => n + 1);
    setText("");
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };
  const chip = TALK_SUGGESTIONS[(seq - 1) % TALK_SUGGESTIONS.length] ?? "Remind people who haven't replied";
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-card via-card/95 to-transparent px-4 pb-4 pt-8 sm:pb-6">
      <div className="pointer-events-auto mx-auto max-w-xl">
        <AnimatePresence>
          {card && (
            <motion.div key={card.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="mb-2 rounded-lg border bg-background p-4">
              <p className="text-[12px] font-medium text-muted-foreground">Your event suggests</p>
              <p className="mt-0.5 text-[17px] font-semibold leading-snug">{card.title}</p>
              {editing ? (
                <textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} aria-label="Edit the draft" className="mt-2 w-full resize-none rounded-sm border bg-background p-3 text-[15px] leading-relaxed outline-none focus:border-foreground/30" />
              ) : (
                <blockquote className="mt-2 border-l-2 pl-3 text-[15px] leading-relaxed text-foreground/80">“{draft}”</blockquote>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => { const c = card; setCard(null); onDone(c.done, () => setCard(c)); }} className={cn(BTN.ink, BTN.sm)}>Approve</button>
                <button onClick={() => setEditing((e) => !e)} className={cn(BTN.line, BTN.sm)}>{editing ? "Done editing" : "Edit"}</button>
                <button onClick={() => setCard(null)} className={cn(BTN.ghost, BTN.sm)}>Dismiss</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {!card && !text && (
          <button onClick={() => ask(chip)} className="mb-2 rounded-sm border bg-background px-2.5 py-1 text-[13px] text-muted-foreground hover:text-foreground">{chip}</button>
        )}
        <form onSubmit={submit} className="flex items-center gap-2 rounded-full border bg-muted p-1.5 pl-5 focus-within:border-foreground/30">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell your event what you need" aria-label="Tell your event what you need" className="min-w-0 flex-1 bg-transparent py-1.5 text-[16px] outline-none placeholder:text-muted-foreground" />
          <button type="submit" disabled={!text.trim()} className={cn(BTN.ink, "h-9 px-4")}>Ask<ArrowUp className="size-4" /></button>
        </form>
      </div>
    </div>
  );
}

function People({ event, s }: { event: Event; s: Shared }) {
  const going = pulseShare(PULSE.going, PULSE.capacity);
  const goal = goalTargets(event, { attendees: PULSE.going, intros: 0, sponsors: 0 }).find((t) => t.label.includes("attend"));
  return (
    <section>
      <Head title="People" aside={`Guests and sponsors, +${PULSE.newThisWeek} this week`} />
      <div className="surface grid divide-y rounded-lg sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Tile label="Going" sub={goal ? `goal ${goal.target}, ${PULSE.capacity} spots` : `of ${PULSE.capacity} spots`}><AnimatedNumber value={PULSE.going} /><Bar value={goal ? goal.share : going} className="mt-3" /></Tile>
        <Tile label="Replied" sub={`${PULSE.replied} of ${PULSE.invited} invited`}><AnimatedNumber value={pulseShare(PULSE.replied, PULSE.invited)} />%</Tile>
        <Tile label="Profiles filled" sub="ready to meet people"><AnimatedNumber value={PULSE.profiles} /></Tile>
      </div>
      <div className="mt-3"><SponsorStrip people={s.people} onOpen={() => s.openPeople("sponsors")} /></div>
      <div className="mt-3"><PeoplePreview people={s.people} setPeople={s.setPeople} onOpen={(id) => s.openPeople("everyone", id)} onDone={s.onDone} /></div>
      <button onClick={() => s.openPeople("guests")} className="surface surface-hover mt-3 flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left">
        <AvatarGroup names={RECENT} extra={PULSE.newThisWeek - RECENT.length} />
        <span className="flex-1 text-[13px] text-muted-foreground">joined since Monday</span>
        <span className="text-[13px] font-medium">See all people</span>
      </button>
    </section>
  );
}

function Targets({ event }: { event: Event }) {
  const ts = goalTargets(event, { attendees: PULSE.going, intros: 0, sponsors: 1 });
  if (!ts.length) return null;
  return (
    <section>
      <Head title="Your goals" />
      <div className="surface grid gap-4 rounded-lg p-4 sm:grid-cols-3">
        {ts.map((t) => (
          <div key={t.label}>
            <p><span className="font-semibold tabular-nums">{t.current}</span><span className="text-muted-foreground"> of {t.target} {t.label}</span></p>
            <Bar value={t.share} className="mt-1.5" />
            {t.label.includes("intro") && <p className="mt-1 text-[13px] text-muted-foreground">Counts up on the night</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

function MoneyCard({ event, onDone }: { event: Event; onDone: Notify }) {
  const [open, setOpen] = useState(false);
  const m = moneySummary(event, PULSE.going, SAMPLE_OWED);
  return (
    <section>
      <Head title="Money" />
      <div className="surface overflow-hidden rounded-lg">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/50">
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-muted-foreground">On track for</span>
            <span className={cn("block text-[24px] font-semibold tracking-[-0.02em]", m.profit >= 0 ? "" : "text-accent")}>{m.profit >= 0 ? "+" : ""}{gbp(m.profit)}</span>
            <span className="block text-[13px] text-muted-foreground">{gbp(m.owedTotal)} still owed to you, {gbp(m.ifPaid)} if it all comes in</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
              <div className="flex flex-col gap-4 border-t px-4 pb-4 pt-3">
                <div>
                  <p className="mb-2 text-[13px] text-muted-foreground">Who owes you</p>
                  <ul className="flex flex-col gap-2">
                    {m.owed.map((o) => (
                      <li key={o.who} className="flex items-center gap-3">
                        <span className="min-w-0 flex-1"><span className="block font-medium">{o.who}</span><span className="block text-[13px] text-muted-foreground">{o.what}</span></span>
                        <span className="font-medium tabular-nums">{gbp(o.amount)}</span>
                        <button onClick={() => onDone(`Nudge to ${o.who} drafted for you to check`)} className={cn(BTN.line, BTN.sm)}>Nudge</button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-[13px] text-muted-foreground">In and out</p>
                  <ul className="flex flex-col gap-1.5 text-[15px]">
                    <li className="flex justify-between"><span>Tickets, {PULSE.going} at {gbp(event.money.ticketPrice ?? 0)}</span><span className="tabular-nums">+{gbp(m.tickets)}</span></li>
                    {event.money.costs.map((c) => <li key={c.label} className="flex justify-between text-muted-foreground"><span>{c.label}</span><span className="tabular-nums">-{gbp(c.amount)}</span></li>)}
                  </ul>
                </div>
                <p className="text-[13px] text-muted-foreground">Ripple keeps track. Money moves through your own bank and ticketing apps.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function Tile({ label, sub, children }: { label: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="p-4">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[24px] font-semibold tracking-[-0.02em]">{children}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function Listings({ onDone }: { onDone: Notify }) {
  const [list, setList] = useState<Listing[]>(SAMPLE_LISTINGS);
  const [adding, setAdding] = useState(false);
  const [link, setLink] = useState("");
  const [err, setErr] = useState(false);
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!isPartifulLink(link)) { setErr(true); return; }
    const before = list;
    setList((l) => l.map((x) => (x.platform === "Partiful" ? { ...x, status: "live", detail: "Link added" } : x)));
    setAdding(false); setLink(""); setErr(false);
    onDone("Partiful link added", () => setList(before));
  };
  return (
    <section>
      <Head title="Where it's listed" aside={`${listedCount(list)} of ${list.length} live`} />
      <div className="surface grid grid-cols-3 divide-x rounded-lg">
        {list.map((l) => (
          <div key={l.platform} className="min-w-0 p-3.5">
            <span className="block font-medium">{l.platform}</span>
            {l.status === "live" ? (
              <>
                <span className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground"><span className="size-1.5 rounded-full bg-foreground/40" />Live</span>
                <span className="block truncate text-[13px] text-muted-foreground">{l.detail}</span>
              </>
            ) : (
              <button onClick={() => setAdding((a) => !a)} className="mt-1.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[13px] font-medium hover:bg-muted"><Plus className="size-3" />Add link</button>
            )}
          </div>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
            <div className="mt-2 flex items-center gap-2 rounded-full border bg-background p-1 pl-4 focus-within:border-foreground/30">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <input autoFocus value={link} onChange={(e) => { setLink(e.target.value); setErr(false); }} placeholder="Paste your Partiful event link" aria-label="Partiful event link" className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-muted-foreground" />
              <button type="submit" disabled={!link.trim()} className={cn(BTN.ink, BTN.sm)}>Add</button>
            </div>
            {err && <p className="mt-1.5 text-[13px] text-accent">That doesn't look like a Partiful link. It should start with https://partiful.com</p>}
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
}

function InHand() {
  return (
    <section>
      <Head title="In hand" />
      <ul className="surface divide-y rounded-lg">
        {IN_HAND.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 px-4 py-3 text-[15px]">
            <Icon className="size-4 text-muted-foreground" />{text}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- On the night ---------- */

type Arrival = { id: string; name: string; who: string; vip: boolean; in: boolean };
const initials = (n: string) => n.split(" ").map((p) => p[0]).join("").slice(0, 2);

function Night({ event, now, onDone }: { event: Event; now: Date | null; onDone: Notify }) {
  const [list, setList] = useState<Arrival[]>(() => SAMPLE_GUESTS.filter((g) => g.status !== "invited").map((g, i) => ({ id: g.id, name: g.name, who: `${g.role}, ${g.company}`, vip: g.vip, in: i === 2 })));
  const [q, setQ] = useState("");
  const inside = 96 + list.filter((g) => g.in).length;
  const clock = now ? now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "--:--";
  const nowIndex = 2;
  const shown = list.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => Number(a.in) - Number(b.in));
  const toggle = (g: Arrival) => {
    setList((l) => l.map((x) => (x.id === g.id ? { ...x, in: !x.in } : x)));
    if (!g.in) onDone(`${g.name} checked in`, () => setList((l) => l.map((x) => (x.id === g.id ? { ...x, in: false } : x))));
  };
  return (
    <>
      <section>
        <p className="text-[13px] text-muted-foreground">Arrived</p>
        <p className="mt-1 text-[56px] font-semibold leading-none tracking-[-0.035em]"><AnimatedNumber value={inside} /><span className="text-[22px] font-medium tracking-normal text-muted-foreground"> of {PULSE.going}</span></p>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-track"><motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${pulseShare(inside, PULSE.going)}%` }} transition={{ duration: 0.25, ease: EASE_OUT }} /></div>
        <p className="mt-3 text-[13px] text-muted-foreground"><span className="font-mono">{clock}</span>, now: {event.programme[nowIndex]?.title ?? "Doors open"}</p>
      </section>

      <section>
        <label className="flex h-14 items-center gap-3 rounded-full border bg-background px-5 focus-within:border-foreground/40">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a guest by name" aria-label="Find a guest by name" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground" />
        </label>
        <ul className="surface mt-3 divide-y overflow-hidden rounded-lg">
          {shown.map((g) => (
            <motion.li key={g.id} layout transition={{ duration: 0.2, ease: EASE_OUT }} className="flex items-center gap-3 px-4 py-3 sm:gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-[15px] font-semibold">{initials(g.name)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{g.name}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{g.in ? "Arrived" : g.vip ? "VIP, expected" : "Expected"}<span className="hidden sm:inline">, {g.who}</span></span>
              </span>
              {g.in ? (
                <button onClick={() => toggle(g)} aria-label={`Undo check in for ${g.name}`} className="flex size-12 shrink-0 items-center justify-center rounded-full border text-muted-foreground hover:text-foreground"><Check className="size-5" /></button>
              ) : (
                <button onClick={() => toggle(g)} className="h-12 shrink-0 rounded-full bg-primary px-5 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90">Check in</button>
              )}
            </motion.li>
          ))}
          {shown.length === 0 && <li className="px-4 py-6 text-center text-[15px] text-muted-foreground">No one by that name. Check the spelling or add them at the door.</li>}
        </ul>
      </section>

      <section>
        <Head title="Crew on shift" />
        <ul className="surface divide-y rounded-lg">
          {[{ n: "Kofi Asante", r: "Door", ok: true }, { n: "Sara Mensah", r: "Check in", ok: true }, { n: "Photos", r: "Not covered", ok: false }].map((c) => (
            <li key={c.n} className="flex items-center gap-3 px-4 py-3">
              <DoorOpen className={cn("size-4", c.ok ? "text-muted-foreground" : "text-accent")} />
              <span className="font-medium">{c.n}</span>
              <span className={cn("ml-auto text-[15px]", c.ok ? "text-muted-foreground" : "text-accent")}>{c.r}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <Head title="Tonight" />
        <ol className="surface flex flex-col gap-1 rounded-lg p-4">
          {event.programme.map((b, i) => (
            <li key={b.time} className="flex items-center gap-3 py-1.5">
              <span className={cn("size-1.5 shrink-0 rounded-full", i < nowIndex ? "bg-muted-foreground/30" : i === nowIndex ? "bg-accent" : "bg-border")} />
              <span className="w-12 font-mono text-[13px] text-muted-foreground">{b.time}</span>
              <span className={cn(i === nowIndex ? "font-semibold" : i < nowIndex ? "text-muted-foreground line-through" : "")}>{b.title}</span>
              {i === nowIndex && <span className="ml-auto text-[13px] font-medium text-accent">Now</span>}
            </li>
          ))}
        </ol>
        <button onClick={() => onDone("Door scanner opens here once the event is live")} className={cn(BTN.line, "mt-3 h-14 w-full text-[17px]")}><ScanLine className="size-5" />Open door scanner</button>
      </section>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-card via-card/95 to-transparent px-4 pb-4 pt-8 sm:pb-6">
        <div className="pointer-events-auto mx-auto max-w-xl">
          <button onClick={() => onDone("Announcement drafted for you to check before it goes to the room")} className={cn(BTN.ink, BTN.big)}><Megaphone className="size-6" />Announce</button>
        </div>
      </div>
    </>
  );
}

/* ---------- After ---------- */

function After({ event, onDone }: { event: Event; onDone: Notify }) {
  return (
    <>
      <section className="surface rounded-lg p-5 sm:p-6">
        <p className="text-[13px] text-muted-foreground">How it went</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.1]">{event.name}</h1>
        <div className="mt-6 grid grid-cols-3 gap-4">
          {[{ v: 74, s: "%", l: "turned up" }, { v: 46, s: "", l: "intros made" }, { v: 31, s: "", l: "new contacts" }].map((m) => (
            <div key={m.l}><p className="text-[32px] font-semibold leading-none tracking-[-0.03em]"><AnimatedNumber value={m.v} />{m.s}</p><p className="mt-1.5 text-[13px] text-muted-foreground">{m.l}</p></div>
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-2 border-t pt-4">
          {goalTargets(event, { attendees: 135, intros: 46, sponsors: 1 }).map((t) => (
            <div key={t.label} className="flex items-center gap-2 text-[15px]">
              {t.met ? <CheckCircle2 className="size-4 text-muted-foreground" /> : <TargetIcon className="size-4 text-accent" />}
              <span>{t.current} of {t.target} {t.label}</span>
              <span className="ml-auto text-[13px] text-muted-foreground">{t.met ? "Goal met" : `${t.share}%`}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <Head title="Wrap up" aside="3 to do" />
        <ul className="surface divide-y rounded-lg">
          {[{ t: "Thank you note to 135 guests", d: "With photos and the next date", a: "Send thank you" }, { t: "Pay your 6 crew", d: "Hours logged on the night", a: "Review hours" }, { t: "Report for Northwind Bank", d: "Turnout and who they met", a: "Open report" }].map((w) => (
            <li key={w.t} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{w.t}</span><span className="block truncate text-[13px] text-muted-foreground">{w.d}</span></span>
              <button onClick={() => onDone(`${w.a}: sample only`)} className={cn(BTN.line, BTN.sm)}>{w.a}</button>
            </li>
          ))}
        </ul>
      </section>
      <button onClick={() => onDone("New event started from this one")} className={cn(BTN.ink, "h-14 w-full text-[17px]")}><Repeat className="size-5" />Run it again</button>
    </>
  );
}
