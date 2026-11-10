import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { OPEN, eventName, pillValue, type Facts } from "@/lib/onboarding.logic";

const real = (v?: string | null) => (v && v !== OPEN ? v : null);

export function SummaryCard({ facts, onModify }: { facts: Facts; onModify: () => void }) {
  const people = real(pillValue("people", facts));
  const bits = [real(facts.kind)?.toLowerCase(), people && `${people} people`, real(facts.pricing)?.toLowerCase()].filter(Boolean);
  const where = [real(pillValue("when", facts)), real(facts.venue) ?? real(facts.address)].filter(Boolean);
  return (
    <div className="animate-rise rounded-xl border border-muted-foreground/25 bg-primary-foreground/5 p-5">
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Here's your event</p>
      <p className="mt-2 text-xl leading-snug">
        <em className="font-medium">{eventName(facts) ?? "Your event"}</em>
        {bits.length > 0 && <span className="text-muted-foreground"> · {bits.join(" · ")}</span>}
      </p>
      {where.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{where.join(" · ")}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 rounded-lg bg-accent-glow px-4 py-2 text-sm font-medium text-primary">
          Open your dashboard <ArrowRight className="h-4 w-4" />
        </Link>
        <button type="button" onClick={onModify} className="rounded-lg border border-muted-foreground/40 px-4 py-2 text-sm">
          Modify something
        </button>
      </div>
    </div>
  );
}
