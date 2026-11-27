import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Link2, Upload } from "lucide-react";
import { MAX_BYTES, MAX_ROWS, mapLumaRows, parseCsv } from "@/lib/luma-import";
import { lumaFetchEvent, lumaImportGuests, lumaSaveEvent } from "@/lib/luma.functions";

type Form = { name: string; date: string; venue: string; city: string; capacity: string };
type Imported = { name: string; email: string; invite_code: string };
const input = "h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-hidden focus:border-primary";
const btn = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium disabled:opacity-50";

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function CopyBtn({ text, label, children }: { text: string; label: string; children?: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  const Icon = ok ? Check : Copy;
  return (
    <button aria-label={label} onClick={() => { void navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}
      className={children ? `${btn} border border-border hover:border-primary` : "grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:text-primary"}>
      <Icon className={children ? "h-4 w-4" : "h-3.5 w-3.5"} />{children}
    </button>
  );
}

export function LumaImport() {
  const fetchEvent = useServerFn(lumaFetchEvent);
  const saveEvent = useServerFn(lumaSaveEvent);
  const importGuests = useServerFn(lumaImportGuests);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [found, setFound] = useState<{ url: string; lumaEventId: string | null; missing: string[]; note: string | null } | null>(null);
  const [form, setForm] = useState<Form>({ name: "", date: "", venue: "", city: "", capacity: "" });
  const [eventId, setEventId] = useState<string | null>(null);
  const [waitlist, setWaitlist] = useState(false);
  const [result, setResult] = useState<{ imported: Imported[]; duplicate: number; notApproved: number; noEmail: number } | null>(null);

  const read = async () => {
    setErr(null); setBusy(true);
    try {
      const r = await fetchEvent({ data: { url: link } });
      if (!r.url) { setErr(r.error); return; }
      const e = r.event;
      setFound({ url: r.url, lumaEventId: e.lumaEventId, missing: e.missing, note: r.error });
      setForm({ name: e.name ?? "", date: toLocalInput(e.startAt), venue: [e.venue, e.address].filter(Boolean).join(", "), city: e.city ?? "", capacity: e.capacity ? String(e.capacity) : "" });
      setEventId(null); setResult(null);
    } catch { setErr("Something went wrong. Try again."); } finally { setBusy(false); }
  };

  const confirm = async () => {
    if (!found || !form.name.trim()) { setErr("The event needs a name."); return; }
    setErr(null); setBusy(true);
    try {
      const cap = parseInt(form.capacity, 10);
      const r = await saveEvent({ data: { lumaUrl: found.url, lumaEventId: found.lumaEventId, name: form.name.trim(), eventDate: form.date ? new Date(form.date).toISOString() : null, venue: form.venue.trim() || null, city: form.city.trim() || null, capacity: cap > 0 ? cap : null } });
      setEventId(r.eventId);
    } catch { setErr("Could not save the event. Try again."); } finally { setBusy(false); }
  };

  const upload = async (file: File) => {
    setErr(null); setResult(null);
    if (!eventId) return;
    if (file.size > MAX_BYTES) { setErr("That file is over 2 MB."); return; }
    const rows = parseCsv(await file.text());
    if (rows.length > MAX_ROWS) { setErr(`That file has more than ${MAX_ROWS.toLocaleString()} rows.`); return; }
    const m = mapLumaRows(rows, { includeWaitlist: waitlist });
    setBusy(true);
    try {
      const r = await importGuests({ data: { eventId, guests: m.guests } });
      setResult({ imported: r.imported, duplicate: m.skipped.duplicate + r.duplicate, notApproved: m.skipped.notApproved, noEmail: m.skipped.noEmail });
    } catch { setErr("Could not import the guests. Try again."); } finally { setBusy(false); }
  };

  const linkFor = (c: string) => `${window.location.origin}/join?invite=${c}`;
  const field = (k: keyof Form, label: string, type = "text") => (
    <label className="block text-xs text-muted-foreground">{label}
      <input aria-label={label} type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={`${input} mt-1 text-foreground`} />
    </label>
  );

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Link2 className="h-4 w-4" /></span>
        <div className="min-w-0"><h2 className="font-medium">Import from Luma</h2><p className="text-xs text-muted-foreground">Bring in your event and its approved guests.</p></div>
      </div>

      <div className="flex gap-2">
        <input aria-label="Luma event link" placeholder="lu.ma/your-event" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void read(); }} className={input} />
        <button onClick={() => void read()} disabled={busy || !link.trim()} className={`${btn} shrink-0 bg-primary text-primary-foreground`}>Read event</button>
      </div>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}

      {found && (
        <div className="mt-4 space-y-3">
          {(found.note || found.missing.length > 0) && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{found.note ?? `Could not read: ${found.missing.join(", ")}. Fill these in if you know them.`}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {field("name", "Event name")}{field("date", "Date and time", "datetime-local")}
            {field("venue", "Venue")}{field("city", "City")}{field("capacity", "Capacity", "number")}
          </div>
          <button onClick={() => void confirm()} disabled={busy} className={`${btn} bg-primary text-primary-foreground`}>{eventId ? "Save changes" : "Confirm event"}</button>
          {eventId && <span className="ml-2 text-xs text-muted-foreground">Event saved as a draft.</span>}
        </div>
      )}

      {eventId && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="mb-2 text-sm font-medium">Guest list</p>
          <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={waitlist} onChange={(e) => setWaitlist(e.target.checked)} />Also import waitlist and pending guests</label>
          <label className={`${btn} cursor-pointer border border-border hover:border-primary`}>
            <Upload className="h-4 w-4" />Upload Luma guest CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          </label>
        </div>
      )}

      {result && (
        <div className="mt-4 space-y-3">
          <p className="text-sm">Imported <b>{result.imported.length}</b>. Skipped {result.duplicate + result.notApproved + result.noEmail}: {result.duplicate} duplicate, {result.notApproved} not approved, {result.noEmail} no email.</p>
          {result.imported.length > 0 && <>
            <CopyBtn label="Copy all links" text={result.imported.map((g) => `${g.name} <${g.email}>: ${linkFor(g.invite_code)}`).join("\n")}>Copy all links</CopyBtn>
            <ul className="max-h-72 divide-y divide-border overflow-auto rounded-xl border border-border">
              {result.imported.map((g) => (
                <li key={g.invite_code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium">{g.name} <span className="font-normal text-muted-foreground">{g.email}</span></p><p className="truncate text-xs text-muted-foreground">{linkFor(g.invite_code)}</p></div>
                  <CopyBtn text={linkFor(g.invite_code)} label={`Copy link for ${g.name}`} />
                </li>
              ))}
            </ul>
          </>}
        </div>
      )}
    </section>
  );
}
