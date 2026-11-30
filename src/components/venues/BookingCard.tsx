import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABELS, STATUSES, venuePatchSchema, type EventVenue, type VenuePatch, type VenueStatus } from "@/lib/venues";

const tones: Record<VenueStatus, string> = { shortlisted: "bg-background surface", enquired: "bg-muted", holding: "bg-muted", booked: "bg-foreground text-background", dropped: "bg-muted text-muted-foreground" };
export function BookingCard({ row, onSave, onRemove, bare = false }: { row: EventVenue; onSave: (patch: VenuePatch) => Promise<void>; onRemove: () => Promise<void>; bare?: boolean }) {
  const [draft, setDraft] = useState({ contact_name: row.contact_name ?? "", contact_email: row.contact_email ?? "", deposit_due: row.deposit_due ?? "", confirmed_capacity: row.confirmed_capacity === null ? "" : String(row.confirmed_capacity), quoted_min_spend_usd: row.quoted_min_spend_usd === null ? "" : String(row.quoted_min_spend_usd), notes: row.notes ?? "" });
  const [status, setStatus] = useState(row.status as VenueStatus);
  useEffect(() => setStatus(row.status as VenueStatus), [row.status]);
  const [pending, setPending] = useState(0);
  const [notice, setNotice] = useState("");
  async function save(patch: VenuePatch) {
    const valid = venuePatchSchema.safeParse(patch);
    if (!valid.success) { setNotice(valid.error.issues[0]?.message ?? "Check the venue details."); return; }
    setPending(n => n + 1); setNotice("");
    try { await onSave(valid.data); setNotice("Saved"); } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save. Try again."); }
    finally { setPending(n => n - 1); }
  }
  const field = (name: keyof typeof draft, label: string, type = "text") => <label className="block space-y-1.5 text-xs"><span className="text-muted-foreground">{label}</span><Input className="bg-background" type={type} min={type === "number" ? 0 : undefined} maxLength={name === "contact_email" ? 254 : 160} aria-label={`${label} for ${row.venue.name}`} value={draft[name]} onChange={e => setDraft(d => ({ ...d, [name]: e.target.value }))} onBlur={() => {
    const value = draft[name];
    const patch = name === "confirmed_capacity" || name === "quoted_min_spend_usd" ? { [name]: value === "" ? null : Number(value) } : { [name]: value || null };
    void save(patch);
  }} /></label>;
  return <article className={bare ? "rounded-lg border p-4" : "rounded-xl bg-background p-5 surface"} aria-label={`Booking for ${row.venue.name}`}>
    <header className="mb-5 flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold">{row.venue.name}</h3><p className="mt-1 text-xs text-muted-foreground">{row.venue.area}{row.venue.is_sample ? " · Sample" : ""}</p></div><Button variant="ghost" size="icon" title="Remove from event" aria-label={`Remove ${row.venue.name} from event`} disabled={pending > 0} onClick={() => { if (!window.confirm(`Remove ${row.venue.name} from this event?`)) return; setPending(n => n + 1); void onRemove().catch(error => setNotice(error instanceof Error ? error.message : "Could not remove the venue.")).finally(() => setPending(n => n - 1)); }}><Trash2 /></Button></header>
    <Select value={status} disabled={pending > 0} onValueChange={value => { const valid = venuePatchSchema.safeParse({ status: value }); if (!valid.success || !valid.data.status) return; const previous = status; setStatus(valid.data.status); setPending(n => n + 1); void onSave({ status: valid.data.status }).then(() => setNotice("Saved")).catch(error => { setStatus(previous); setNotice(error instanceof Error ? error.message : "Could not save status."); }).finally(() => setPending(n => n - 1)); }}><SelectTrigger className={`mb-5 w-full ${tones[status]}`} aria-label={`Status for ${row.venue.name}`}><SelectValue /></SelectTrigger><SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}</SelectContent></Select>
    <div className="grid gap-4 sm:grid-cols-2">{field("contact_name", "Contact name")}{field("contact_email", "Contact email", "email")}{field("deposit_due", "Deposit due", "date")}{field("confirmed_capacity", "Confirmed capacity", "number")}{field("quoted_min_spend_usd", "Quoted minimum spend, USD", "number")}</div>
    <label className="mt-4 block space-y-1.5 text-xs"><span className="text-muted-foreground">Notes</span><Textarea className="bg-background" aria-label={`Notes for ${row.venue.name}`} maxLength={5000} value={draft.notes} onChange={e => setDraft(d => ({ ...d, notes: e.target.value }))} onBlur={() => void save({ notes: draft.notes || null })} /></label>
    <p role="status" className="mt-3 min-h-4 text-xs text-muted-foreground">{pending > 0 ? "Saving…" : notice}</p>
  </article>;
}