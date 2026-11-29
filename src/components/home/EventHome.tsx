import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Check, CheckCircle2, ChevronDown, Clock, CreditCard, DoorOpen, Link2, Mail, MapPin, MessageSquareText, Inbox, Plus, Repeat, ScanLine, Target as TargetIcon, Users } from "lucide-react";
import { type Event } from "@/lib/event";
import { EVENT_HUES, PHASES, SAMPLE_GUESTS, SAMPLE_LISTINGS, SAMPLE_OWED, TALK_SUGGESTIONS, countdown, eventStart, gbp, goalTargets, hueOf, isPartifulLink, listedCount, moneySummary, phaseFor, pulseShare, stageFor, STAGES, talkReply, upNext, venuesFor, waitingCount, crewSummary, sponsorSummary, timelineFor, upcomingMilestones, type EventHue, type Guest, type Milestone, type MilestoneId, type PeopleView, type Listing, type Phase, type Pulse, type TalkReply, type UpNext } from "@/lib/event-home";
import { PeopleSheet } from "@/components/home/GuestSheet";
import { CrewCard, PeoplePreview, SponsorStrip, TimelineCard, TimelineStrip } from "@/components/home/PlanCards";
import { VenueCard } from "@/components/home/VenueCard";
import { AnimatedNumber, AvatarGroup, Bar, Digit, ExpandableCard, Segmented, useToast } from "@/components/home/parts";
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
  const [hue, setHue] = useState<EventHue>("indigo");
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
  const shared: Shared = { hue, setHue, picked, setPicked, openPeople, people: guests, setPeople: setGuests, milestones, onDone: toast.show };

  const day = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="quiet min-h-screen bg-card text-foreground">
      <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 sm:pt-10">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Sample event</p>
            <h1 className="text-lg font-semibold tracking-tight">{event.name}</h1>
          </div>
          <Segmented value={phase} options={PHASES} onChange={setPhase} />
        </header>

        <AnimatePresence mode="wait">
          <motion.div key={phase} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }} className="space-y-7">
            {phase === "before" && <Before event={event} now={now} day={day} s={shared} />}
            {phase === "night" && <Night event={event} now={now} onDone={toast.show} />}
            {phase === "after" && <After event={event} onDone={toast.show} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <PeopleSheet open={sheet} onClose={() => { setSheet(false); setFocus(null); }} view={view} setView={setView} focus={focus} setFocus={setFocus} people={guests} setPeople={setGuests} onDone={toast.show} />
      {toast.node}
    </div>
  );
}

type Notify = (t: string, undo?: () => void) => void;
type Shared = { hue: EventHue; setHue: (h: EventHue) => void; picked: string | null; setPicked: (n: string | null) => void; openPeople: (v: PeopleView, id?: string | null) => void; people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; milestones: Milestone[]; onDone: Notify };

function Hero({ event, now, day, s }: { event: Event; now: Date | null; day: string; s: Shared }) {
  const c = now ? countdown(eventStart(event), now) : null;
  const stage = stageFor(c?.days ?? 11);
  const h = hueOf(s.hue);
  const venue = venuesFor(event).find((v) => v.name === s.picked);
  const [dd, mon] = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).split(" ");
  return (
    <section className="rounded-lg border bg-background">
      <div className="flex items-start gap-4 p-4 sm:p-5">
        <div className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-md border" aria-label="Event banner">
          <span className="h-1 w-full transition-colors duration-300" style={{ backgroundColor: `oklch(0.55 0.09 ${h})` }} />
          <span className="pt-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{mon}</span>
          <span className="pb-1.5 text-xl font-semibold leading-tight tabular-nums">{dd}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{venue ? `${venue.area}, ${venue.name}` : `${event.city}, venue to pick`}</span>
            <span>{day}, doors {event.programme[0]?.time ?? "18:00"}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{event.headcount ?? "?"} people</span>
          </div>
          <div className="mt-3 flex gap-5 sm:gap-7" aria-label={c ? `${c.days} days ${c.hours} hours ${c.minutes} minutes to go` : "Counting down"}>
            <Digit value={c?.days ?? 0} label="days" />
            <Digit value={c?.hours ?? 0} label="hours" />
            <Digit value={c?.minutes ?? 0} label="mins" />
            <Digit value={c?.seconds ?? 0} label="secs" />
          </div>
        </div>
      </div>
      <div className="border-t px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-medium">Stage {stage.index + 1} of {STAGES.length}: {stage.name}</span>
          <span className="text-muted-foreground">Next: {STAGES[stage.index + 1] ?? "Doors open"}</span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {STAGES.map((st, i) => (
            <motion.div key={st} className={cn("h-1 rounded-full", i < stage.index ? "bg-foreground/70" : i === stage.index ? "bg-primary" : "bg-track")} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ originX: 0 }} transition={{ delay: 0.05 + i * 0.05, duration: 0.3 }} />
          ))}
        </div>
        <TimelineStrip items={upcomingMilestones(s.milestones)} now={now} onOpen={() => document.getElementById("timeline")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
      </div>
      <div className="flex items-center gap-2 border-t px-4 py-2.5 sm:px-5">
        <span className="text-xs text-muted-foreground">Event colour</span>
        {EVENT_HUES.map((x) => (
          <button key={x.id} onClick={() => s.setHue(x.id)} aria-label={x.label} aria-pressed={s.hue === x.id} className={cn("size-3.5 rounded-full ring-offset-2 ring-offset-background transition-shadow", s.hue === x.id ? "ring-1 ring-foreground/50" : "hover:ring-1 hover:ring-border")} style={{ backgroundColor: `oklch(0.55 0.09 ${x.hue})` }} />
        ))}
      </div>
    </section>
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
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Where it's listed</h2>
        <span className="text-[13px] text-muted-foreground">{listedCount(list)} of {list.length} live</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {list.map((l) => (
          <div key={l.platform} className="rounded-lg border bg-background p-3">
            <span className="flex items-center gap-1.5 text-sm font-semibold">{l.platform}</span>
            {l.status === "live" ? (
              <>
                <span className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-foreground/40" />Live</span>
                <span className="block truncate text-xs text-muted-foreground">{l.detail}</span>
              </>
            ) : (
              <button onClick={() => setAdding((a) => !a)} className="mt-2 inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-medium hover:bg-accent"><Plus className="size-3" />Add link</button>
            )}
          </div>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 flex items-center gap-2 rounded-lg border bg-background p-1.5 pl-3.5">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <input autoFocus value={link} onChange={(e) => { setLink(e.target.value); setErr(false); }} placeholder="Paste your Partiful event link" aria-label="Partiful event link" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground" />
              <button type="submit" disabled={!link.trim()} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-30">Add</button>
            </div>
            {err && <p className="mt-1.5 text-xs text-[var(--warning)]">That doesn't look like a Partiful link. It should start with https://partiful.com</p>}
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
}

function TalkBar({ event, onDone }: { event: Event; onDone: (t: string, undo?: () => void) => void }) {
  const [text, setText] = useState("");
  const [replies, setReplies] = useState<(TalkReply & { state: "open" | "done" })[]>([]);
  const [seq, setSeq] = useState(1);
  const ask = (q: string) => {
    if (!q.trim()) return;
    setReplies((r) => [{ ...talkReply(q, event, seq), state: "open" as const }, ...r].slice(0, 3));
    setSeq((s) => s + 1);
    setText("");
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };
  const settle = (id: string, state: "open" | "done") => setReplies((r) => r.map((x) => (x.id === id ? { ...x, state } : x)));
  return (
    <section>
      <form onSubmit={submit} className="flex items-center gap-2 rounded-lg border bg-background p-1.5 pl-4 focus-within:border-foreground/30">
        <MessageSquareText className="size-4 shrink-0 text-muted-foreground" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell your event what you need" aria-label="Tell your event what you need" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground" />
        <button type="submit" disabled={!text.trim()} aria-label="Send" className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity disabled:opacity-30"><ArrowUp className="size-4" /></button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {TALK_SUGGESTIONS.map((s) => (
          <button key={s} onClick={() => ask(s)} className="rounded-full border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground">{s}</button>
        ))}
      </div>
      <div className="mt-3 space-y-3">
        <AnimatePresence initial={false}>
          {replies.map((r) => (
            <motion.div key={r.id} layout initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, height: 0 }} className="rounded-lg border bg-background p-4">
              {r.state === "open" ? (
                <>
                  <p className="font-medium">{r.title}</p>
                  <p className="mt-1.5 rounded-md bg-muted px-3 py-2.5 text-sm leading-relaxed text-foreground/80">{r.body}</p>
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => { settle(r.id, "done"); onDone(r.done, () => settle(r.id, "open")); }} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">{r.action}</button>
                    <button onClick={() => setReplies((x) => x.filter((y) => y.id !== r.id))} className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted">Not now</button>
                  </div>
                </>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground"><Check className="size-4 text-[var(--success)]" />{r.done}</p>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

const KIND_ICON = { approve: Mail, pay: CreditCard, choose: MapPin, crew: Users, task: CheckCircle2 } as const;

function UpNextList({ event, onDone, onPick }: { event: Event; onDone: Notify; onPick: (n: string | null) => void }) {
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const items = useMemo(() => upNext(event, done), [event, done]);
  const left = waitingCount(event, done);
  const finish = (item: UpNext, text: string) => {
    setDone((d) => [...d, item.id]);
    setOpen(null);
    onDone(text, () => setDone((d) => d.filter((x) => x !== item.id)));
  };
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Up next</h2>
        <span className="text-[13px] text-muted-foreground">{left === 0 ? "All clear" : `${left} waiting on you`}</span>
      </div>
      <div className="space-y-2.5">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind];
            const action = event.actions.find((a) => a.id === item.id);
            return (
              <ExpandableCard key={item.id} icon={<Icon className="size-4" />} title={item.title} detail={item.detail} open={open === item.id} onToggle={() => setOpen(open === item.id ? null : item.id)} tone={item.kind === "approve" ? "accent" : "default"}>
                {item.kind === "approve" && action && (
                  <>
                    <p className="rounded-md bg-muted px-3 py-2.5 text-sm leading-relaxed text-foreground/80">{action.body}</p>
                    <Actions primary="Approve and send" onPrimary={() => finish(item, `${action.title} approved`)} onLater={() => finish(item, "Moved to later")} />
                  </>
                )}
                {item.kind === "pay" && action && (
                  <>
                    <p className="rounded-md bg-muted px-3 py-2.5 text-sm leading-relaxed text-foreground/80">{action.body} You pay them from your own account, then mark it here.</p>
                    <Actions primary="Mark as paid" onPrimary={() => finish(item, `${action.title} marked as paid`)} onLater={() => finish(item, "Moved to later")} />
                  </>
                )}
                {item.kind === "choose" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {event.venue.shortlist.slice(0, 2).map((v) => (
                      <button key={v.name} onClick={() => { onPick(v.name); finish(item, `${v.name} picked`); }} className="rounded-md border p-3 text-left transition-colors hover:border-foreground/20 hover:bg-muted">
                        <span className="flex items-center gap-1 font-medium"><MapPin className="size-3.5 text-muted-foreground" />{v.area}</span>
                        <span className="block text-sm text-muted-foreground">{v.name}, fits {v.capacity}, £{v.price.toLocaleString("en-GB")}</span>
                      </button>
                    ))}
                  </div>
                )}
                {item.kind === "crew" && <Actions primary="Ask your crew list" onPrimary={() => finish(item, "Call out sent to your crew list")} onLater={() => finish(item, "Moved to later")} />}
                {item.kind === "task" && <Actions primary="Mark done" onPrimary={() => finish(item, "Marked done")} onLater={() => finish(item, "Moved to later")} />}
              </ExpandableCard>
            );
          })}
        </AnimatePresence>
        {items.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center rounded-lg border border-dashed bg-background py-8 text-center">
            <Inbox className="size-6 text-muted-foreground" />
            <p className="mt-2 font-medium">Nothing waiting on you</p>
            <p className="text-sm text-muted-foreground">New things land here as the date gets closer.</p>
          </motion.div>
        )}
      </div>
    </section>
  );
}

function Actions({ primary, onPrimary, onLater }: { primary: string; onPrimary: () => void; onLater: () => void }) {
  return (
    <div className="mt-3 flex gap-2">
      <button onClick={onPrimary} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">{primary}</button>
      <button onClick={onLater} className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted">Later</button>
    </div>
  );
}

function People({ event, s }: { event: Event; s: Shared }) {
  const going = pulseShare(PULSE.going, PULSE.capacity);
  const goal = goalTargets(event, { attendees: PULSE.going, intros: 0, sponsors: 0 }).find((t) => t.label.includes("attend"));
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">People</h2>
        <span className="text-[13px] text-muted-foreground">Guests and sponsors, +{PULSE.newThisWeek} this week</span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Tile label="Going" sub={goal ? `goal ${goal.target}, ${PULSE.capacity} spots` : `of ${PULSE.capacity} spots`}><AnimatedNumber value={PULSE.going} /><Bar value={goal ? goal.share : going} className="mt-3" /></Tile>
        <Tile label="Replied" sub={`${PULSE.replied} of ${PULSE.invited} invited`}><AnimatedNumber value={pulseShare(PULSE.replied, PULSE.invited)} />%</Tile>
        <Tile label="Profiles filled" sub="ready to meet people"><AnimatedNumber value={PULSE.profiles} /></Tile>
      </div>
      <div className="mt-2.5"><SponsorStrip people={s.people} onOpen={() => s.openPeople("sponsors")} /></div>
      <div className="mt-2.5"><PeoplePreview people={s.people} setPeople={s.setPeople} onOpen={(id) => s.openPeople("everyone", id)} onDone={s.onDone} /></div>
      <button onClick={() => s.openPeople("guests")} className="mt-2.5 flex w-full items-center gap-3 rounded-lg border bg-background px-4 py-3 text-left transition-colors hover:border-foreground/20">
        <AvatarGroup names={RECENT} extra={PULSE.newThisWeek - RECENT.length} />
        <span className="flex-1 text-sm text-muted-foreground">joined since Monday</span>
        <span className="text-[13px] text-muted-foreground">See all people</span>
      </button>
    </section>
  );
}

function Targets({ event }: { event: Event }) {
  const ts = goalTargets(event, { attendees: PULSE.going, intros: 0, sponsors: 1 });
  if (!ts.length) return null;
  return (
    <div className="rounded-lg border bg-background p-4">
      <p className="mb-3 flex items-center gap-1.5 text-sm font-medium"><TargetIcon className="size-4 text-muted-foreground" />Your goals</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {ts.map((t) => (
          <div key={t.label}>
            <p className="text-sm"><span className="font-semibold tabular-nums">{t.current}</span><span className="text-muted-foreground"> of {t.target} {t.label}</span></p>
            <Bar value={t.share} className="mt-1.5" />
            {t.label.includes("intro") && <p className="mt-1 text-xs text-muted-foreground">Counts up on the night</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function MoneyCard({ event, onDone }: { event: Event; onDone: Notify }) {
  const [open, setOpen] = useState(false);
  const m = moneySummary(event, PULSE.going, SAMPLE_OWED);
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">Money</h2>
      <div className="overflow-hidden rounded-lg border bg-background">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted-foreground">On track for</span>
            <span className={cn("block text-xl font-medium tracking-tight", m.profit >= 0 ? "" : "text-primary")}>{m.profit >= 0 ? "+" : ""}{gbp(m.profit)}</span>
            <span className="block text-sm text-muted-foreground">{gbp(m.owedTotal)} still owed to you, {gbp(m.ifPaid)} if it all comes in</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="space-y-4 border-t px-4 pb-4 pt-3">
                <div>
                  <p className="mb-2 text-xs text-muted-foreground">Who owes you</p>
                  <ul className="space-y-2">
                    {m.owed.map((o) => (
                      <li key={o.who} className="flex items-center gap-3 text-sm">
                        <span className="min-w-0 flex-1"><span className="block font-medium">{o.who}</span><span className="block text-muted-foreground">{o.what}</span></span>
                        <span className="font-medium tabular-nums">{gbp(o.amount)}</span>
                        <button onClick={() => onDone(`Nudge to ${o.who} drafted for you to check`)} className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium hover:bg-accent">Nudge</button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-xs text-muted-foreground">In and out</p>
                  <ul className="space-y-1.5 text-sm">
                    <li className="flex justify-between"><span>Tickets, {PULSE.going} at {gbp(event.money.ticketPrice ?? 0)}</span><span className="tabular-nums text-[var(--success)]">+{gbp(m.tickets)}</span></li>
                    {event.money.costs.map((c) => <li key={c.label} className="flex justify-between text-muted-foreground"><span>{c.label}</span><span className="tabular-nums">-{gbp(c.amount)}</span></li>)}
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Ripple keeps track. Money moves through your own bank and ticketing apps.</p>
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
    <div className="rounded-lg border bg-background p-3.5">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-medium tracking-tight">{children}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function InHand() {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">In hand</h2>
      <ul className="divide-y rounded-lg border bg-background">
        {IN_HAND.map(({ icon: Icon, text }, i) => (
          <motion.li key={text} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.06 }} className="flex items-center gap-3 px-4 py-3 text-sm">
            <Icon className="size-4 text-[var(--success)]" />{text}
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

function Before({ event, now, day, s }: { event: Event; now: Date | null; day: string; s: Shared }) {
  return (
    <>
      <Hero event={event} now={now} day={day} s={s} />
      <Listings onDone={s.onDone} />
      <TalkBar event={event} onDone={s.onDone} />
      <UpNextList event={event} onDone={s.onDone} onPick={s.setPicked} />
      <TimelineCard event={event} items={s.milestones} now={now} />
      <People event={event} s={s} />
      <CrewCard event={event} onDone={s.onDone} />
      <Targets event={event} />
      <VenueCard venues={venuesFor(event)} picked={s.picked} onPick={s.setPicked} onDone={s.onDone} />
      <MoneyCard event={event} onDone={s.onDone} />
      <InHand />
    </>
  );
}

function Night({ event, now, onDone }: { event: Event; now: Date | null; onDone: (t: string, undo?: () => void) => void }) {
  const [inside, setInside] = useState(0);
  useEffect(() => { const t = setTimeout(() => setInside(97), 300); return () => clearTimeout(t); }, []);
  const clock = now ? now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "--:--";
  const nowIndex = 2;
  return (
    <>
      <section className="rounded-lg border bg-background p-5">
        <p className="text-[13px] text-muted-foreground">Checked in</p>
        <p className="mt-1 text-3xl font-medium tracking-tight"><AnimatedNumber value={inside} /><span className="text-lg text-muted-foreground"> / {PULSE.going}</span></p>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-track"><motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${pulseShare(inside, PULSE.going)}%` }} transition={{ duration: 1 }} /></div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => onDone("Door scanner opens here once the event is live")} className="flex items-center justify-center gap-2 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"><ScanLine className="size-4" />Open door scanner</button>
          <button onClick={() => onDone("Message to everyone inside queued")} className="flex items-center justify-center gap-2 rounded-md border py-2 text-sm font-medium hover:bg-muted"><MessageSquareText className="size-4" />Message the room</button>
        </div>
      </section>
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Tonight</h2>
          <span className="text-[13px] tabular-nums text-muted-foreground">{clock}</span>
        </div>
        <ol className="relative space-y-1 rounded-lg border bg-background p-4">
          {event.programme.map((b, i) => (
            <li key={b.time} className="flex items-center gap-3 py-1.5">
              <span className={cn("size-1.5 shrink-0 rounded-full", i < nowIndex ? "bg-muted-foreground/30" : i === nowIndex ? "bg-primary" : "bg-border")} />
              <span className="w-12 text-sm tabular-nums text-muted-foreground">{b.time}</span>
              <span className={cn("text-sm", i === nowIndex ? "font-semibold" : i < nowIndex ? "text-muted-foreground line-through" : "")}>{b.title}</span>
              {i === nowIndex && <span className="ml-auto text-xs font-medium text-primary">Now</span>}
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold">Crew on shift</h2>
        <ul className="divide-y rounded-lg border bg-background">
          {[{ n: "Kofi Asante", r: "Door", ok: true }, { n: "Sara Mensah", r: "Check in", ok: true }, { n: "Photos", r: "Not covered", ok: false }].map((c) => (
            <li key={c.n} className="flex items-center gap-3 px-4 py-3 text-sm">
              <DoorOpen className={cn("size-4", c.ok ? "text-[var(--success)]" : "text-[var(--warning)]")} />
              <span className="font-medium">{c.n}</span>
              <span className="ml-auto text-muted-foreground">{c.r}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function After({ event, onDone }: { event: Event; onDone: (t: string, undo?: () => void) => void }) {
  return (
    <>
      <section className="rounded-lg border bg-background p-5">
        <p className="text-[13px] text-muted-foreground">How {event.name} went</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[{ v: 74, s: "%", l: "turned up" }, { v: 46, s: "", l: "intros made" }, { v: 31, s: "", l: "new contacts" }].map((m) => (
            <div key={m.l}><p className="text-3xl font-medium tracking-tight"><AnimatedNumber value={m.v} />{m.s}</p><p className="mt-1 text-[13px] text-muted-foreground">{m.l}</p></div>
          ))}
        </div>
        <div className="mt-5 space-y-2 border-t pt-4">
          {goalTargets(event, { attendees: 135, intros: 46, sponsors: 1 }).map((t) => (
            <div key={t.label} className="flex items-center gap-2 text-sm">
              {t.met ? <CheckCircle2 className="size-4 text-muted-foreground" /> : <TargetIcon className="size-4 text-primary" />}
              <span>{t.current} of {t.target} {t.label}</span>
              <span className="ml-auto text-muted-foreground">{t.met ? "Goal met" : `${t.share}%`}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold">Wrap up</h2>
        {[{ t: "Thank you note to 135 guests", d: "With photos and next date", a: "Send thank you" }, { t: "Pay your 6 crew", d: "Hours logged on the night", a: "Review hours" }, { t: "Report for Northwind Bank", d: "Turnout and who they met", a: "Open report" }].map((w) => (
          <div key={w.t} className="flex items-center gap-3 rounded-lg border bg-background px-4 py-3.5">
            <span className="min-w-0 flex-1"><span className="block font-medium">{w.t}</span><span className="block text-sm text-muted-foreground">{w.d}</span></span>
            <button onClick={() => onDone(`${w.a}: sample only`)} className="rounded-md bg-muted px-3 py-2 text-sm font-medium hover:bg-accent">{w.a}</button>
          </div>
        ))}
      </section>
      <button onClick={() => onDone("New event started from this one")} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Repeat className="size-4" />Run it again</button>
    </>
  );
}
