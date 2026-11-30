import { useCallback, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Globe, LoaderCircle, Mail, MapPin, Plus, Search, Users } from "lucide-react";
import { addToEvent, getVenueEvent, listEventVenues, removeFromEvent, searchVenues, updateEventVenue } from "@/lib/venues.functions";
import { bookedWarning, eventDateInput, marketplaceLinks, pinPosition, safeVenueUrl, STATUS_LABELS, venueBriefSchema, venueCapacity, VIBES, VIBE_LABELS, type EventVenue, type Venue, type VenueBrief, type VenuePatch, type VenueStatus } from "@/lib/venues";
import { mapboxToken, type VenueDetail } from "@/lib/event-home";
import { MapboxMap } from "@/components/home/MapboxMap";
import { SampleMap } from "@/components/home/VenueCard";
import { EASE_OUT } from "@/components/home/parts";
import { cn } from "@/lib/utils";
import { VenueMap } from "./VenueMap";
import { EnquirySheet } from "./EnquirySheet";
import { BookingCard } from "./BookingCard";

export const venueScreenQuery = (eventId: string, key: string) => queryOptions({ queryKey: ["venue-screen", eventId, key], queryFn: async () => {
  const context = await getVenueEvent({ data: { eventId, key } });
  if (!context.found) return context;
  const brief: VenueBrief = { area: context.event.city || "New York", headcount: context.event.capacity || 40, date: eventDateInput(context.event), budgetUsd: null, vibes: [] };
  const [results, bookings] = await Promise.all([searchVenues({ data: { brief, eventId: context.event.id, key, live: false } }), context.canEdit ? listEventVenues({ data: { eventId: context.event.id, key } }) : Promise.resolve([])]);
  return { ...context, brief, results, bookings };
} });
const usd = (value: number) => `US$${value.toLocaleString("en-GB")}`;
const kindLabels: Record<string, string> = { bar: "Bar", gallery: "Gallery", rooftop: "Rooftop", coworking: "Coworking", restaurant: "Restaurant room", loft: "Loft", event_space: "Event space", other: "Other" };
type SearchResults = Awaited<ReturnType<typeof searchVenues>>;
const MAPBOX_TOKEN = mapboxToken(import.meta.env["VITE_MAPBOX_TOKEN"] as string | undefined);
const hueOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);

/** A search result in the shape event home's map and pins use, so both pages share one look. */
function toDetail(v: Venue): VenueDetail {
  const at = pinPosition(v.lat, v.lng);
  const photo = safeVenueUrl(v.photo_url);
  return { name: v.name, area: v.area || "New York", address: v.address || "", capacity: venueCapacity(v) ?? 0, price: v.min_spend_usd ?? 0, hours: "", x: at ? at.x / 5 : 50, y: at ? at.y / 6 : 50, lat: v.lat ?? 40.73, lng: v.lng ?? -73.99, photos: [{ label: kindLabels[v.kind ?? ""] || "Event space", hue: hueOf(v.id), ...(photo ? { url: photo } : {}) }] };
}

/** How a venue sits against the headcount, in a few words. */
function fitLabel(capacity: number | null, headcount: number) {
  if (capacity === null) return { text: "Capacity unknown", ok: null };
  return capacity >= headcount ? { text: `Fits ${capacity}`, ok: true } : { text: `Fits ${capacity}, under your ${headcount}`, ok: false };
}

function Thumb({ venue, className }: { venue: Venue; className?: string }) {
  const [failed, setFailed] = useState(false);
  const photo = safeVenueUrl(venue.photo_url);
  const hue = hueOf(venue.id);
  return photo && !failed
    ? <img src={photo} alt="" loading="lazy" onError={() => setFailed(true)} className={cn("shrink-0 rounded-md object-cover", className)} />
    : <span aria-hidden className={cn("shrink-0 rounded-md", className)} style={{ backgroundImage: `linear-gradient(140deg, oklch(0.86 0.04 ${hue}), oklch(0.62 0.06 ${hue}))` }} />;
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md border px-2.5 py-1.5">
      <span className="flex items-center gap-1 text-xs text-muted-foreground">{icon}{label}</span>
      <span className="block truncate font-medium">{value}</span>
    </div>
  );
}

/** One result in the list. Tapping it opens the details underneath and lights its pin on the map. */
function ResultRow({ venue, open, added, headcount, canEdit, busy, onOpen, onAdd, onEnquiry }: { venue: Venue; open: boolean; added: boolean; headcount: number; canEdit: boolean; busy: boolean; onOpen: () => void; onAdd: () => void; onEnquiry: () => void }) {
  const fit = fitLabel(venueCapacity(venue), headcount);
  const url = safeVenueUrl(venue.website);
  const maps = safeVenueUrl(venue.maps_url);
  const attributions = Array.isArray(venue.photo_attributions) ? venue.photo_attributions.flatMap(a => a && typeof a === "object" && !Array.isArray(a) && typeof a["name"] === "string" ? [{ name: a["name"], url: typeof a["url"] === "string" ? safeVenueUrl(a["url"]) : null }] : []) : [];
  return (
    <li className={cn("transition-colors", open && "bg-muted/50")}>
      <button type="button" onClick={onOpen} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <Thumb venue={venue} className="size-11" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5"><span className="truncate text-sm font-medium">{venue.name}</span>{added && <Check className="size-3.5 shrink-0" aria-label="On your shortlist" />}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{venue.area || "Area unknown"} · {kindLabels[venue.kind ?? ""] || "Event space"}</span>
        </span>
        <span className="shrink-0 text-right text-[12px]">
          <span className={cn("block", fit.ok === false ? "text-muted-foreground line-through decoration-muted-foreground/40" : "font-medium")}>{fit.ok === false ? `Fits ${venueCapacity(venue)}` : fit.text}</span>
          <span className="block text-muted-foreground">{venue.min_spend_usd === null ? (venue.price_band ? "$".repeat(venue.price_band) : "Spend unknown") : `${usd(venue.min_spend_usd)} min`}</span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
            <div className="px-3 pb-3">
              {venue.address && <p className="text-[13px] text-muted-foreground">{venue.address}</p>}
              {attributions.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Photo: {attributions.map((a, i) => a.url ? <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="underline">{a.name}</a> : <span key={i}>{a.name}</span>)}</p>}
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-[13px]">
                <Fact icon={<Users className="size-3.5" />} label="Fits" value={venueCapacity(venue) === null ? "Ask" : String(venueCapacity(venue))} />
                <Fact icon={<span className="text-xs font-semibold">$</span>} label="Min spend" value={venue.min_spend_usd === null ? "Ask" : usd(venue.min_spend_usd)} />
                <Fact icon={<MapPin className="size-3.5" />} label="Area" value={venue.area || "Unknown"} />
              </div>
              {fit.ok === false && <p className="mt-2 text-[13px] text-muted-foreground">Smaller than your {headcount} guests. Worth asking if they can stretch.</p>}
              {fit.ok === null && <p className="mt-2 text-[13px] text-muted-foreground">The listing doesn't say how many it fits. Ask in your enquiry.</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button type="button" disabled={!canEdit || added || busy} onClick={onAdd} className={cn("flex h-8 items-center gap-1.5 px-3 text-[13px]", added ? "rim-pale" : "rim")}>{added ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}{added ? "On your shortlist" : "Add to shortlist"}</button>
                <button type="button" onClick={onEnquiry} className="rim-pale flex h-8 items-center gap-1.5 px-3 text-[13px]"><Mail className="size-3.5" />Ask the venue</button>
                {(url || maps) && <a href={url || maps || undefined} target="_blank" rel="noopener noreferrer" className="flex h-8 items-center gap-1 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground"><Globe className="size-3.5" />{url ? "Website" : "Maps"}<ArrowUpRight className="size-3" /></a>}
              </div>
              {!canEdit && <p className="mt-2 text-xs text-muted-foreground">Open this page from your event to save venues.</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

const STEPS: VenueStatus[] = ["shortlisted", "enquired", "holding", "booked"];

/** A venue on the shortlist: where it stands in four steps, with the contact and money details one tap away. */
function ShortlistRow({ row, onSave, onRemove }: { row: EventVenue; onSave: (patch: VenuePatch) => Promise<void>; onRemove: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const status = row.status as VenueStatus;
  const reached = STEPS.indexOf(status);
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
        <Thumb venue={row.venue} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{row.venue.name}</p>
          <p className="truncate text-[13px] text-muted-foreground">{status === "dropped" ? "Dropped" : row.contact_name ? `Talking to ${row.contact_name}` : row.venue.area || ""}</p>
        </div>
        <div role="group" aria-label={`Where ${row.venue.name} stands`} className="flex rounded-md bg-muted p-0.5">
          {STEPS.map((s, i) => (
            <button key={s} type="button" aria-pressed={s === status} onClick={() => void onSave({ status: s })}
              className={cn("h-7 rounded px-2 text-[12px] transition-colors", s === status ? "bg-background font-medium text-foreground surface" : i < reached ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Details for ${row.venue.name}`} className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} /></button>
      </div>
      {open && <div className="px-3 pb-3"><BookingCard row={row} onSave={onSave} onRemove={onRemove} bare /></div>}
    </li>
  );
}

export function VenueSearch({ eventId, organiserKey }: { eventId: string; organiserKey: string }) {
  const { data } = useSuspenseQuery(venueScreenQuery(eventId, organiserKey));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const searchFn = useServerFn(searchVenues);
  const addFn = useServerFn(addToEvent);
  const updateFn = useServerFn(updateEventVenue);
  const removeFn = useServerFn(removeFromEvent);
  const [brief, setBrief] = useState<VenueBrief>(() => data.found && "brief" in data ? data.brief : { area: "New York", headcount: 40, date: "", budgetUsd: null, vibes: [] });
  const [results, setResults] = useState<SearchResults | null>(null);
  const [draftVenue, setDraftVenue] = useState<Venue | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const highlight = useCallback((id: string | null) => { if (id) setActive(id); }, []);
  const [keyDraft, setKeyDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["venue-screen", eventId, organiserKey] });
  async function perform(name: string, action: () => Promise<void>) {
    setBusy(name); setError(""); setNotice("");
    try { await action(); } catch (error) { setError(error instanceof Error ? error.message : "Could not complete that. Try again."); }
    finally { setBusy(""); }
  }
  if (!data.found || !("brief" in data)) return <main className="quiet min-h-dvh bg-card p-8 text-foreground"><div className="mx-auto max-w-xl"><h1 className="text-xl font-semibold">Event not found</h1><p className="mt-2 text-sm text-muted-foreground">Open venue search from your event.</p><Link to="/dashboard" className="rim-pale mt-4 inline-flex h-9 items-center gap-1.5 px-3.5 text-sm"><ArrowLeft className="size-4" />Back to your event</Link></div></main>;
  const current = results ?? data.results;
  const event = data.event;
  const bookings = data.bookings;
  const links = marketplaceLinks(brief);
  // Venues that fit the headcount come first, then the rest in the order search gave them.
  const venues = [...current.venues].sort((a, b) => Number((venueCapacity(b) ?? 0) >= brief.headcount) - Number((venueCapacity(a) ?? 0) >= brief.headcount));
  const open = venues.find(v => v.id === active) ?? null;
  const details = venues.map(toDetail);
  const byName = new Map(venues.map(v => [v.name, v.id]));
  const pick = (id: string) => setActive(a => (a === id ? null : id));
  const add = async (venue: Venue) => { await addFn({ data: { eventId: event.id, key: organiserKey, venueId: venue.id } }); await refresh(); };
  const save = async (id: string, patch: VenuePatch) => { await updateFn({ data: { id, key: organiserKey, patch } }); await refresh(); };
  const when = event.event_date ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: /new york|nyc/i.test(event.city ?? "") ? "America/New_York" : "UTC" }).format(new Date(event.event_date)) : "Date to pick";
  const field = "h-9 w-full min-w-0 rounded-md bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground focus:bg-muted";
  const showMapbox = current.mode !== "google";

  return <main className="quiet min-h-dvh bg-card text-foreground"><div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-8">
    <header>
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />{event.name}</Link>
      <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-[-0.03em]">Find a venue</h1>
      <p className="mt-0.5 text-[13px] text-muted-foreground">{when} · {brief.headcount} guests · {event.city || "City to pick"}</p>
    </header>

    {bookings.length > 0 && <section aria-label="Your shortlist" className="mt-6">
      <div className="mb-2 flex items-baseline justify-between"><h2 className="text-sm font-semibold">Your shortlist</h2><span className="text-[13px] text-muted-foreground">{bookings.length} {bookings.length === 1 ? "venue" : "venues"}</span></div>
      {bookedWarning(bookings) && <p role="status" className="mb-2 text-[13px] text-muted-foreground">More than one venue is marked booked. Check which one you're keeping.</p>}
      <ul className="divide-y overflow-hidden rounded-xl bg-background surface">{bookings.map(row => <ShortlistRow key={row.id} row={row} onSave={patch => save(row.id, patch)} onRemove={async () => { await removeFn({ data: { id: row.id, key: organiserKey } }); await refresh(); }} />)}</ul>
    </section>}

    <section aria-label="What you're looking for" className="mt-6">
      <form onSubmit={e => { e.preventDefault(); const valid = venueBriefSchema.safeParse(brief); if (!valid.success) { setError(valid.error.issues[0]?.message ?? "Check the search details."); return; } void perform("search", async () => { setResults(await searchFn({ data: { brief: valid.data, eventId: event.id, key: organiserKey } })); setActive(null); }); }}
        className="flex flex-col gap-1 rounded-xl bg-background p-1.5 surface sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-1 sm:border-r sm:pr-1"><MapPin className="ml-2 size-4 shrink-0 text-muted-foreground" /><span className="sr-only">Area</span><input className={field} value={brief.area} maxLength={100} placeholder="Neighbourhood" onChange={e => setBrief(b => ({ ...b, area: e.target.value }))} /></label>
        <label className="flex items-center gap-1 sm:w-32 sm:border-r sm:pr-1"><Users className="ml-2 size-4 shrink-0 text-muted-foreground" /><span className="sr-only">Guests</span><input className={field} type="number" min={1} max={10000} value={brief.headcount} onChange={e => setBrief(b => ({ ...b, headcount: Number(e.target.value) }))} /></label>
        <label className="flex items-center sm:w-40 sm:border-r sm:pr-1"><span className="sr-only">Date</span><input className={field} type="date" value={brief.date} onChange={e => setBrief(b => ({ ...b, date: e.target.value }))} /></label>
        <label className="flex items-center gap-1 sm:w-36"><span className="ml-2 text-sm text-muted-foreground">$</span><span className="sr-only">Budget in US dollars</span><input className={field} type="number" min={0} max={10000000} placeholder="Any budget" value={brief.budgetUsd ?? ""} onChange={e => setBrief(b => ({ ...b, budgetUsd: e.target.value === "" ? null : Number(e.target.value) }))} /></label>
        <button type="submit" disabled={Boolean(busy)} className="rim flex h-9 items-center justify-center gap-1.5 px-4 text-sm">{busy === "search" ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}Search</button>
      </form>
      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
        {VIBES.map(v => { const on = brief.vibes.includes(v); return <button type="button" key={v} aria-pressed={on} onClick={() => setBrief(b => ({ ...b, vibes: on ? b.vibes.filter(x => x !== v) : [...b.vibes, v] }))} className={cn("shrink-0 rounded-md border px-2.5 py-1 text-[13px] transition-colors", on ? "border-foreground/25 bg-muted font-medium" : "bg-background text-muted-foreground hover:text-foreground")}>{VIBE_LABELS[v]}</button>; })}
      </div>
    </section>

    {(error || notice) && <p role={error ? "alert" : "status"} className={cn("mt-4 text-[13px]", error ? "text-destructive" : "text-muted-foreground")}>{error || notice}</p>}

    <section aria-label="Venues" className="mt-6">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">{venues.length} {venues.length === 1 ? "venue" : "venues"}</h2>
        <span className="text-[13px] text-muted-foreground">{current.mode === "sample" ? "Sample venues until live search is on" : `Ones that fit ${brief.headcount} first`}</span>
      </div>
      <div className="surface overflow-hidden rounded-xl bg-background lg:grid lg:grid-cols-[1fr_1.1fr]">
        <div className="lg:max-h-[560px] lg:overflow-y-auto">
          {venues.length ? <ul className="divide-y">{venues.map(venue => <ResultRow key={venue.id} venue={venue} open={active === venue.id} added={bookings.some(b => b.venue_id === venue.id)} headcount={brief.headcount} canEdit={data.canEdit} busy={Boolean(busy)} onOpen={() => pick(venue.id)} onAdd={() => void perform("add", async () => { await add(venue); setNotice(`${venue.name} is on your shortlist.`); })} onEnquiry={() => setDraftVenue(venue)} />)}</ul>
            : <div className="p-10 text-center"><p className="text-sm font-medium">Nothing fits that search</p><p className="mt-1 text-[13px] text-muted-foreground">Try another neighbourhood or fewer guests.</p></div>}
        </div>
        <div className="border-t lg:border-l lg:border-t-0">
          {showMapbox
            ? (MAPBOX_TOKEN && !mapFailed
              ? <MapboxMap token={MAPBOX_TOKEN} venues={details} active={open?.name ?? ""} picked={null} dark={false} onSelect={name => { const id = byName.get(name); if (id) setActive(id); }} onFail={() => setMapFailed(true)} />
              : <SampleMap venues={details} active={open?.name ?? ""} picked={null} onSelect={name => { const id = byName.get(name); if (id) setActive(id); }} />)
            : <VenueMap venues={venues} mode={current.mode} highlighted={active} onHighlight={highlight} />}
        </div>
      </div>
    </section>

    <section aria-label="More places to look" className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      <span>More places to look:</span>
      {links.map(link => <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-foreground underline-offset-2 hover:underline">{link.label}<ArrowUpRight className="size-3" /></a>)}
    </section>

    {!data.canEdit && <details className="mt-6 text-[13px]"><summary className="cursor-pointer text-muted-foreground">Have your event's private key? Open it to save venues</summary><form className="mt-2 flex max-w-md gap-2" onSubmit={e => { e.preventDefault(); void navigate({ to: "/venues", search: { event: event.id, key: keyDraft.trim() } }); }}><input type="password" aria-label="Private organiser key" placeholder="Organiser key" value={keyDraft} maxLength={100} onChange={e => setKeyDraft(e.target.value)} className="h-9 min-w-0 flex-1 rounded-md bg-background px-3 text-sm surface" /><button type="submit" className="rim h-9 px-3.5 text-sm">Open</button></form>{organiserKey && <p className="mt-2 text-xs text-destructive">That key doesn't belong to this event.</p>}</details>}

    {current.mode === "google" && <footer className="mt-8 flex flex-wrap items-center gap-4 text-xs text-muted-foreground"><span>Venue results from Google Maps</span><a href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noopener noreferrer">Google Maps terms</a><a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy policy</a></footer>}
    {draftVenue && <EnquirySheet key={draftVenue.id} venue={draftVenue} event={event} brief={brief} contactEmail={bookings.find(b => b.venue_id === draftVenue.id)?.contact_email ?? ""} canEdit={data.canEdit} onClose={() => setDraftVenue(null)} onMark={async () => { const booking = await addFn({ data: { eventId: event.id, key: organiserKey, venueId: draftVenue.id } }); await save(booking.id, { status: "enquired" }); }} />}
  </div></main>;
}
