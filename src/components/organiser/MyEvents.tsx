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
    return <main className="quiet flex min-h-dvh items-center justify-center bg-card text-muted-foreground"><Loader2 className="size-5 animate-spin" aria-label="Loading your events" /></main>;
  }

  const now = new Date();
  const { upcoming, past } = splitEvents(events ?? [], now);

  return (
    <main className="quiet min-h-dvh bg-card text-foreground">
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:pt-10">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-muted-foreground">Ripple</p>
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em]">Your events</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Link to="/onboarding" className="rim flex h-9 items-center gap-1.5 px-3.5 text-sm"><CalendarPlus className="size-4" />New event</Link>
            <button type="button" onClick={() => void who.signOut()} aria-label="Sign out" title={`Signed in as ${who.email}. Sign out`} className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><LogOut className="size-4" /></button>
          </div>
        </header>
        <p className="mt-1 truncate text-[13px] text-muted-foreground">Signed in as {who.email}</p>

        {error && <p role="alert" className="mt-6 rounded-lg bg-background p-4 text-sm surface">{error}</p>}

        {events && events.length === 0 && (
          <section className="mt-8 rounded-xl bg-background p-8 text-center surface">
            <span className="mx-auto flex size-10 items-center justify-center rounded-lg bg-muted"><CalendarPlus className="size-5" /></span>
            <h2 className="mt-3 text-[17px] font-semibold tracking-[-0.01em]">No events yet</h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">Paste your Luma or Eventbrite link, or start from scratch. It takes a couple of minutes.</p>
            <Link to="/onboarding" className="rim mt-5 inline-flex h-10 items-center px-4 text-sm">Set up your first event</Link>
          </section>
        )}

        {upcoming.length > 0 && (
          <section className="mt-6 space-y-3" aria-label="Upcoming">
            {upcoming.map((e) => <EventCard key={e.id} e={e} now={now} fresh={fresh === e.id} />)}
          </section>
        )}

        {past.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-[13px] font-medium text-muted-foreground">Past</h2>
            <div className="space-y-3">{past.map((e) => <EventCard key={e.id} e={e} now={now} fresh={false} faded />)}</div>
          </section>
        )}
      </div>
      {toast.node}
    </main>
  );
}

function EventCard({ e, now, fresh, faded }: { e: MyEvent; now: Date; fresh: boolean; faded?: boolean }) {
  const links = eventLinks(e);
  const [dd, mon] = e.date ? new Date(`${e.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).split(" ") : ["?", ""];
  const place = [e.venue, e.city].filter(Boolean).join(", ");
  return (
    <motion.article layout initial={fresh ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} className={cn("overflow-hidden rounded-xl bg-background surface", fresh && "shadow-[0_0_0_1.5px_var(--foreground)]", faded && "opacity-70")}>
      <div className="flex gap-4 p-4">
        <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-muted py-2">
          <span className="text-[22px] font-semibold leading-none tabular-nums">{dd}</span>
          <span className="mt-1 text-[11px] text-muted-foreground">{mon}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-muted-foreground">{fresh ? "Just saved" : whenLabel(e.date, now)}</p>
          <h3 className="truncate text-[17px] font-semibold tracking-[-0.01em]">{e.name}</h3>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{place || "Venue to pick"}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{e.guests} {e.guests === 1 ? "guest" : "guests"}{e.capacity ? ` of ${e.capacity}` : ""}</span>
          </div>
        </div>
      </div>
      <div className={cn("grid border-t text-sm", links.door ? "grid-cols-4" : "grid-cols-3")}>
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
    <a href={href} className="flex flex-col items-center gap-1 py-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
      {icon}{label}
    </a>
  );
}
