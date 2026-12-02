import type { ReactNode } from "react";
import { type Event } from "@/lib/event";
import {
  countdown, fileAsked, crewSummary, dueLabel, eventStart, gbp, moneySummary, programmeLine, programmeSummary, pulseShare, slotNeedsSpeaker, sponsorSummary, stageFor, upNext, upcomingMilestones, venuesFor,
  type EventFile, type Guest, type Listing, type Milestone, type Owed, type PeopleLayout, type PeopleView, type ProgrammeSlot, type Pulse, type TalkShow,
} from "@/lib/event-home";
import { Bar } from "./parts";
import { Initials } from "./GuestSheet";
import { cn } from "@/lib/utils";

/** Everything a card answer can read, and the two ways it can take the organiser somewhere. */
export type TalkCtx = {
  event: Event;
  now: Date | null;
  pulse: Pulse;
  listings: Listing[];
  owed: Owed[];
  people: Guest[];
  picked: string | null;
  milestones: Milestone[];
  files: EventFile[];
  openFile: (f: EventFile) => void;
  openSponsors: () => void;
  openCrew: () => void;
  programme: ProgrammeSlot[];
  openProgramme: () => void;
  jump: (heading: string | null) => void;
  openPeople: (v: PeopleView, id?: string | null, l?: PeopleLayout) => void;
};

type Go = { label: string; run: () => void };
export type CardAnswer = { title: string; body: ReactNode; open?: Go; second?: Go };

function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[26px] font-medium leading-none tabular-nums tracking-[-0.03em]">{value}</p>
      <p className="mt-1 text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Row({ lead, title, meta }: { lead?: ReactNode; title: string; meta?: string | undefined }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      {lead}
      <span className="min-w-0 flex-1 truncate text-[14px]">{title}</span>
      {meta && <span className="shrink-0 text-[12px] text-muted-foreground">{meta}</span>}
    </li>
  );
}

function Tile({ value, label, onClick }: { value: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-w-0 rounded-md border bg-card p-3 text-left hover:border-foreground/20">
      <p className="truncate text-[15px] font-semibold">{value}</p>
      <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{label}</p>
    </button>
  );
}

const dot = (tone: "good" | "warn" | "empty") => (
  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", tone === "good" && "bg-emerald-500", tone === "warn" && "bg-amber-500", tone === "empty" && "border border-dashed border-muted-foreground")} />
);

/** Builds the card for one kind of question. Sample numbers stand in until the event's own data is wired in. */
export function cardFor(show: TalkShow, c: TalkCtx, asked = ""): CardAnswer {
  const { event, now, pulse } = c;
  const left = Math.max(0, pulse.capacity - pulse.going);
  const time = now ? countdown(eventStart(event), now) : null;
  const day = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const doors = event.programme[0]?.time ?? "18:00";
  const next = upNext(event, [], 3);
  const venue = venuesFor(event).find((v) => v.name === c.picked);

  switch (show) {
    case "overview":
      return {
        title: "Here's where things stand",
        body: (
          <div className="grid grid-cols-2 gap-2">
            <Tile value={time ? (time.past ? "Doors open" : `${time.days} days`) : "Counting"} label={`Until doors, ${day}`} onClick={() => c.jump(null)} />
            <Tile value={`${pulse.going} going`} label={`${left} spots left`} onClick={() => c.openPeople("guests")} />
            <Tile value={next[0]?.title ?? "Nothing waiting"} label="Your next step" onClick={() => c.jump("Up next")} />
            <Tile value={venue ? venue.name : "Not picked yet"} label="Venue" onClick={() => c.jump("Venue")} />
          </div>
        ),
      };
    case "files": {
      const group = fileAsked(asked);
      const match = group ? c.files.filter((f) => f.group === group) : [];
      const list = match.length ? match : c.files.slice(0, 4);
      const one = match.length === 1 ? match[0] : undefined;
      return {
        title: one ? one.name : group && !match.length ? `No ${group.toLowerCase()} added yet` : "Your files",
        body: (
          <ul>
            {list.map((f) => (
              <Row key={f.id} lead={<span className="w-9 shrink-0 rounded border px-1 text-center text-[10px] font-medium uppercase text-muted-foreground">{f.name.split(".").pop()?.slice(0, 4)}</span>} title={one ? f.where : f.name} meta={one ? f.size : f.group} />
            ))}
          </ul>
        ),
        ...(one ? { open: { label: "Open file", run: () => c.openFile(one) } } : {}),
        second: { label: "All files", run: () => c.jump("Files") },
      };
    }
    case "countdown":
      return {
        title: time?.past ? "Your event has started" : "Time until doors",
        body: (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Stat value={time?.days ?? 0} label="days" />
              <Stat value={time?.hours ?? 0} label="hours" />
              <Stat value={time?.minutes ?? 0} label="mins" />
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground">{day}, doors {doors}. Stage: {stageFor(time?.days ?? 0).name}.</p>
          </>
        ),
        open: { label: "See countdown", run: () => c.jump(null) },
      };
    case "listings":
      return {
        title: "Where your event is listed",
        body: (
          <ul>
            {c.listings.map((l) => (
              <Row key={l.platform} lead={dot(l.status === "live" ? "good" : l.status === "draft" ? "warn" : "empty")} title={l.platform} meta={l.detail} />
            ))}
          </ul>
        ),
        open: { label: "Open listings", run: () => c.jump("Where it's listed") },
      };
    case "next":
      return {
        title: next.length ? "What to do next" : "Nothing waiting on you",
        body: next.length ? (
          <ol>
            {next.map((n, i) => (
              <Row key={n.id} lead={<span className="w-4 shrink-0 text-[12px] tabular-nums text-muted-foreground">{i + 1}</span>} title={n.title} meta={n.detail} />
            ))}
          </ol>
        ) : (
          <p className="text-[13px] text-muted-foreground">You're up to date. New steps show here as they come up.</p>
        ),
        open: { label: "Open up next", run: () => c.jump("Up next") },
      };
    case "venue": {
      const list = venue ? [venue] : venuesFor(event).slice(0, 2);
      return {
        title: venue ? `${venue.name} is your venue` : "Two venues to pick from",
        body: (
          <ul>
            {list.map((v) => (
              <Row key={v.name} lead={dot(venue ? "good" : "warn")} title={`${v.name}, ${v.area}`} meta={`${v.capacity} people, ${gbp(v.price)}`} />
            ))}
          </ul>
        ),
        open: { label: "Go to venues", run: () => c.jump("Venue") },
      };
    }
    case "people": {
      const guests = c.people.filter((p) => p.status !== "contact");
      return {
        title: "Your people",
        body: (
          <>
            <div className="flex items-center">
              {guests.slice(0, 7).map((p) => (
                <span key={p.id} className="-ml-1.5 rounded-full ring-2 ring-background first:ml-0"><Initials name={p.name} person={p} size="md" /></span>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground">{pulse.going} going, {pulse.profiles} with profiles filled in, {c.people.filter((p) => p.sponsor).length} sponsors in the same list.</p>
          </>
        ),
        open: { label: "Open your people", run: () => c.openPeople("everyone", null, "table") },
        second: { label: "See faces", run: () => c.openPeople("everyone", null, "faces") },
      };
    }
    case "tickets":
      return {
        title: `${pulse.going} going, ${left} spots left`,
        body: (
          <>
            <Bar value={pulseShare(pulse.going, pulse.capacity)} />
            <p className="mt-3 text-[13px] text-muted-foreground">{pulse.newThisWeek} new this week. {pulse.replied} of {pulse.invited} invited have replied.</p>
          </>
        ),
        open: { label: "See guests", run: () => c.openPeople("guests") },
      };
    case "sponsors": {
      const s = sponsorSummary(c.people);
      return {
        title: s.confirmed ? `${gbp(s.confirmedAmount)} confirmed from sponsors` : "No sponsors confirmed yet",
        body: (
          <div className="grid grid-cols-3 gap-2">
            <Stat value={s.confirmed} label="confirmed" />
            <Stat value={s.talking} label={`in talks, ${gbp(s.possibleAmount)}`} />
            <Stat value={s.notContacted} label="not contacted" />
          </div>
        ),
        open: { label: "Open sponsors", run: c.openSponsors },
      };
    }
    case "money": {
      const m = moneySummary(event, pulse.going, c.owed);
      return {
        title: m.profit >= 0 ? `On track for ${gbp(m.profit)} profit` : `${gbp(-m.profit)} short right now`,
        body: (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Stat value={gbp(m.tickets)} label="tickets" />
              <Stat value={gbp(m.costs)} label="costs" />
              <Stat value={gbp(m.owedTotal)} label="owed to you" />
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground">If everyone who owes you pays, you end on {gbp(m.ifPaid)}.</p>
          </>
        ),
        open: { label: "Open money", run: () => c.jump("Money") },
      };
    }
    case "timeline": {
      const soon = upcomingMilestones(c.milestones, 3);
      return {
        title: soon.length ? "Coming up" : "Everything on the timeline is done",
        body: (
          <ul>
            {soon.map((m) => (
              <Row key={m.id} lead={dot(m.status === "late" ? "warn" : "empty")} title={m.label} meta={now ? dueLabel(m.date, now) : undefined} />
            ))}
          </ul>
        ),
        open: { label: "Open timeline", run: () => c.jump("Timeline") },
      };
    }
    case "crew": {
      const cs = crewSummary(event);
      return {
        title: cs.full ? "Your crew is full" : `${cs.open} crew spots still open`,
        body: (
          <>
            <Bar value={pulseShare(cs.filled, cs.needed)} />
            <ul className="mt-2">
              {event.volunteers.roles.map((r) => (
                <Row key={r.role} lead={dot(r.filled >= r.needed ? "good" : "warn")} title={r.role} meta={`${r.filled} of ${r.needed}`} />
              ))}
            </ul>
          </>
        ),
        open: { label: "Open crew", run: c.openCrew },
      };
    }
    case "programme": {
      const ps = programmeSummary(c.programme);
      return {
        title: `${ps.start} to ${ps.end}, ${ps.slots} slots`,
        body: (
          <>
            <ul>
              {c.programme.map((x) => (
                <Row key={x.id} lead={dot(slotNeedsSpeaker(x) ? "warn" : "good")} title={`${x.time}  ${x.title}`} meta={slotNeedsSpeaker(x) ? "No speaker yet" : x.who.join(" and ") || undefined} />
              ))}
            </ul>
            <p className="mt-2 text-[12px] text-muted-foreground">{programmeLine(c.programme)}.</p>
          </>
        ),
        open: { label: "Open programme", run: c.openProgramme },
      };
    }
  }
}
