import { useCallback, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowUpRight, Building2, Check, ChevronRight, Coffee, ExternalLink, GalleryHorizontalEnd, KeyRound, LoaderCircle, Mail, MapPin, Plus, Search, Users, Utensils, Wine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addToEvent, getVenueEvent, listEventVenues, removeFromEvent, searchVenues, updateEventVenue } from "@/lib/venues.functions";
import { bookedWarning, eventDateInput, marketplaceLinks, safeVenueUrl, venueBriefSchema, venueCapacity, VIBES, VIBE_LABELS, type Venue, type VenueBrief, type VenuePatch } from "@/lib/venues";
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
const venueIcons: Record<string, typeof MapPin> = { bar: Wine, gallery: GalleryHorizontalEnd, rooftop: Building2, coworking: Coffee, restaurant: Utensils, loft: Building2 };
type SearchResults = Awaited<ReturnType<typeof searchVenues>>;

function VenueResultCard({ venue, index, active, added, canEdit, busy, onHighlight, onAdd, onEnquiry }: { venue: Venue; index: number; active: boolean; added: boolean; canEdit: boolean; busy: boolean; onHighlight: (id: string | null) => void; onAdd: () => void; onEnquiry: () => void }) {
  const Icon = venueIcons[venue.kind ?? ""] ?? MapPin;
  const capacity = venueCapacity(venue);
  const url = safeVenueUrl(venue.website) || safeVenueUrl(venue.maps_url);
  const [imageFailed, setImageFailed] = useState(false);
  const photo = safeVenueUrl(venue.photo_url);
  const attributions = Array.isArray(venue.photo_attributions) ? venue.photo_attributions.flatMap(a => a && typeof a === "object" && !Array.isArray(a) && typeof a["name"] === "string" ? [{ name: a["name"], url: typeof a["url"] === "string" ? safeVenueUrl(a["url"]) : null }] : []) : [];
  return <article aria-label={`Venue ${venue.name}`} onMouseEnter={() => onHighlight(venue.id)} onMouseLeave={() => onHighlight(null)} onFocus={() => onHighlight(venue.id)} onBlur={() => onHighlight(null)} className={`overflow-hidden rounded-xl bg-background transition-shadow ${active ? "shadow-[0_0_0_1.5px_var(--foreground)]" : "surface"}`}>
    <div className="relative flex h-36 items-center justify-center overflow-hidden bg-muted">
      {photo && !imageFailed ? <img src={photo} alt={venue.name} loading="lazy" className="h-full w-full object-cover" onError={() => setImageFailed(true)} /> : <div className="flex items-center gap-4 text-muted-foreground/40"><Icon className="size-14 stroke-1" /><div className="space-y-2"><div className="h-1 w-16 rounded-sm bg-border" /><div className="h-1 w-10 rounded-sm bg-border" /></div></div>}
      <span className="absolute left-3 top-3 grid size-7 place-items-center rounded-md bg-background text-xs font-semibold text-foreground surface">{index + 1}</span>
      {venue.is_sample && <span className="absolute right-3 top-3 rounded-md bg-background px-2 py-1 surface text-xs font-medium">Sample</span>}
    </div>
    {photo && attributions.length > 0 && <p className="px-4 pt-2 text-xs text-muted-foreground">{attributions.map((a, i) => a.url ? <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="underline">{a.name}</a> : <span key={i}>{a.name}</span>)}</p>}
    <div className="p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold leading-6">{venue.name}</h3><p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><MapPin className="size-3" />{venue.area || "Area unknown"}<span>·</span>{kindLabels[venue.kind ?? ""] || "Event space"}</p></div><span className="text-sm font-medium text-muted-foreground">{venue.price_band === null ? "" : "$".repeat(venue.price_band)}</span></div>
      {venue.address && <p className="mt-2 text-xs text-muted-foreground">{venue.address}</p>}
      <dl className="my-4 grid grid-cols-2 gap-3 border-y py-3 text-xs"><div><dt className="flex items-center gap-1 text-muted-foreground"><Users className="size-3" />Capacity</dt><dd className="mt-1 font-medium">{capacity === null ? "Capacity unknown" : `Up to ${capacity} people`}</dd></div><div><dt className="text-muted-foreground">Minimum spend</dt><dd className="mt-1 font-medium">{venue.min_spend_usd === null ? "Minimum spend unknown" : usd(venue.min_spend_usd)}</dd></div></dl>
      {capacity === null && <p className="mb-3 text-xs text-muted-foreground">Capacity unknown, ask in enquiry</p>}
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">{venue.website ? "Visit website" : "Google Maps"}<ArrowUpRight className="size-3" /></a>}
      <div className="flex flex-wrap gap-2"><Button className="rim" size="sm" disabled={!canEdit || added || busy} onClick={onAdd}>{added ? <Check /> : <Plus />}{added ? "Added" : "Add to event"}</Button><Button className="rim-pale" size="sm" onClick={onEnquiry}><Mail />Draft enquiry</Button></div>
    </div>
  </article>;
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
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const highlight = useCallback((id: string | null) => setHighlighted(id), []);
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
  if (!data.found || !("brief" in data)) return <main className="quiet min-h-dvh bg-card p-8 text-foreground"><div className="mx-auto max-w-xl"><h1 className="text-xl font-semibold">Event not found</h1><p className="mt-2 text-sm text-muted-foreground">Open venue search from your event.</p><Button asChild className="rim-pale mt-4"><Link to="/dashboard"><ArrowLeft />Back to your event</Link></Button></div></main>;
  const current = results ?? data.results;
  const event = data.event;
  const bookings = data.bookings;
  const links = marketplaceLinks(brief);
  const add = async (venue: Venue) => { await addFn({ data: { eventId: event.id, key: organiserKey, venueId: venue.id } }); await refresh(); };
  const save = async (id: string, patch: VenuePatch) => { await updateFn({ data: { id, key: organiserKey, patch } }); await refresh(); };
  return <main className="quiet min-h-dvh bg-card text-foreground"><div className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-8">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-6"><div><p className="flex items-center gap-1 text-xs text-muted-foreground">Ripple<ChevronRight className="size-3" />Event<ChevronRight className="size-3" />Venues</p><h1 className="mt-3 text-[26px] font-semibold tracking-[-0.03em]">Find a venue</h1><p className="mt-2 text-sm font-medium">{event.name}</p><p className="mt-1 text-xs text-muted-foreground">{event.event_date ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: /new york|nyc/i.test(event.city ?? "") ? "America/New_York" : "UTC" }).format(new Date(event.event_date)) : "Date to be confirmed"} · {event.city || "City to be confirmed"}</p></div><Button className="rim-pale" asChild><Link to="/dashboard"><ArrowLeft />Your event</Link></Button></header>
    <section aria-label="Venue search brief" className="space-y-5 border-b pb-6"><form onSubmit={e => { e.preventDefault(); const valid = venueBriefSchema.safeParse(brief); if (!valid.success) { setError(valid.error.issues[0]?.message ?? "Check the search details."); return; } void perform("search", async () => setResults(await searchFn({ data: { brief: valid.data, eventId: event.id, key: organiserKey } }))); }}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr_auto]"><label className="space-y-2 text-xs"><span className="text-muted-foreground">Area or neighbourhood</span><Input className="bg-background" value={brief.area} maxLength={100} placeholder="Chelsea, New York" onChange={e => setBrief(b => ({ ...b, area: e.target.value }))} /></label><label className="space-y-2 text-xs"><span className="text-muted-foreground">Expected headcount</span><Input className="bg-background" type="number" min={1} max={10000} value={brief.headcount} onChange={e => setBrief(b => ({ ...b, headcount: Number(e.target.value) }))} /></label><label className="space-y-2 text-xs"><span className="text-muted-foreground">Event date</span><Input className="bg-background" type="date" value={brief.date} onChange={e => setBrief(b => ({ ...b, date: e.target.value }))} /></label><label className="space-y-2 text-xs"><span className="text-muted-foreground">Budget, USD</span><Input className="bg-background" type="number" min={0} max={10000000} placeholder="Not set" value={brief.budgetUsd ?? ""} onChange={e => setBrief(b => ({ ...b, budgetUsd: e.target.value === "" ? null : Number(e.target.value) }))} /></label><Button className="rim self-end" type="submit" disabled={Boolean(busy)}>{busy === "search" ? <LoaderCircle className="animate-spin" /> : <Search />}Search</Button></div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><span className="mr-1 text-xs text-muted-foreground">Venue feel</span>{VIBES.map(v => <Button type="button" key={v} size="sm" variant="ghost" className={`h-8 rounded-lg px-3 ${brief.vibes.includes(v) ? "bg-foreground text-background hover:bg-foreground hover:text-background" : "bg-background surface"}`} aria-pressed={brief.vibes.includes(v)} onClick={() => setBrief(b => ({ ...b, vibes: b.vibes.includes(v) ? b.vibes.filter(x => x !== v) : [...b.vibes, v] }))}>{brief.vibes.includes(v) && <Check />}{VIBE_LABELS[v]}</Button>)}</div>
    </form></section>
    {current.mode === "sample" && <div className="flex gap-3 rounded-md bg-muted px-4 py-3 text-sm"><Building2 className="mt-0.5 size-4 shrink-0" /><div><p>Sample venues. Live search turns on once the Google Maps key is added.</p>{current.reason && <p className="mt-1 text-xs">{current.reason}</p>}</div></div>}
    {(error || notice) && <p role={error ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${error ? "bg-background text-destructive surface" : "bg-muted text-foreground"}`}>{error || notice}</p>}
    <section aria-label="Your venues" className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Your venues <span className="ml-2 text-sm font-normal text-muted-foreground">{bookings.length}</span></h2>{data.canEdit && <span className="flex items-center gap-1 text-xs text-foreground"><KeyRound className="size-3" />Private event access</span>}</div>
      {!data.canEdit && <details className="border-y py-3 text-sm"><summary className="cursor-pointer text-muted-foreground">Use private organiser access to save venues</summary><form className="mt-3 flex max-w-lg flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void navigate({ to: "/venues", search: { event: event.id, key: keyDraft.trim() } }); }}><Input type="password" aria-label="Private organiser key" placeholder="Existing event organiser key" value={keyDraft} maxLength={100} onChange={e => setKeyDraft(e.target.value)} className="min-w-0 flex-1 bg-background" /><Button className="rim" type="submit" size="sm">Open event</Button></form>{organiserKey && <p className="mt-2 text-xs text-destructive">That organiser key does not belong to this event.</p>}</details>}
      {bookedWarning(bookings) && <p role="status" className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">Two or more venues are marked as Booked. Check which booking you want to keep.</p>}
      {bookings.length ? <div className="grid gap-4 lg:grid-cols-2">{bookings.map(row => <BookingCard key={row.id} row={row} onSave={patch => save(row.id, patch)} onRemove={async () => { await removeFn({ data: { id: row.id, key: organiserKey } }); await refresh(); }} />)}</div> : <p className="py-2 text-sm text-muted-foreground">{data.canEdit ? "No venues shortlisted yet." : "Venue search and enquiry drafts are available without saving."}</p>}
    </section>
    <section aria-label="Venue results" className="space-y-4"><div className="flex items-baseline justify-between gap-3"><h2 className="text-lg font-semibold">Explore venues</h2><p className="text-xs text-muted-foreground">{current.venues.length} {current.venues.length === 1 ? "venue" : "venues"}</p></div><div className="grid items-start gap-6 lg:grid-cols-2"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{current.venues.map((venue, index) => <VenueResultCard key={venue.id} venue={venue} index={index} active={highlighted === venue.id} added={bookings.some(b => b.venue_id === venue.id)} canEdit={data.canEdit} busy={Boolean(busy)} onHighlight={highlight} onAdd={() => void perform("add", async () => { await add(venue); setNotice(`${venue.name} added to your event.`); })} onEnquiry={() => setDraftVenue(venue)} />)}{!current.venues.length && <div className="border-y py-10 text-center sm:col-span-2"><Building2 className="mx-auto mb-3 size-8 text-muted-foreground" /><h3 className="font-medium">No venues fit this headcount</h3><p className="mt-2 text-sm text-muted-foreground">Try a different headcount or explore the marketplace links below.</p></div>}</div><div className="lg:sticky lg:top-5"><VenueMap venues={current.venues} mode={current.mode} highlighted={highlighted} onHighlight={highlight} /></div></div></section>
    <section aria-label="Also search on" className="space-y-3 border-t pt-6"><h2 className="text-sm font-semibold">Also search on</h2><div className="flex flex-wrap gap-3">{links.map(link => <Button className="rim-pale" key={link.label} asChild><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}{link.caption === "city page" && <span className="text-xs text-muted-foreground">city page</span>}<ExternalLink /></a></Button>)}</div><p className="text-xs text-muted-foreground">Opens their search with your area and headcount filled in</p><p className="text-xs text-muted-foreground">Search links use New York City. Peerspace and Tagvenue include headcount; Tagvenue also includes date and budget. EventUp opens its city page.</p></section>
    {current.mode === "google" && <footer className="flex flex-wrap items-center gap-4 border-t pt-4 text-xs text-muted-foreground"><span>Venue results from Google Maps</span><a href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noopener noreferrer">Google Maps terms</a><a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy policy</a></footer>}
    {draftVenue && <EnquirySheet key={draftVenue.id} venue={draftVenue} event={event} brief={brief} contactEmail={bookings.find(b => b.venue_id === draftVenue.id)?.contact_email ?? ""} canEdit={data.canEdit} onClose={() => setDraftVenue(null)} onMark={async () => { const booking = await addFn({ data: { eventId: event.id, key: organiserKey, venueId: draftVenue.id } }); await save(booking.id, { status: "enquired" }); }} />}
  </div></main>;
}