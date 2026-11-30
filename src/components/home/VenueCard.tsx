import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE_OUT } from "@/components/home/parts";
import { Clock, Globe, Mail, MapPin, Navigation, Users } from "lucide-react";
import { type VenueDetail, gbp, mapboxToken } from "@/lib/event-home";
import { MapboxMap } from "./MapboxMap";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

/** The Mapbox public key from the app's settings. Without one, the drawn map shows instead. */
const MAPBOX_TOKEN = mapboxToken(import.meta.env["VITE_MAPBOX_TOKEN"] as string | undefined);

/** Venue screen, location first: a map with pins beside a place card in the style of a maps listing. */
export function VenueCard({ venues, picked, onPick, onDone, dark = false }: { venues: VenueDetail[]; picked: string | null; onPick: (name: string | null) => void; onDone: Notify; dark?: boolean }) {
  const [active, setActive] = useState(picked ?? venues[0]?.name ?? "");
  const [mapFailed, setMapFailed] = useState(false);
  const live = !!MAPBOX_TOKEN && !mapFailed;
  const v = venues.find((x) => x.name === active) ?? venues[0];
  if (!v) return null;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Venue</h2>
        <span className="text-[13px] text-muted-foreground">{picked ? `Picked: ${picked}` : `${venues.length} on your shortlist`}</span>
      </div>

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {venues.map((x) => (
          <button key={x.name} onClick={() => setActive(x.name)} className={cn("shrink-0 rounded-md border px-3 py-1.5 text-left transition-colors", x.name === v.name ? "border-foreground/25 bg-muted" : "bg-background hover:bg-muted/50")}>
            <span className="flex items-center gap-1 text-[13px] font-medium"><MapPin className="size-3 text-muted-foreground" />{x.area}</span>
            <span className="block text-xs text-muted-foreground">{x.name}{picked === x.name ? ", picked" : ""}</span>
          </button>
        ))}
      </div>

      <div className="surface overflow-hidden rounded-lg sm:grid sm:grid-cols-[1.05fr_1fr]">
        {live && MAPBOX_TOKEN
          ? <MapboxMap token={MAPBOX_TOKEN} venues={venues} active={v.name} picked={picked} dark={dark} onSelect={setActive} onFail={() => setMapFailed(true)} />
          : <SampleMap venues={venues} active={v.name} picked={picked} onSelect={setActive} />}
        <AnimatePresence mode="wait">
          <motion.div key={v.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15, ease: EASE_OUT }} className="min-w-0 p-4">
            <div className="-mx-4 -mt-4 mb-3 flex snap-x gap-1.5 overflow-x-auto px-4 pt-4">
              {v.photos.map((p) => (
                <div key={p.label} className="relative h-20 w-28 shrink-0 snap-start overflow-hidden rounded-md border bg-muted">
                  <span className="absolute bottom-1.5 left-2 text-[11px] text-muted-foreground">{p.label}</span>
                </div>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground"><MapPin className="size-3.5" />{v.area}</p>
            <h3 className="mt-0.5 text-sm font-semibold">{v.name}</h3>
            <p className="text-[13px] text-muted-foreground">{v.address}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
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
              className={cn("mt-2.5 h-8 w-full rounded-md text-[13px] font-medium transition-colors", picked === v.name ? "rim-pale" : "rim")}
            >
              {picked === v.name ? "Picked, tap to undo" : "Pick this venue"}
            </button>
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{live ? "Sample venues and photos on a live map." : "Sample map and photos. The live map turns on once a Mapbox key is added."}</p>
    </section>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md border px-2.5 py-1.5">
      <span className="flex items-center gap-1 text-xs text-muted-foreground">{icon}{label}</span>
      <span className="block truncate font-medium">{value}</span>
    </div>
  );
}

function Small({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 rounded-md border py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
      {icon}{label}
    </button>
  );
}

/** A drawn map of the area so the preview needs no map service. Pins sit at each venue. */
function SampleMap({ venues, active, picked, onSelect }: { venues: VenueDetail[]; active: string; picked: string | null; onSelect: (n: string) => void }) {
  return (
    <div className="relative aspect-[4/3] min-h-56 overflow-hidden bg-muted sm:aspect-auto">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <rect x="8" y="40" width="18" height="14" rx="2" style={{ fill: "var(--track)" }} />
        <rect x="62" y="64" width="22" height="12" rx="2" style={{ fill: "var(--track)" }} />
        <path d="M-5 62 C 20 52, 35 70, 55 60 S 85 50, 105 58" style={{ stroke: "var(--border)" }} strokeWidth="7" fill="none" />
        {[["0 22", "100 26"], ["0 85", "100 80"], ["30 0", "36 100"], ["64 0", "58 100"], ["0 45", "100 38"], ["85 0", "90 100"]].map(([a, b]) => (
          <path key={a} d={`M${a} L${b}`} style={{ stroke: "var(--background)" }} strokeWidth="1.6" fill="none" />
        ))}
        {[["10 0", "18 100"], ["0 10", "100 14"], ["46 0", "50 100"], ["0 70", "100 72"]].map(([a, b]) => (
          <path key={a} d={`M${a} L${b}`} style={{ stroke: "var(--background)" }} strokeWidth="0.7" fill="none" opacity="0.9" />
        ))}
      </svg>
      {venues.map((v) => {
        const on = v.name === active;
        return (
          <button key={v.name} onClick={() => onSelect(v.name)} aria-label={`${v.area}, ${v.name}`} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${v.x}%`, top: `${v.y}%` }}>
            {on && <motion.span layoutId="pin-label" className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background">{v.area}</motion.span>}
            <motion.span animate={{ scale: on ? 1.15 : 1 }} className="relative block">
              <MapPin className={cn("relative size-6", on ? "fill-primary text-background" : picked === v.name ? "fill-foreground text-background" : "fill-muted-foreground/70 text-background")} />
            </motion.span>
          </button>
        );
      })}
    </div>
  );
}
