import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE_OUT } from "@/components/home/parts";
import { Clock, Globe, Mail, MapPin, Navigation, Search, Users } from "lucide-react";
import { type VenueDetail, gbp, mapboxToken, moneySign } from "@/lib/event-home";
import { MapboxMap } from "./MapboxMap";
import { PhotoPin } from "./PhotoPin";
import { TILE_CREDIT, tileUrl, tileView } from "@/lib/map-tiles";
import { cn } from "@/lib/utils";

type Notify = (t: string, undo?: () => void) => void;

/** The Mapbox public key from the app's settings. Without one, the drawn map shows instead. */
const MAPBOX_TOKEN = mapboxToken(import.meta.env["VITE_MAPBOX_TOKEN"] as string | undefined);

/** Venue screen, location first: a map with pins beside a place card in the style of a maps listing. */
export function VenueCard({ venues, picked, onPick, onDone, dark = false, onFind }: { venues: VenueDetail[]; picked: string | null; onPick: (name: string | null) => void; onDone: Notify; dark?: boolean; onFind?: () => void }) {
  const [active, setActive] = useState(picked ?? venues[0]?.name ?? "");
  const [mapFailed, setMapFailed] = useState(false);
  const live = !!MAPBOX_TOKEN && !mapFailed;
  const v = venues.find((x) => x.name === active) ?? venues[0];
  if (!v) return null;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Venue</h2>
        <span className="flex items-center gap-3 text-[13px] text-muted-foreground">
          <span>{picked ? `Picked: ${picked}` : `${venues.length} on your shortlist`}</span>
          {onFind && <button onClick={onFind} className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"><Search className="size-3.5" />Find more venues</button>}
        </span>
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
          : <SampleMap venues={venues} active={v.name} picked={picked} onSelect={setActive} dark={dark} />}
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
              <Fact icon={<span className="text-xs font-semibold">{moneySign()}</span>} label="Hire" value={gbp(v.price)} />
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

/** A street map of the venues' real area with no map key: plain map tiles, pins at each venue's real spot. The drawn streets sit underneath in case the tiles can't load. */
export function SampleMap({ venues, active, picked, onSelect, dark = false }: { venues: VenueDetail[]; active: string; picked: string | null; onSelect: (n: string) => void; dark?: boolean }) {
  const view = tileView(venues);
  return (
    <div className="eh-map relative aspect-[4/3] min-h-64 overflow-hidden sm:aspect-auto">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {[["0 22", "100 26"], ["0 85", "100 80"], ["30 0", "36 100"], ["64 0", "58 100"], ["0 45", "100 38"], ["85 0", "90 100"]].map(([a, b]) => (
          <path key={a} d={`M${a} L${b}`} style={{ stroke: "var(--map-road)" }} strokeWidth="1.6" fill="none" />
        ))}
      </svg>
      {view ? (
        <div className="absolute left-1/2 top-1/2" style={{ width: view.width, height: view.height, transform: "translate(-50%, -50%)" }}>
          {view.tiles.map((t) => (
            <img key={t.key} src={tileUrl(t, view.zoom, dark)} alt="" aria-hidden draggable={false} loading="eager" className="absolute select-none" style={{ left: t.left, top: t.top, width: 256, height: 256, maxWidth: "none" }} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
          ))}
          {venues.map((v) => {
            const at = view.place(v);
            return (
              <button key={v.name} type="button" onClick={() => onSelect(v.name)} aria-label={`${v.area}, ${v.name}`} className="eh-pin-button absolute -translate-x-1/2 -translate-y-full" style={{ left: at.left, top: at.top, zIndex: v.name === active ? 3 : v.name === picked ? 2 : 1 }}>
                <PhotoPin venue={v} on={v.name === active} picked={v.name === picked} />
              </button>
            );
          })}
        </div>
      ) : null}
      <span className="pointer-events-none absolute bottom-1 right-1.5 z-[4] rounded bg-background/80 px-1 text-[10px] text-muted-foreground">{TILE_CREDIT}</span>
    </div>
  );
}
