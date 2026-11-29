import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Globe, Mail, MapPin, Navigation, Users } from "lucide-react";
import { type VenueDetail, gbp } from "@/lib/event-home";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

/** Venue screen, location first: a map with pins beside a place card in the style of a maps listing. */
export function VenueCard({ venues, picked, onPick, onDone }: { venues: VenueDetail[]; picked: string | null; onPick: (name: string | null) => void; onDone: Notify }) {
  const [active, setActive] = useState(picked ?? venues[0]?.name ?? "");
  const v = venues.find((x) => x.name === active) ?? venues[0];
  if (!v) return null;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Venue</h2>
        <span className="text-sm text-muted-foreground">{picked ? `Picked: ${picked}` : `${venues.length} on your shortlist`}</span>
      </div>

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {venues.map((x) => (
          <button key={x.name} onClick={() => setActive(x.name)} className={cn("shrink-0 rounded-2xl border px-3.5 py-2 text-left transition-colors", x.name === v.name ? "border-primary/40 bg-accent/50" : "bg-background hover:border-primary/25")}>
            <span className="flex items-center gap-1 text-sm font-medium"><MapPin className="size-3.5 text-primary" />{x.area}</span>
            <span className="block text-xs text-muted-foreground">{x.name}{picked === x.name ? ", picked" : ""}</span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl border bg-background shadow-[var(--shadow-card)] sm:grid sm:grid-cols-[1.05fr_1fr]">
        <SampleMap venues={venues} active={v.name} picked={picked} onSelect={setActive} />
        <AnimatePresence mode="wait">
          <motion.div key={v.name} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.2 }} className="min-w-0 p-4">
            <div className="-mx-4 -mt-4 mb-3 flex snap-x gap-1.5 overflow-x-auto px-4 pt-4">
              {v.photos.map((p) => (
                <div key={p.label} className="relative h-24 w-32 shrink-0 snap-start overflow-hidden rounded-xl" style={{ background: `linear-gradient(135deg, oklch(0.78 0.09 ${p.hue}), oklch(0.45 0.12 ${p.hue + 30}))` }}>
                  <div aria-hidden className="absolute -right-4 -top-4 size-16 rounded-full bg-white/25 blur-xl" />
                  <span className="absolute bottom-1.5 left-2 rounded-md bg-black/35 px-1.5 py-0.5 text-[11px] font-medium text-white">{p.label}</span>
                </div>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-sm font-medium text-primary"><MapPin className="size-4" />{v.area}</p>
            <h3 className="mt-0.5 text-lg font-semibold tracking-tight">{v.name}</h3>
            <p className="text-sm text-muted-foreground">{v.address}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <Fact icon={<Users className="size-3.5" />} label="Fits" value={String(v.capacity)} />
              <Fact icon={<span className="text-xs font-semibold">£</span>} label="Hire" value={gbp(v.price)} />
              <Fact icon={<Clock className="size-3.5" />} label="Hours" value={v.hours.replace("Open till ", "Till ")} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-1.5">
              <Small icon={<Navigation className="size-4" />} label="Directions" onClick={() => onDone("Directions open in Google Maps once venue search is connected")} />
              <Small icon={<Globe className="size-4" />} label="Website" onClick={() => onDone("The venue's site opens here once venue search is connected")} />
              <Small icon={<Mail className="size-4" />} label="Enquire" onClick={() => onDone(`Enquiry to ${v.name} drafted for you to check`)} />
            </div>
            <button
              onClick={() => {
                const before = picked;
                const next = picked === v.name ? null : v.name;
                onPick(next);
                onDone(next ? `${v.name} picked as your venue` : "Venue unpicked", () => onPick(before));
              }}
              className={cn("mt-2.5 w-full rounded-xl py-2.5 text-sm font-medium transition-colors", picked === v.name ? "bg-muted text-foreground hover:bg-accent" : "bg-primary text-primary-foreground hover:bg-primary/90")}
            >
              {picked === v.name ? "Picked, tap to undo" : "Pick this venue"}
            </button>
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Sample map and photos. Real ones come from Google once venue search is set up.</p>
    </section>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted px-2.5 py-2">
      <span className="flex items-center gap-1 text-xs text-muted-foreground">{icon}{label}</span>
      <span className="block truncate font-medium">{value}</span>
    </div>
  );
}

function Small({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-medium text-primary transition-colors hover:bg-accent/50">
      {icon}{label}
    </button>
  );
}

/** A drawn map of the area so the preview needs no map service. Pins sit at each venue. */
function SampleMap({ venues, active, picked, onSelect }: { venues: VenueDetail[]; active: string; picked: string | null; onSelect: (n: string) => void }) {
  return (
    <div className="relative aspect-[4/3] min-h-56 overflow-hidden bg-[oklch(0.955_0.012_120)] sm:aspect-auto">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <rect x="8" y="40" width="18" height="14" rx="2" fill="oklch(0.9 0.07 145)" />
        <rect x="62" y="64" width="22" height="12" rx="2" fill="oklch(0.9 0.07 145)" />
        <path d="M-5 62 C 20 52, 35 70, 55 60 S 85 50, 105 58" stroke="oklch(0.82 0.07 235)" strokeWidth="7" fill="none" />
        {[["0 22", "100 26"], ["0 85", "100 80"], ["30 0", "36 100"], ["64 0", "58 100"], ["0 45", "100 38"], ["85 0", "90 100"]].map(([a, b]) => (
          <path key={a} d={`M${a} L${b}`} stroke="white" strokeWidth="1.6" fill="none" />
        ))}
        {[["10 0", "18 100"], ["0 10", "100 14"], ["46 0", "50 100"], ["0 70", "100 72"]].map(([a, b]) => (
          <path key={a} d={`M${a} L${b}`} stroke="white" strokeWidth="0.7" fill="none" opacity="0.9" />
        ))}
      </svg>
      {venues.map((v) => {
        const on = v.name === active;
        return (
          <button key={v.name} onClick={() => onSelect(v.name)} aria-label={`${v.area}, ${v.name}`} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${v.x}%`, top: `${v.y}%` }}>
            {on && <motion.span layoutId="pin-label" className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-lg bg-foreground px-2 py-1 text-xs font-medium text-background shadow">{v.area}</motion.span>}
            <motion.span animate={{ scale: on ? 1.25 : 1 }} className="relative block">
              {on && <span className="absolute left-1/2 top-[70%] size-6 -translate-x-1/2 animate-ping rounded-full bg-primary/30" />}
              <MapPin className={cn("relative size-7 drop-shadow", on ? "fill-primary text-white" : picked === v.name ? "fill-[var(--success)] text-white" : "fill-foreground/70 text-white")} />
            </motion.span>
          </button>
        );
      })}
    </div>
  );
}
