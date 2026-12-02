import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lumaFetchEvent, lumaSaveEvent, lumaImportGuests } from "@/lib/luma.functions";
import { eventbriteSaveEvent, eventbriteImportGuests } from "@/lib/eventbrite.functions";
import { fetchEventPoster } from "@/lib/event-poster.functions";
import { fetchEventPage } from "@/lib/event-page.functions";
import { validateEventPage } from "@/lib/event-page";
import { matchImportedPoster } from "@/hooks/use-event-colour";
import { keepOnboardingPoster } from "@/hooks/use-event-home";
import { linkOnboardingEvent } from "@/lib/onboarding-import.functions";
import { MAX_BYTES, MAX_ROWS, parseCsv, mapLumaRows, venueLine, validateLumaUrl } from "@/lib/luma-import";
import { parseEventbriteCsv, mapEventbriteRows, validateEventbriteLink, type EventbriteResult } from "@/lib/eventbrite-import";
import { importedEventFacts, type Facts, type ImportedEvent } from "@/lib/onboarding.logic";

type Props = { source: "Luma" | "Eventbrite" | "Website"; initialLink?: string; sessionId: string | null; onSaved: (id: string | null, facts: Facts) => void; onDone: (facts: Facts) => void };
const TITLE = { Luma: "Import from Luma", Eventbrite: "Import from Eventbrite", Website: "Your event page" } as const;
const inputStyle = "mt-1 h-10 w-full min-w-0 rounded-lg border border-primary-foreground/30 bg-primary px-3 text-sm text-primary-foreground outline-none focus:border-accent-glow";
const primary = "bg-accent-glow text-primary hover:bg-accent-glow/90";
const outline = "border border-primary-foreground/50 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground";

function localDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function SourceImport({ source, initialLink = "", sessionId, onSaved, onDone }: Props) {
  const fetchLuma = useServerFn(lumaFetchEvent);
  const saveLuma = useServerFn(lumaSaveEvent);
  const importLuma = useServerFn(lumaImportGuests);
  const saveEventbrite = useServerFn(eventbriteSaveEvent);
  const fetchPoster = useServerFn(fetchEventPoster);
  const importEventbrite = useServerFn(eventbriteImportGuests);
  const linkEvent = useServerFn(linkOnboardingEvent);
  const readPageFn = useServerFn(fetchEventPage);
  const [form, setForm] = useState<ImportedEvent>({ name: "", date: "", venue: "", city: "", capacity: "", link: initialLink.trim() });
  const [showDetails, setShowDetails] = useState(source === "Eventbrite" && !initialLink.trim());
  const [lumaId, setLumaId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [eventId, setEventId] = useState<string | null>(null);
  const [savedFacts, setSavedFacts] = useState<Facts>({ source });
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<EventbriteResult | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // A pasted link is read straight away, so the organiser only checks the details.
  const autoRead = useRef(false);
  useEffect(() => {
    if (!initialLink.trim() || autoRead.current) return;
    autoRead.current = true;
    void (source === "Luma" ? read() : readPage());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Reads any event page: names, dates, places and numbers it publishes. */
  async function readPage() {
    setBusy(true); setError(null);
    try {
      const r = await readPageFn({ data: { url: form.link } });
      if (!r.url) { setError(r.error); return; }
      const e = r.event;
      setForm((f) => ({ link: r.url ?? f.link, name: e.name ?? f.name, date: localDate(e.startAt) || f.date, venue: venueLine(e.venue, e.address) || f.venue, city: e.city ?? f.city, capacity: e.capacity ? String(e.capacity) : f.capacity }));
      setShowDetails(true);
      setNote(r.error ?? (e.missing.length ? `Could not read: ${e.missing.join(", ")}. Fill these in if you know them.` : null));
    } catch { setError("Could not read that page. Type the details in below."); setShowDetails(true); }
    finally { setBusy(false); }
  }

  async function read() {
    setBusy(true); setError(null);
    try {
      const r = await fetchLuma({ data: { url: form.link } });
      if (!r.url) { setError(r.error); return; }
      const e = r.event;
      setForm({ link: r.url, name: e.name ?? "", date: localDate(e.startAt), venue: venueLine(e.venue, e.address), city: e.city ?? "", capacity: e.capacity ? String(e.capacity) : "" });
      setLumaId(e.lumaEventId); setShowDetails(true);
      setNote(r.error ?? (e.missing.length ? `Could not read: ${e.missing.join(", ")}. Fill these in if you know them.` : null));
    } catch { setError("Could not read the Luma page. Type the details in below."); setShowDetails(true); }
    finally { setBusy(false); }
  }

  async function save() {
    // Another site's page is kept in the browser only, so it needs no saved session.
    if (!sessionId && source !== "Website") return;
    setBusy(true); setError(null);
    try {
      const cap = Number(form.capacity);
      if (form.capacity && (!Number.isInteger(cap) || cap < 1 || cap > 1000000)) throw new Error("Enter a whole capacity between 1 and 1,000,000.");
      if (source === "Website") {
        // Another site's page: keep its details as answers. Guests come later.
        const link = form.link.trim() ? validateEventPage(form.link) : "";
        if (link == null) throw new Error("Check the event link.");
        const facts = importedEventFacts("Website", { ...form, link });
        onSaved(null, facts);
        onDone(facts);
        return;
      }
      const link = source === "Luma" ? validateLumaUrl(form.link) : form.link ? validateEventbriteLink(form.link)?.url : "";
      if (link == null) throw new Error(`Check the ${source} event link.`);
      const common = { name: form.name.trim(), eventDate: form.date ? new Date(form.date).toISOString() : null, venue: form.venue.trim() || null, city: form.city.trim() || null, capacity: form.capacity ? cap : null };
      const r = source === "Luma" ? await saveLuma({ data: { ...common, lumaUrl: link, lumaEventId: lumaId } }) : await saveEventbrite({ data: { ...common, eventbriteLink: link, key: "", newOnly: true } });
      await linkEvent({ data: { eventId: r.eventId, sessionId: sessionId!, source } });
      const facts = importedEventFacts(source, { ...form, link });
      setEventId(r.eventId); setSavedFacts(facts); onSaved(r.eventId, facts);
      // The event colour follows the event's own poster unless the organiser picks one by hand.
      if (link) void fetchPoster({ data: { url: link } }).then((p) => { keepOnboardingPoster(p.dataUrl); return matchImportedPoster(p.dataUrl); }).catch(() => {});
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the event. Try again."); }
    finally { setBusy(false); }
  }

  async function upload(file: File) {
    if (!eventId) return;
    setError(null); setPreview(null); setResult(null); setCsv("");
    setBusy(true);
    try {
      if (file.size > MAX_BYTES) throw new Error("That file is over 2 MB.");
      const text = await file.text();
      if (source === "Eventbrite") { setPreview(mapEventbriteRows(parseEventbriteCsv(text))); setCsv(text); return; }
      const rows = parseCsv(text);
      if (rows.length > MAX_ROWS) throw new Error(`That file has more than ${MAX_ROWS.toLocaleString("en-GB")} rows.`);
      const m = mapLumaRows(rows);
      const r = await importLuma({ data: { eventId, guests: m.guests } });
      const duplicate = m.skipped.duplicate + r.duplicate;
      const total = r.imported.length + r.duplicate;
      if (!total) throw new Error(rows.length ? `No guests found in ${rows.length} rows. The file needs an email column, and only going or approved guests are added.` : "That file has no rows. Export the guest list as CSV and try again.");
      const facts = { ...savedFacts, guests: `${total} guests from Luma` };
      setSavedFacts(facts); onSaved(eventId, facts);
      setResult(`Imported ${r.imported.length}. Skipped ${duplicate + m.skipped.notApproved + m.skipped.noEmail}: ${duplicate} duplicate, ${m.skipped.notApproved} not going, ${m.skipped.noEmail} no email.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not import the guests. Try again."); }
    finally { setBusy(false); }
  }

  async function runImport() {
    if (!eventId || !preview) return;
    setBusy(true); setError(null);
    try {
      const r = await importEventbrite({ data: { eventId, key: "", csv } });
      const duplicate = r.duplicate + r.skipped.duplicate;
      const facts = { ...savedFacts, guests: `${r.imported.length + r.duplicate} guests from Eventbrite` };
      setSavedFacts(facts); onSaved(eventId, facts);
      setResult(`Imported ${r.imported.length}. Skipped ${duplicate + r.skipped.notAttending + r.skipped.missingDetails}: ${duplicate} duplicate, ${r.skipped.notAttending} not attending, ${r.skipped.missingDetails} missing details.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not import the guests. Try again."); }
    finally { setBusy(false); }
  }

  const field = (key: keyof ImportedEvent, label: string, type = "text") => <label className="block min-w-0 text-xs text-muted-foreground">{label}<input aria-label={label} type={type} maxLength={key === "name" ? 200 : key === "link" ? 300 : 120} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputStyle} /></label>;
  return <section aria-label={TITLE[source]} className="space-y-3 rounded-lg border border-primary-foreground/30 p-3">
    <h2 className="text-sm font-medium">{TITLE[source]}</h2>
    {!eventId && <>
      {(source !== "Eventbrite" || !showDetails) && <>{field("link", source === "Luma" ? "Luma event link" : source === "Eventbrite" ? "Eventbrite event link" : "Event page link")}<Button className={primary} disabled={busy || !form.link.trim()} onClick={() => void (source === "Luma" ? read() : readPage())}>{busy ? "Reading" : "Read event"}</Button><Button variant="ghost" className="text-primary-foreground" disabled={busy} onClick={() => { setShowDetails(true); setNote("Fill in what you know. Anything else can wait."); }}>Enter details</Button></>}
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {showDetails && <><div className="grid min-w-0 grid-cols-1 gap-3">{field("name", "Event name")}{field("date", "Date and time", "datetime-local")}{field("venue", "Venue")}{field("city", "City")}{field("capacity", "Capacity", "number")}{source === "Eventbrite" && showDetails && field("link", "Eventbrite event link (optional)")}</div><Button className={primary} disabled={busy || (!sessionId && source !== "Website") || !form.name.trim()} onClick={() => void save()}>Use this event</Button></>}
    </>}
    {eventId && <>
      {source === "Eventbrite" && <p className="text-xs text-muted-foreground">In Eventbrite, open your event, go to Reporting, Event reports, Attendees, and export as CSV.</p>}
      <Button variant="outline" className={`${outline} h-auto w-full whitespace-normal`} disabled={busy} onClick={() => fileInput.current?.click()}><Upload />Upload {source === "Luma" ? "Luma guest" : "Eventbrite attendee"} CSV</Button>
      <input ref={fileInput} aria-label={`${source} guest CSV`} type="file" accept=".csv,text/csv" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      {preview && !result && <><p className="text-sm">{preview.guests.length} ready, {preview.skipped.notAttending} not attending, {preview.skipped.missingDetails} missing details, {preview.skipped.duplicate} duplicate.</p><Button className={primary} disabled={busy || !preview.guests.length} onClick={() => void runImport()}>Import guests</Button></>}
      {result && <p role="status" className="text-sm">{result}</p>}
      <Button className={result ? primary : outline} disabled={busy} onClick={() => onDone(savedFacts)}>{result ? "Continue" : "Not now"}</Button>
    </>}
    {error && <p role="alert" className="break-words text-sm text-primary-foreground">{error}</p>}
    {!eventId && <Button variant="ghost" className="text-muted-foreground" disabled={busy} onClick={() => onDone({ source })}>Do this later</Button>}
  </section>;
}