import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock, HandHeart, LoaderCircle, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { displayEmailDate } from "@/lib/guest-emails";
import { displayShift, PERK } from "@/lib/volunteers";
import { getCrewSignup, submitCrewSignup } from "@/lib/volunteers.functions";

export const crewSignupQuery = (code: string) => queryOptions({ queryKey: ["crew-signup", code], queryFn: () => getCrewSignup({ data: { code } }) });

export function CrewSignup({ code }: { code: string }) {
  const { data } = useSuspenseQuery(crewSignupQuery(code));
  const submitFn = useServerFn(submitCrewSignup);
  const [form, setForm] = useState({ name: "", email: "", role_id: "", availability: "", pool_opt_in: false, website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<string | null | false>(false);
  if (!data.found) return <Shell><h1 className="text-xl font-semibold">This page is not available</h1><p className="mt-2 text-sm text-muted-foreground">Check you have the whole link, or ask the organiser for a new one.</p></Shell>;
  const { event, roles, open } = data;
  const header = <><p className="flex items-center gap-2 text-sm text-muted-foreground"><HandHeart className="size-4" />Crew wanted</p><h1 className="mt-2 text-[26px] font-semibold tracking-[-0.03em]">{event.name}</h1><p className="mt-2 text-sm text-muted-foreground">{displayEmailDate(event.event_date, event.timezone)}{event.venue || event.city ? ` · ${event.venue || event.city}` : ""}</p></>;
  if (done !== false) return <Shell>{header}<div className="mt-6 rounded-lg bg-background surface p-5"><p className="flex items-center gap-2 font-semibold text-foreground"><Check className="size-4" />Thanks, your details are in</p><p className="mt-2 text-sm">The organiser will confirm your place by email. {done ? "You can check your role and shift on your own crew page." : ""}</p>{done && <a href={done} className="rim mt-4 inline-flex h-9 items-center px-3.5 text-sm">Open my crew page</a>}</div></Shell>;
  if (!open || !roles.length) return <Shell>{header}<p className="mt-6 rounded-lg bg-muted p-5 text-sm">{open ? "Every crew place is taken for now. Thank you for offering." : "Crew sign up is closed for this event."}</p></Shell>;
  async function submit() {
    if (busy) return;
    setBusy(true); setError("");
    try { const res = await submitFn({ data: { code, name: form.name, email: form.email, role_id: form.role_id || null, availability: form.availability, pool_opt_in: form.pool_opt_in, website: form.website } }); setDone(res.link); }
    catch (e) { setError(e instanceof Error && !e.message.startsWith("[") ? e.message : "Check your name and email, then try again."); }
    finally { setBusy(false); }
  }
  return <Shell>
    {header}
    <p className="mt-4 rounded-md bg-muted px-4 py-3 text-sm">{PERK}. Pick a role below and the organiser will confirm your place.</p>
    <form className="mt-6 space-y-5" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <fieldset className="space-y-2"><legend className="text-sm font-medium">Which role would you like?</legend>
        {roles.map(r => <label key={r.id} className={`flex cursor-pointer gap-3 rounded-xl p-4 ${form.role_id === r.id ? "bg-background shadow-[0_0_0_1.5px_var(--foreground)]" : "bg-background surface"}`}><input type="radio" name="role" className="mt-1 accent-foreground" checked={form.role_id === r.id} onChange={() => setForm(f => ({ ...f, role_id: r.id }))} /><span className="min-w-0"><span className="font-medium">{r.name}</span><span className="ml-2 text-xs text-muted-foreground">{r.open} {r.open === 1 ? "place" : "places"} left</span>{r.brief && <span className="mt-1 block text-sm text-muted-foreground">{r.brief}</span>}{r.shifts.filter(s => s.open).map(s => <span key={s.starts_at} className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3" />{displayShift(s, event.timezone)}</span>)}</span></label>)}
        <label className={`flex cursor-pointer gap-3 rounded-xl p-4 ${form.role_id === "" ? "bg-background shadow-[0_0_0_1.5px_var(--foreground)]" : "bg-background surface"}`}><input type="radio" className="accent-foreground" name="role" checked={form.role_id === ""} onChange={() => setForm(f => ({ ...f, role_id: "" }))} /><span className="font-medium">Happy to do anything</span></label>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Your name<Input required className="mt-1 bg-background" maxLength={100} autoComplete="name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label><label className="text-sm">Email<Input required type="email" className="mt-1 bg-background" maxLength={254} autoComplete="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></label></div>
      <label className="block text-sm">Anything the organiser should know? (optional)<Textarea className="mt-1 bg-background" rows={3} maxLength={300} placeholder="For example, I can only stay until 8pm" value={form.availability} onChange={e => setForm(f => ({ ...f, availability: e.target.value }))} /></label>
      <label className="hidden" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} /></label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 accent-foreground" checked={form.pool_opt_in} onChange={e => setForm(f => ({ ...f, pool_opt_in: e.target.checked }))} /><span>Tell me about crew roles at other events{event.city ? ` in ${event.city}` : ""}. Organisers there may email me. I can leave at any time.</span></label>
      {error && <p role="alert" className="rounded-md bg-background surface px-4 py-3 text-sm text-destructive">{error}</p>}
      <button type="submit" className="rim flex h-11 w-full items-center justify-center gap-2 px-5 text-sm disabled:opacity-50 sm:w-auto" disabled={busy || !form.name.trim() || !form.email.trim()}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}Send my details</button>
      <p className="text-xs text-muted-foreground">Only the organiser of this event sees your details.</p>
    </form>
    {event.venue && <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3" />{event.venue}</p>}
  </Shell>;
}
function Shell({ children }: { children: React.ReactNode }) {
  return <main className="quiet min-h-dvh bg-card text-foreground"><div className="mx-auto max-w-xl px-4 py-10 sm:px-6">{children}</div></main>;
}
