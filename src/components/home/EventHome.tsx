import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Check, CheckCircle2, Clock, DoorOpen, Mail, MapPin, MessageSquareText, PartyPopper, Repeat, ScanLine, Users } from "lucide-react";
import { type Event } from "@/lib/event";
import { PHASES, TALK_SUGGESTIONS, countdown, eventStart, phaseFor, pulseShare, stageFor, STAGES, talkReply, upNext, waitingCount, type Phase, type Pulse, type TalkReply, type UpNext } from "@/lib/event-home";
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

  const day = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="min-h-screen bg-card">
      <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 sm:pt-10">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">Sample event</p>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{event.name}</h1>
          </div>
          <Segmented value={phase} options={PHASES} onChange={setPhase} />
        </header>

        <AnimatePresence mode="wait">
          <motion.div key={phase} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }} className="space-y-6">
            {phase === "before" && <Before event={event} now={now} day={day} onDone={toast.show} />}
            {phase === "night" && <Night event={event} now={now} onDone={toast.show} />}
            {phase === "after" && <After event={event} onDone={toast.show} />}
          </motion.div>
        </AnimatePresence>
      </div>
      {toast.node}
    </div>
  );
}

function Hero({ event, now, day }: { event: Event; now: Date | null; day: string }) {
  const c = now ? countdown(eventStart(event), now) : null;
  const stage = stageFor(c?.days ?? 11);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-[oklch(0.2_0.04_275)] p-5 text-white sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-[oklch(0.6_0.21_258)] opacity-40 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full bg-[oklch(0.6_0.24_295)] opacity-30 blur-3xl" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
          <span>{day}, doors {event.programme[0]?.time ?? "18:00"}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{event.venue.selected ?? `${event.city}, venue to pick`}</span>
          <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{event.headcount ?? "?"} people</span>
        </div>
        <div className="mt-5 flex gap-2.5 sm:gap-3" aria-label={c ? `${c.days} days ${c.hours} hours ${c.minutes} minutes to go` : "Counting down"}>
          <Digit value={c?.days ?? 0} label="days" />
          <Digit value={c?.hours ?? 0} label="hours" />
          <Digit value={c?.minutes ?? 0} label="mins" />
          <Digit value={c?.seconds ?? 0} label="secs" />
        </div>
        <div className="mt-6">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Stage {stage.index + 1} of {STAGES.length}: {stage.name}</span>
            <span className="text-white/60">Next: {STAGES[stage.index + 1] ?? "Doors open"}</span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {STAGES.map((s, i) => (
              <motion.div key={s} className={cn("h-1.5 rounded-full", i <= stage.index ? "bg-[var(--lime)]" : "bg-white/15")} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ originX: 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.4 }} />
            ))}
          </div>
        </div>
      </div>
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
      <form onSubmit={submit} className="flex items-center gap-2 rounded-2xl border bg-background p-1.5 pl-4 shadow-[var(--shadow-card)] focus-within:ring-2 focus-within:ring-primary/25">
        <MessageSquareText className="size-4 shrink-0 text-muted-foreground" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell your event what you need" aria-label="Tell your event what you need" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-muted-foreground" />
        <button type="submit" disabled={!text.trim()} aria-label="Send" className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-30"><ArrowUp className="size-4" /></button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {TALK_SUGGESTIONS.map((s) => (
          <button key={s} onClick={() => ask(s)} className="rounded-full border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground">{s}</button>
        ))}
      </div>
      <div className="mt-3 space-y-3">
        <AnimatePresence initial={false}>
          {replies.map((r) => (
            <motion.div key={r.id} layout initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, height: 0 }} className="rounded-2xl border bg-background p-4 shadow-[var(--shadow-card)]">
              {r.state === "open" ? (
                <>
                  <p className="font-medium">{r.title}</p>
                  <p className="mt-1.5 rounded-xl bg-muted px-3 py-2.5 text-sm leading-relaxed text-foreground/80">{r.body}</p>
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => { settle(r.id, "done"); onDone(r.done, () => settle(r.id, "open")); }} className="rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">{r.action}</button>
                    <button onClick={() => setReplies((x) => x.filter((y) => y.id !== r.id))} className="rounded-xl px-3.5 py-2 text-sm font-medium text-muted-foreground hover:bg-muted">Not now</button>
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

const KIND_ICON = { approve: Mail, choose: MapPin, crew: Users, task: CheckCircle2 } as const;

function UpNextList({ event, onDone }: { event: Event; onDone: (t: string, undo?: () => void) => void }) {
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
        <h2 className="text-lg font-semibold tracking-tight">Up next</h2>
        <span className="text-sm text-muted-foreground">{left === 0 ? "All clear" : `${left} waiting on you`}</span>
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
                    <p className="rounded-xl bg-muted px-3 py-2.5 text-sm leading-relaxed text-foreground/80">{action.body}</p>
                    <Actions primary="Approve and send" onPrimary={() => finish(item, `${action.title} approved`)} onLater={() => finish(item, "Moved to later")} />
                  </>
                )}
                {item.kind === "choose" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {event.venue.shortlist.slice(0, 2).map((v) => (
                      <button key={v.name} onClick={() => finish(item, `${v.name} picked`)} className="rounded-xl border p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/40">
                        <span className="block font-medium">{v.name}</span>
                        <span className="block text-sm text-muted-foreground">{v.area}, fits {v.capacity}, £{v.price.toLocaleString("en-GB")}</span>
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
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center rounded-2xl border border-dashed bg-background py-8 text-center">
            <PartyPopper className="size-6 text-muted-foreground" />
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
      <button onClick={onPrimary} className="rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">{primary}</button>
      <button onClick={onLater} className="rounded-xl px-3.5 py-2 text-sm font-medium text-muted-foreground hover:bg-muted">Later</button>
    </div>
  );
}

function GuestPulse() {
  const going = pulseShare(PULSE.going, PULSE.capacity);
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Guests</h2>
        <span className="text-sm text-muted-foreground">+{PULSE.newThisWeek} this week</span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Tile label="Going" sub={`of ${PULSE.capacity} spots`}><AnimatedNumber value={PULSE.going} /><Bar value={going} className="mt-3" /></Tile>
        <Tile label="Replied" sub={`${PULSE.replied} of ${PULSE.invited} invited`}><AnimatedNumber value={pulseShare(PULSE.replied, PULSE.invited)} />%</Tile>
        <Tile label="Profiles filled" sub="ready to meet people"><AnimatedNumber value={PULSE.profiles} /></Tile>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl border bg-background px-4 py-3">
        <AvatarGroup names={RECENT} extra={PULSE.newThisWeek - RECENT.length} />
        <span className="text-sm text-muted-foreground">joined since Monday</span>
      </div>
    </section>
  );
}

function Tile({ label, sub, children }: { label: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-background p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{children}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function InHand() {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold tracking-tight">In hand</h2>
      <ul className="divide-y rounded-2xl border bg-background">
        {IN_HAND.map(({ icon: Icon, text }, i) => (
          <motion.li key={text} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.06 }} className="flex items-center gap-3 px-4 py-3 text-sm">
            <Icon className="size-4 text-[var(--success)]" />{text}
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

function Before({ event, now, day, onDone }: { event: Event; now: Date | null; day: string; onDone: (t: string, undo?: () => void) => void }) {
  return (
    <>
      <Hero event={event} now={now} day={day} />
      <TalkBar event={event} onDone={onDone} />
      <UpNextList event={event} onDone={onDone} />
      <GuestPulse />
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
      <section className="rounded-3xl bg-[oklch(0.2_0.04_275)] p-6 text-white">
        <p className="text-sm text-white/60">Checked in</p>
        <p className="mt-1 text-6xl font-semibold tracking-tight"><AnimatedNumber value={inside} /><span className="text-2xl text-white/50"> / {PULSE.going}</span></p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15"><motion.div className="h-full rounded-full bg-[var(--lime)]" initial={{ width: 0 }} animate={{ width: `${pulseShare(inside, PULSE.going)}%` }} transition={{ duration: 1 }} /></div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => onDone("Door scanner opens here once the event is live")} className="flex items-center justify-center gap-2 rounded-2xl bg-white py-3 font-medium text-[oklch(0.2_0.04_275)]"><ScanLine className="size-4" />Open door scanner</button>
          <button onClick={() => onDone("Message to everyone inside queued")} className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 py-3 font-medium ring-1 ring-white/15"><MessageSquareText className="size-4" />Message the room</button>
        </div>
      </section>
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Tonight</h2>
          <span className="text-sm tabular-nums text-muted-foreground">{clock}</span>
        </div>
        <ol className="relative space-y-1 rounded-2xl border bg-background p-4">
          {event.programme.map((b, i) => (
            <li key={b.time} className="flex items-center gap-3 py-1.5">
              <span className={cn("size-2.5 shrink-0 rounded-full", i < nowIndex ? "bg-muted-foreground/30" : i === nowIndex ? "bg-primary ring-4 ring-primary/20" : "bg-border")} />
              <span className="w-12 text-sm tabular-nums text-muted-foreground">{b.time}</span>
              <span className={cn("text-sm", i === nowIndex ? "font-semibold" : i < nowIndex ? "text-muted-foreground line-through" : "")}>{b.title}</span>
              {i === nowIndex && <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">Now</span>}
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-tight">Crew on shift</h2>
        <ul className="divide-y rounded-2xl border bg-background">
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
      <section className="rounded-3xl bg-[oklch(0.2_0.04_275)] p-6 text-white">
        <p className="text-sm text-white/60">How {event.name} went</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[{ v: 74, s: "%", l: "turned up" }, { v: 46, s: "", l: "people met" }, { v: 31, s: "", l: "new contacts" }].map((m) => (
            <div key={m.l}><p className="text-4xl font-semibold tracking-tight"><AnimatedNumber value={m.v} />{m.s}</p><p className="mt-1 text-sm text-white/60">{m.l}</p></div>
          ))}
        </div>
      </section>
      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold tracking-tight">Wrap up</h2>
        {[{ t: "Thank you note to 135 guests", d: "With photos and next date", a: "Send thank you" }, { t: "Pay your 6 crew", d: "Hours logged on the night", a: "Review hours" }, { t: "Report for Northwind Bank", d: "Turnout and who they met", a: "Open report" }].map((w) => (
          <div key={w.t} className="flex items-center gap-3 rounded-2xl border bg-background px-4 py-3.5">
            <span className="min-w-0 flex-1"><span className="block font-medium">{w.t}</span><span className="block text-sm text-muted-foreground">{w.d}</span></span>
            <button onClick={() => onDone(`${w.a}: sample only`)} className="rounded-xl bg-muted px-3 py-2 text-sm font-medium hover:bg-accent">{w.a}</button>
          </div>
        ))}
      </section>
      <button onClick={() => onDone("New event started from this one")} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 font-medium text-primary-foreground hover:bg-primary/90"><Repeat className="size-4" />Run it again</button>
    </>
  );
}
