import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus, Loader2, LogOut, Mail, MapPin, ScanLine, Users, UsersRound } from "lucide-react";
import { useOrganiser } from "@/hooks/use-organiser";
import { clearPendingSave, loadPendingSave } from "@/lib/event-store";
import { getMyEvents, saveOnboardingEvent } from "@/lib/organiser.functions";
import { eventLinks, splitEvents, whenLabel, type MyEvent } from "@/lib/organiser";
import { useToast } from "@/components/home/parts";
import { cn } from "@/lib/utils";

const HUES = [275, 300, 190, 55];

/** Every event the organiser owns, in one place. Saves a waiting onboarding event first. */
export function MyEvents() {
  const who = useOrganiser();
  const navigate = useNavigate();
  const list = useServerFn(getMyEvents);
  const save = useServerFn(saveOnboardingEvent);
  const toast = useToast();
  const [events, setEvents] = useState<MyEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const started = useRef(false);

  const load = useCallback(async () => {
    try {
      setEvents(await list());
      setError(null);
    } catch {
      setError("Could not load your events. Refresh to try again.");
    }
  }, [list]);

  useEffect(() => {
    if (who.status === "signed-out") void navigate({ to: "/signin", replace: true });
    if (who.status !== "signed-in" || started.current) return;
    started.current = true;
    const pending = loadPendingSave();
    (async () => {
      if (pending) {
        try {
          const r = await save({ data: { facts: pending.facts, importedEventId: pending.importedEventId, sessionId: pending.sessionId } });
          clearPendingSave();
          setFresh(r.id);
          toast.show("Your event is saved");
        } catch {
          toast.show("Couldn't save your event. Try again from onboarding.");
        }
      }
      await load();
    })();
  }, [who.status, navigate, save, load, toast]);

  if (who.status !== "signed-in" || (!events && !error)) {
    return <main className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground"><Loader2 className="size-5 animate-spin" /></main>;
  }

  const now = new Date();
  const { upcoming, past } = splitEvents(events ?? [], now);

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:pt-10">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">Ripple</p>
            <h1 className="text-2xl font-semibold tracking-tight">Your events</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Link to="/onboarding" className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"><CalendarPlus className="size-4" />New event</Link>
            <button onClick={() => void who.signOut()} aria-label="Sign out" title={`Signed in as ${who.email}. Sign out`} className="flex size-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"><LogOut className="size-4" /></button>
          </div>
        </header>
        <p className="mt-1 truncate text-sm text-muted-foreground">Signed in as {who.email}</p>

        {error && <p role="alert" className="mt-6 rounded-2xl bg-[var(--warning-soft)] p-4 text-sm text-[var(--warning)]">{error}</p>}

        {events && events.length === 0 && (
          <section className="mt-8 rounded-3xl border border-dashed p-8 text-center">
            <CalendarPlus className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">No events yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">Paste your Luma or Eventbrite link, or start from scratch. It takes a couple of minutes.</p>
            <Link to="/onboarding" className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">Set up your first event</Link>
          </section>
        )}

        {upcoming.length > 0 && (
          <section className="mt-6 space-y-3">
            {upcoming.map((e, i) => <EventCard key={e.id} e={e} i={i} now={now} fresh={fresh === e.id} />)}
          </section>
        )}

        {past.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-[0.12em] text-muted-foreground">Past</h2>
            <div className="space-y-3">{past.map((e, i) => <EventCard key={e.id} e={e} i={upcoming.length + i} now={now} fresh={false} quiet />)}</div>
          </section>
        )}
      </div>
      {toast.node}
    </main>
  );
}

function EventCard({ e, i, now, fresh, quiet }: { e: MyEvent; i: number; now: Date; fresh: boolean; quiet?: boolean }) {
  const h = HUES[i % HUES.length] ?? 275;
  const links = eventLinks(e);
  const [dd, mon] = e.date ? new Date(`${e.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).split(" ") : ["?", ""];
  const place = [e.venue, e.city].filter(Boolean).join(", ");
  return (
    <motion.article layout initial={fresh ? { opacity: 0, y: 12 } : false} animate={{ opacity: 1, y: 0 }} className={cn("overflow-hidden rounded-3xl border bg-card shadow-[var(--shadow-card)]", fresh && "ring-2 ring-[var(--lime)]", quiet && "opacity-80")}>
      <div className="flex gap-4 p-4">
        <div className="relative flex w-16 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl py-2 text-white" style={{ background: `linear-gradient(160deg, oklch(0.62 0.17 ${h - 10}), oklch(0.36 0.18 ${h + 25}))` }}>
          <span className="text-2xl font-semibold leading-none">{dd}</span>
          <span className="text-[11px] uppercase tracking-[0.14em] text-white/80">{mon}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-primary">{fresh ? "Just saved" : whenLabel(e.date, now)}</p>
          <h3 className="truncate text-lg font-semibold tracking-tight">{e.name}</h3>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{place || "Venue to pick"}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{e.guests} {e.guests === 1 ? "guest" : "guests"}{e.capacity ? ` of ${e.capacity}` : ""}</span>
          </div>
        </div>
      </div>
      <div className={cn("grid gap-px border-t bg-border text-sm", links.door ? "grid-cols-4" : "grid-cols-3")}>
        <Tool href={links.emails} icon={<Mail className="size-4" />} label="Emails" />
        <Tool href={links.crew} icon={<UsersRound className="size-4" />} label="Crew" />
        <Tool href={links.venues} icon={<MapPin className="size-4" />} label="Venues" />
        {links.door && <Tool href={links.door} icon={<ScanLine className="size-4" />} label="Door" />}
      </div>
    </motion.article>
  );
}

function Tool({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <a href={href} className="flex flex-col items-center gap-1 bg-card py-2.5 text-xs font-medium text-primary transition-colors hover:bg-accent/50">
      {icon}{label}
    </a>
  );
}
