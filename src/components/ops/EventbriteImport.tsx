import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Link2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_BYTES, mapEventbriteRows, parseEventbriteCsv, type EventbriteResult } from "@/lib/eventbrite-import";
import { eventbriteImportGuests, eventbriteListEvents, eventbriteSaveEvent } from "@/lib/eventbrite.functions";

type EventChoice = { id: string; name: string; event_date: string | null; venue: string | null; city: string | null; capacity: number | null };
type Imported = { name: string; email: string; invite_code: string };
type Form = { name: string; date: string; venue: string; city: string; capacity: string; link: string };
const emptyForm: Form = { name: "", date: "", venue: "", city: "", capacity: "", link: "" };
const inputStyle = "mt-1 h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-hidden focus:border-primary";

function CopyControl({ text, label, all = false }: { text: string; label: string; all?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return <div className="shrink-0">
    <Button variant="outline" size={all ? "default" : "icon"} aria-label={label} title={label} onClick={() => {
      void navigator.clipboard.writeText(text).then(() => { setCopied(true); setFailed(false); setTimeout(() => setCopied(false), 1500); }).catch(() => setFailed(true));
    }}>{copied ? <Check /> : <Copy />}{all && (copied ? "Copied" : "Copy all links")}</Button>
    {failed && <p role="alert" className="mt-1 text-xs text-destructive">Could not copy. Select the link instead.</p>}
  </div>;
}

export function EventbriteImport() {
  const saveEvent = useServerFn(eventbriteSaveEvent);
  const listEvents = useServerFn(eventbriteListEvents);
  const importGuests = useServerFn(eventbriteImportGuests);
  const [form, setForm] = useState<Form>(emptyForm);
  const [events, setEvents] = useState<EventChoice[] | null>(null);
  const [selected, setSelected] = useState("");
  const [key, setKey] = useState("");
  const [eventId, setEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<EventbriteResult | null>(null);
  const [result, setResult] = useState<{ imported: Imported[]; duplicate: number; skipped: EventbriteResult["skipped"] } | null>(null);
  const [origin, setOrigin] = useState("");

  const existing = events?.find(e => e.id === selected);
  const resetGuests = () => { setCsv(""); setPreview(null); setResult(null); setEventId(null); };
  const loadEvents = async () => {
    setBusy(true); setError(null);
    try { setEvents(await listEvents()); } catch { setError("Could not load your events. You can create a new one below."); } finally { setBusy(false); }
  };
  const confirm = async () => {
    setError(null); setBusy(true);
    try {
      const cap = Number(form.capacity);
      if (form.capacity && (!Number.isInteger(cap) || cap < 1 || cap > 1000000)) throw new Error("Enter a whole capacity between 1 and 1,000,000.");
      const date = form.date ? new Date(form.date).toISOString() : null;
      const r = await saveEvent({ data: { ...(existing ? { eventId: existing.id } : {}), key, name: existing?.name ?? form.name.trim(), eventDate: existing?.event_date ?? date, venue: existing?.venue ?? (form.venue.trim() || null), city: existing?.city ?? (form.city.trim() || null), capacity: existing?.capacity ?? (form.capacity ? cap : null), eventbriteLink: form.link.trim() } });
      setEventId(r.eventId); setEventTitle(existing?.name ?? form.name.trim());
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the event. Try again."); } finally { setBusy(false); }
  };
  const upload = async (file: File) => {
    setError(null); setPreview(null); setResult(null); setCsv("");
    try {
      if (file.size > MAX_BYTES) throw new Error("That file is over 2 MB.");
      const text = await file.text();
      const mapped = mapEventbriteRows(parseEventbriteCsv(text));
      setCsv(text); setPreview(mapped);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read the CSV."); }
  };
  const runImport = async () => {
    if (!eventId || !preview) return;
    setBusy(true); setError(null);
    try { setResult(await importGuests({ data: { eventId, key, csv } })); setOrigin(window.location.origin); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not import the guests. Try again."); }
    finally { setBusy(false); }
  };
  const field = (name: keyof Form, label: string, type = "text") => <label className="block text-xs text-muted-foreground">{label}<input aria-label={name === "link" ? label : `Eventbrite ${label.toLowerCase()}`} type={type} value={form[name]} maxLength={name === "name" ? 200 : name === "link" ? 600 : 300} onChange={e => { setForm({ ...form, [name]: e.target.value }); resetGuests(); }} className={inputStyle} /></label>;
  const inviteLink = (code: string) => `${origin}/join?invite=${code}`;

  return <section aria-label="Import from Eventbrite" className="rounded-2xl border border-border bg-card p-5 shadow-sm">
    <div className="mb-4 flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Link2 className="h-4 w-4" /></span>
      <div className="min-w-0"><h2 className="font-medium">Import from Eventbrite</h2><p className="text-xs text-muted-foreground">Bring in your event and its attending guests.</p></div>
    </div>
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-medium">1. Event</h3><Button variant="outline" onClick={() => void loadEvents()} disabled={busy}>Choose existing event</Button></div>
      {events && <label className="block text-xs text-muted-foreground">Event<select aria-label="Eventbrite existing event" className={inputStyle} value={selected} onChange={e => { setSelected(e.target.value); setKey(""); resetGuests(); }}><option value="">Create a new event</option>{events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>}
      {existing ? <label className="block text-xs text-muted-foreground">Private organiser key<input aria-label="Eventbrite organiser key" type="password" autoComplete="off" value={key} onChange={e => { setKey(e.target.value); resetGuests(); }} className={inputStyle} /><span className="mt-1 block">Required for an existing event. Your event details stay unchanged.</span></label> : <div className="grid gap-3 sm:grid-cols-2">{field("name", "Event name")}{field("date", "Date and time", "datetime-local")}{field("venue", "Venue")}{field("city", "City")}{field("capacity", "Capacity", "number")}</div>}
      {field("link", "Eventbrite event link (optional)")}
      <div className="flex flex-wrap items-center gap-2"><Button disabled={busy || (!existing && !form.name.trim())} onClick={() => void confirm()}>{busy && !eventId ? "Saving" : existing ? "Use this event" : "Confirm event"}</Button>{eventId && <p className="text-xs text-muted-foreground">{eventTitle} is ready for your guest list.</p>}</div>
    </div>
    {error && <p role="alert" className="mt-3 break-words text-sm text-destructive">{error}</p>}
    {eventId && <div className="mt-5 space-y-3 border-t border-border pt-4">
      <h3 className="text-sm font-medium">2. Guests</h3>
      <p className="text-xs text-muted-foreground">In Eventbrite, open your event, go to Reporting, Event reports, Attendees, and export as CSV.</p>
      <Button variant="outline" asChild><label className={busy ? "pointer-events-none opacity-50" : "cursor-pointer"}><Upload />Upload Eventbrite attendee CSV<input aria-label="Eventbrite attendee CSV" type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }} /></label></Button>
      {preview && !result && <div className="space-y-3">
        <p className="text-sm"><b>{preview.guests.length}</b> ready, {preview.skipped.notAttending} not attending, {preview.skipped.missingDetails} missing details, {preview.skipped.duplicate} duplicate.</p>
        <ul className="divide-y divide-border rounded-lg border border-border">{preview.guests.slice(0, 5).map(g => <li key={g.email} className="min-w-0 px-3 py-2 text-sm"><p className="truncate font-medium">{g.name}</p><p className="truncate text-xs text-muted-foreground">{g.email}</p></li>)}</ul>
        <Button disabled={busy || !preview.guests.length} onClick={() => void runImport()}>{busy ? "Importing" : "Import guests"}</Button>
      </div>}
      {result && <div className="space-y-3">
        <p role="status" className="text-sm">Imported <b>{result.imported.length}</b>. Skipped {result.duplicate + result.skipped.duplicate + result.skipped.notAttending + result.skipped.missingDetails}: {result.duplicate + result.skipped.duplicate} duplicate, {result.skipped.notAttending} not attending, {result.skipped.missingDetails} missing details.</p>
        {result.imported.length > 0 && <><CopyControl all label="Copy all Eventbrite invite links" text={result.imported.map(g => `${g.name} <${g.email}>: ${inviteLink(g.invite_code)}`).join("\n")} /><ul className="max-h-72 divide-y divide-border overflow-auto rounded-xl border border-border">{result.imported.map(g => <li key={g.invite_code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm"><div className="min-w-0"><p className="truncate font-medium">{g.name}</p><p className="truncate text-xs text-muted-foreground">{g.email}</p><a className="block truncate text-xs text-primary" href={inviteLink(g.invite_code)}>{inviteLink(g.invite_code)}</a></div><CopyControl label={`Copy Eventbrite link for ${g.name}`} text={inviteLink(g.invite_code)} /></li>)}</ul></>}
      </div>}
    </div>}
    <div className="mt-5 space-y-2 border-t border-border pt-4"><div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled>Connect Eventbrite</Button><span className="text-xs text-muted-foreground">Coming soon</span></div><p className="text-xs text-muted-foreground">Soon you can connect your Eventbrite account and we will bring guests in automatically.</p></div>
  </section>;
}