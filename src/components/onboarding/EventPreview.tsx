import { Calendar, MapPin, Users, Ticket, Sparkles, User, Globe, Target, FileSpreadsheet, HandHelping } from "lucide-react";
import { OPEN, type Facts } from "@/lib/onboarding.logic";
import { cn } from "@/lib/utils";

function Row({ icon: Icon, label, value, k }: { icon: any; label: string; value?: string | undefined; k: string }) {
  const open = value === OPEN;
  return (
    <div className="flex items-start gap-3 border-t border-border py-3.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        {value ? (
          <div key={k + value} className={cn("animate-rise text-foreground", open && "italic text-muted-foreground")}>{value}</div>
        ) : (
          <div className="mt-1.5 h-3 w-28 rounded bg-muted" />
        )}
      </div>
    </div>
  );
}

const fmtDate = (d?: string) => {
  if (!d || d === OPEN) return d;
  const t = new Date(d + "T12:00:00");
  return isNaN(+t) ? d : t.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
};

export function EventPreview({ facts, heard }: { facts: Facts; heard?: string | null }) {
  const when = facts.date
    ? [fmtDate(facts.date), facts.start && facts.start !== OPEN ? `${facts.start}${facts.end && facts.end !== OPEN ? `–${facts.end}` : ""}` : null, facts.timezone && facts.timezone !== "Europe/London" ? facts.timezone : null]
        .filter(Boolean)
        .join(" · ")
    : undefined;
  const where = [facts.format, facts.venue, facts.address, facts.link].filter(Boolean).join(", ") || undefined;
  const money = [facts.pricing, facts.ticket_price && `tickets ${facts.ticket_price}`, facts.budget && `budget ${facts.budget}`]
    .filter(Boolean)
    .join(" · ") || undefined;
  const title = facts.name && facts.name !== OPEN ? facts.name : null;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="bg-primary px-7 pb-8 pt-6 text-primary-foreground">
        <div className="text-xs uppercase tracking-[0.2em] opacity-60">
          {facts.stage === "Running" ? "Live event" : "Event page · draft"}
        </div>
        <h1 key={title ?? "x"} className="mt-6 text-3xl font-semibold leading-tight tracking-tight">
          {title ?? (facts.kind && facts.kind !== OPEN ? `Your ${facts.kind.toLowerCase()}` : <span className="opacity-40">Your event</span>)}
        </h1>
        {facts.kind && facts.kind !== OPEN && title && <div className="mt-2 opacity-70">{facts.kind}</div>}
      </div>
      <div className="px-7 pb-4 pt-1">
        <Row k="kind" icon={Sparkles} label="Kind" value={facts.kind} />
        {facts.goals && <Row k="goals" icon={Target} label="People will" value={facts.goals} />}
        <Row k="when" icon={Calendar} label="When" value={when} />
        <Row k="where" icon={MapPin} label="Where" value={where} />
        <Row k="people" icon={Users} label="People" value={facts.people && facts.people !== OPEN ? `About ${facts.people}` : facts.people} />
        <Row k="money" icon={Ticket} label="Tickets and budget" value={money} />
        {facts.guests && <Row k="guests" icon={FileSpreadsheet} label="Guest list" value={facts.guests} />}
        {facts.help && <Row k="help" icon={HandHelping} label="Help with" value={facts.help} />}
        {facts.organiser && <Row k="org" icon={User} label="Organiser" value={facts.organiser} />}
        {facts.website && <Row k="web" icon={Globe} label="Website" value={facts.website} />}
        {heard && (
          <div className="mt-2 animate-rise rounded-lg border border-dashed border-border px-4 py-3 text-sm text-foreground">
            <span className="text-muted-foreground">Heard: </span>“{heard}”
          </div>
        )}
      </div>
    </div>
  );
}
