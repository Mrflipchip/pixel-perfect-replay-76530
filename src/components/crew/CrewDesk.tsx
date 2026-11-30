import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Check, Clock, Copy, Eye, HandHeart, Link2, LoaderCircle, Mail, MapPin, Pencil, Plus, Send, Sparkles, Trash2, UserCheck, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { APP_NAME, displayEmailDate } from "@/lib/guest-emails";
import { displayShift, SOURCE_LABELS, STATUS_LABELS, VOLUNTEER_EMAIL_KINDS, VOLUNTEER_EMAIL_LABELS, VOLUNTEER_EMAIL_TIMING, type VolunteerEmailKind, type VolunteerSource, type VolunteerStatus } from "@/lib/volunteers";
import {
  addOwnCrowd, copyCrewMessage, deleteRole, deleteShift, draftStarterRoles, getCrewDesk, inviteFromPool, previewCrewEmails, removeCrewMember, saveCrewSettings,
  saveRole, saveShift, sendCrewEmails, updateCrewMember,
} from "@/lib/volunteers.functions";

export const crewDeskQuery = (key: string) => queryOptions({ queryKey: ["crew-desk", key], queryFn: () => getCrewDesk({ data: { key } }) });
type Desk = Extract<Awaited<ReturnType<typeof getCrewDesk>>, { setupNeeded: false }>;
type Preview = Awaited<ReturnType<typeof previewCrewEmails>>;
const TABS = [{ id: "rota", label: "Rota" }, { id: "people", label: "People" }, { id: "find", label: "Find crew" }, { id: "emails", label: "Emails" }] as const;
type Tab = typeof TABS[number]["id"];
const statusTone: Record<string, string> = { confirmed: "bg-success-soft text-success", applied: "bg-info-soft", invited: "bg-muted", declined: "bg-warning-soft text-warning" };
const local = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const iso = (value: string) => { const d = new Date(value); if (Number.isNaN(d.getTime())) throw new Error("Pick a start and end time."); return d.toISOString(); };

export function CrewDesk({ organiserKey }: { organiserKey: string }) {
  const { data } = useSuspenseQuery(crewDeskQuery(organiserKey));
  if (!organiserKey) return <Notice title="Open your private crew link" text="Crew is managed from your event's private link, the same kind you use for Guest emails. Ask for it from your event set up." />;
  if (!data.found) return <Notice title="This link is not valid" text="Check you copied the whole link." />;
  if (data.setupNeeded) return <Notice title="Crew is almost ready" text="Its database update has not been applied yet. Once it is, this page will load your roles, shifts and crew." />;
  return <Desk data={data} organiserKey={organiserKey} />;
}
function Notice({ title, text }: { title: string; text: string }) {
  return <main className="mx-auto max-w-xl p-8"><p className="text-sm text-muted-foreground">{APP_NAME} / Crew</p><h1 className="mt-2 text-xl font-semibold">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{text}</p><Button variant="outline" size="sm" className="mt-6" asChild><Link to="/dashboard">Back to your event</Link></Button></main>;
}

function Desk({ data, organiserKey }: { data: Desk; organiserKey: string }) {
  const queries = useQueryClient();
  const [tab, setTab] = useState<Tab>("rota");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const refresh = () => queries.invalidateQueries({ queryKey: ["crew-desk", organiserKey] });
  async function perform(label: string, action: () => Promise<string | void>) {
    if (busy) return;
    setBusy(label); setNotice(""); setError("");
    try { const message = await action(); await refresh(); if (message) setNotice(message); } catch (e) { setError(e instanceof Error ? e.message : "Could not complete that. Try again."); } finally { setBusy(""); }
  }
  const r = data.rota;
  const zone = data.event.timezone;
  const ctx = { data, organiserKey, busy, perform, zone };
  return <main className="mx-auto min-h-dvh max-w-6xl space-y-7 bg-background px-4 py-8 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
      <div><p className="text-sm text-muted-foreground">{APP_NAME} / Crew</p><h1 className="mt-2 text-2xl font-semibold">{data.event.name}</h1><p className="mt-2 text-sm text-muted-foreground">{displayEmailDate(data.event.event_date, zone)} · {data.event.venue || data.event.city || "Venue to be confirmed"}</p></div>
      <span className="flex items-center gap-2 rounded-md bg-info-soft px-3 py-2 text-sm"><HandHeart className="size-4" />Crew</span>
    </header>
    <section aria-label="Crew summary" className="grid gap-4 sm:grid-cols-4">
      <Stat label="Places filled" value={`${r.filled}/${r.needed}`} tone={r.full ? "good" : r.needed ? "warn" : undefined} note={r.needed ? (r.full ? "Rota full" : `${r.short} still open`) : "Add roles to start"} />
      <Stat label="Confirmed" value={r.confirmed} note={r.unassigned ? `${r.unassigned} without a shift` : "All on a shift"} />
      <Stat label="Waiting on you" value={r.waiting} note="Sign ups to confirm" />
      <Stat label="Arrived today" value={`${r.arrived}/${r.confirmed}`} note="Tapped I'm here" />
    </section>
    {(notice || error) && <p role={error ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${error ? "bg-danger-soft text-destructive" : "bg-info-soft"}`}>{error || notice}</p>}
    <div role="tablist" aria-label="Crew sections" className="grid grid-cols-4 gap-1 border-b border-border">{TABS.map(t => <Button key={t.id} role="tab" aria-selected={tab === t.id} variant="ghost" className={`rounded-none border-b-2 px-1 pb-4 pt-3 ${tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`} onClick={() => setTab(t.id)}>{t.label}{t.id === "people" && r.waiting > 0 && <span className="ml-1 rounded-md bg-info-soft px-1.5 text-xs">{r.waiting}</span>}</Button>)}</div>
    {tab === "rota" && <RotaTab {...ctx} />}
    {tab === "people" && <PeopleTab {...ctx} />}
    {tab === "find" && <FindTab {...ctx} />}
    {tab === "emails" && <EmailsTab {...ctx} />}
    <footer className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><ArrowUpRight className="size-3" />Keep this link private. It gives access to this event's crew.</footer>
  </main>;
}
type Ctx = { data: Desk; organiserKey: string; busy: string; zone: string; perform: (label: string, action: () => Promise<string | void>) => Promise<void> };

function Stat({ label, value, note, tone }: { label: string; value: string | number; note: string; tone?: "good" | "warn" | undefined }) {
  return <div className="rounded-lg border border-border bg-card p-4 shadow-card"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-2 text-2xl font-semibold ${tone === "good" ? "text-success" : tone === "warn" ? "text-primary" : ""}`}>{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div>;
}

function RotaTab({ data, organiserKey, busy, perform, zone }: Ctx) {
  const draftFn = useServerFn(draftStarterRoles);
  const roleFn = useServerFn(saveRole);
  const deleteRoleFn = useServerFn(deleteRole);
  const shiftFn = useServerFn(saveShift);
  const deleteShiftFn = useServerFn(deleteShift);
  const settingsFn = useServerFn(saveCrewSettings);
  const [role, setRole] = useState<{ id?: string; name: string; brief: string } | null>(null);
  const [shift, setShift] = useState<{ id?: string; role_id: string; starts: string; ends: string; needed: number; location: string } | null>(null);
  const [settings, setSettings] = useState(data.settings);
  const newShift = (role_id: string) => { const base = data.event.event_date ? new Date(data.event.event_date) : new Date(Date.now() + 7 * 86400000); return { role_id, starts: local(base.toISOString()), ends: local(new Date(base.getTime() + 90 * 60000).toISOString()), needed: 1, location: "" }; };
  if (!data.roles.length) return <section className="rounded-lg border border-dashed border-border p-8 text-center"><Users className="mx-auto size-8 text-muted-foreground" /><h2 className="mt-3 text-lg font-semibold">No roles yet</h2><p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Start with door, check in, greeter, setup and photos, sized for {data.event.capacity ?? "about 60"} guests. You can change everything after.</p><div className="mt-5 flex justify-center gap-2"><Button disabled={Boolean(busy)} onClick={() => void perform("draft", async () => { const res = await draftFn({ data: { key: organiserKey } }); return `${res.roles} roles and ${res.shifts} shifts added. Check the times and numbers.`; })}>{busy === "draft" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}Add starter roles</Button><Button variant="outline" onClick={() => setRole({ name: "", brief: "" })}><Plus />Add a role</Button></div>{role && <RoleDialog role={role} setRole={setRole} busy={busy} onSave={() => void perform("role", async () => { await roleFn({ data: { key: organiserKey, ...(role.id ? { id: role.id } : {}), role: { name: role.name, brief: role.brief } } }); setRole(null); return "Role saved."; })} />}</section>;
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Roles and shifts</h2><p className="mt-1 text-sm text-muted-foreground">Only confirmed crew fill a place. Times show in {zone}.</p></div><Button variant="outline" onClick={() => setRole({ name: "", brief: "" })}><Plus />Add a role</Button></div>
    {[...data.roles].sort((a, b) => a.sort - b.sort).map(ro => {
      const shifts = data.rota.shifts.filter(s => s.role_id === ro.id);
      return <article key={ro.id} className="rounded-lg border border-border bg-card p-5 shadow-card">
        <header className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-lg font-semibold">{ro.name}</h3>{ro.brief && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{ro.brief}</p>}</div><div className="flex gap-1"><Button size="sm" variant="ghost" aria-label={`Edit ${ro.name}`} onClick={() => setRole({ id: ro.id, name: ro.name, brief: ro.brief })}><Pencil /></Button><Button size="sm" variant="ghost" aria-label={`Remove ${ro.name}`} disabled={Boolean(busy)} onClick={() => { if (window.confirm(`Remove ${ro.name} and its shifts?`)) void perform("delete role", async () => { await deleteRoleFn({ data: { key: organiserKey, id: ro.id } }); return "Role removed."; }); }}><Trash2 /></Button></div></header>
        <ul className="mt-4 divide-y divide-border border-t border-border">{shifts.map(s => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0"><p className="flex items-center gap-2 text-sm font-medium"><Clock className="size-4 text-muted-foreground" />{displayShift(s, zone)}</p><p className="mt-1 text-xs text-muted-foreground">{s.location ? <><MapPin className="mr-1 inline size-3" />{s.location} · </> : null}{s.people.length ? s.people.map(p => `${p.name}${p.checkedIn ? " (here)" : ""}`).join(", ") : "Nobody yet"}</p></div>
          <div className="flex items-center gap-2"><span className={`rounded-md px-2 py-1 text-xs ${s.open ? "bg-warning-soft text-warning" : "bg-success-soft text-success"}`}>{s.filled}/{s.needed}{s.open ? ` · ${s.open} open` : " · full"}</span><Button size="sm" variant="ghost" aria-label="Edit shift" onClick={() => setShift({ id: s.id, role_id: s.role_id, starts: local(s.starts_at), ends: local(s.ends_at), needed: s.needed, location: s.location ?? "" })}><Pencil /></Button><Button size="sm" variant="ghost" aria-label="Remove shift" disabled={Boolean(busy)} onClick={() => void perform("delete shift", async () => { await deleteShiftFn({ data: { key: organiserKey, id: s.id } }); return "Shift removed."; })}><Trash2 /></Button></div>
        </li>)}{!shifts.length && <li className="py-3 text-sm text-muted-foreground">No shifts yet.</li>}</ul>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => setShift(newShift(ro.id))}><Plus />Add a shift</Button>
      </article>;
    })}
    <section aria-label="Crew brief" className="rounded-lg border border-border bg-card p-5 shadow-card">
      <h2 className="text-lg font-semibold">Crew brief</h2><p className="mt-1 text-sm text-muted-foreground">Every crew member sees this on their own page and in the shift email.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm">Contact on the day<Input className="mt-1" placeholder="Your name and phone number" value={settings.contact} maxLength={200} onChange={e => setSettings(s => ({ ...s, contact: e.target.value }))} /></label><label className="text-sm">Where crew meet<Input className="mt-1" placeholder="For example, side door on Main Street" value={settings.meeting_point} maxLength={200} onChange={e => setSettings(s => ({ ...s, meeting_point: e.target.value }))} /></label></div>
      <Button className="mt-4" size="sm" disabled={Boolean(busy)} onClick={() => void perform("settings", async () => { await settingsFn({ data: { key: organiserKey, settings: { ...settings, signup_open: data.settings.signup_open } } }); return "Brief saved."; })}><Check />Save brief</Button>
    </section>
    {role && <RoleDialog role={role} setRole={setRole} busy={busy} onSave={() => void perform("role", async () => { await roleFn({ data: { key: organiserKey, ...(role.id ? { id: role.id } : {}), role: { name: role.name, brief: role.brief } } }); setRole(null); return "Role saved."; })} />}
    <Dialog open={Boolean(shift)} onOpenChange={o => !o && setShift(null)}><DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-lg">{shift && <>
      <DialogTitle>{shift.id ? "Edit shift" : "Add a shift"}</DialogTitle><DialogDescription>Times use your device's clock.</DialogDescription>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Starts<Input type="datetime-local" className="mt-1" value={shift.starts} onChange={e => setShift({ ...shift, starts: e.target.value })} /></label><label className="text-sm">Ends<Input type="datetime-local" className="mt-1" value={shift.ends} onChange={e => setShift({ ...shift, ends: e.target.value })} /></label><label className="text-sm">People needed<Input type="number" min={1} max={50} className="mt-1" value={shift.needed} onChange={e => setShift({ ...shift, needed: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })} /></label><label className="text-sm">Where (optional)<Input className="mt-1" maxLength={200} value={shift.location} onChange={e => setShift({ ...shift, location: e.target.value })} /></label></div>
      <DialogFooter><Button variant="outline" onClick={() => setShift(null)}>Cancel</Button><Button disabled={Boolean(busy)} onClick={() => void perform("shift", async () => { await shiftFn({ data: { key: organiserKey, ...(shift.id ? { id: shift.id } : {}), shift: { role_id: shift.role_id, starts_at: iso(shift.starts), ends_at: iso(shift.ends), needed: shift.needed, location: shift.location } } }); setShift(null); return "Shift saved."; })}><Check />Save shift</Button></DialogFooter>
    </>}</DialogContent></Dialog>
  </section>;
}
function RoleDialog({ role, setRole, busy, onSave }: { role: { id?: string; name: string; brief: string }; setRole: (r: { id?: string; name: string; brief: string } | null) => void; busy: string; onSave: () => void }) {
  return <Dialog open onOpenChange={o => !o && setRole(null)}><DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-lg">
    <DialogTitle>{role.id ? "Edit role" : "Add a role"}</DialogTitle><DialogDescription>The brief tells crew what they will do.</DialogDescription>
    <label className="text-sm">Role name<Input className="mt-1" maxLength={60} placeholder="For example, Check in" value={role.name} onChange={e => setRole({ ...role, name: e.target.value })} /></label>
    <label className="text-sm">What they will do<Textarea className="mt-1" maxLength={600} rows={4} value={role.brief} onChange={e => setRole({ ...role, brief: e.target.value })} /></label>
    <DialogFooter><Button variant="outline" onClick={() => setRole(null)}>Cancel</Button><Button disabled={Boolean(busy) || !role.name.trim()} onClick={onSave}><Check />Save role</Button></DialogFooter>
  </DialogContent></Dialog>;
}

function PeopleTab({ data, organiserKey, busy, perform, zone }: Ctx) {
  const updateFn = useServerFn(updateCrewMember);
  const removeFn = useServerFn(removeCrewMember);
  const copyFn = useServerFn(copyCrewMessage);
  const [filter, setFilter] = useState<"all" | VolunteerStatus>("all");
  const rows = data.crew.filter(c => filter === "all" || c.status === filter);
  const roleName = (id: string | null) => data.roles.find(r => r.id === id)?.name;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">People</h2><p className="mt-1 text-sm text-muted-foreground">Confirm sign ups and put each person on a shift.</p></div><div className="flex flex-wrap gap-1">{(["all", "applied", "invited", "confirmed", "declined"] as const).map(f => <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>{f === "all" ? "All" : STATUS_LABELS[f]}</Button>)}</div></div>
    <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-card text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Person</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Shift</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead><tbody className="divide-y divide-border">{rows.map(c => <tr key={c.id} className="align-top hover:bg-muted/50">
      <td className="px-4 py-4"><p className="font-medium">{c.name}</p><p className="mt-1 text-xs text-muted-foreground">{c.email}</p><p className="mt-1 text-xs text-muted-foreground">{SOURCE_LABELS[c.source as VolunteerSource] ?? c.source}{roleName(c.preferred_role_id) ? ` · wants ${roleName(c.preferred_role_id)}` : ""}</p>{c.availability && <p className="mt-1 max-w-xs text-xs">“{c.availability}”</p>}</td>
      <td className="px-4 py-4"><span className={`rounded-md px-2 py-1 text-xs ${statusTone[c.status] ?? "bg-muted"}`}>{STATUS_LABELS[c.status as VolunteerStatus] ?? c.status}</span>{c.checked_in_at && <p className="mt-2 flex items-center gap-1 text-xs text-success"><UserCheck className="size-3" />Here</p>}</td>
      <td className="px-4 py-4">{c.status === "declined" ? <span className="text-xs text-muted-foreground">None</span> : <select aria-label={`Shift for ${c.name}`} className="h-9 w-56 rounded-md border border-input bg-background px-2 text-sm" disabled={Boolean(busy)} value={c.shift_id ?? ""} onChange={e => void perform("assign", async () => { await updateFn({ data: { key: organiserKey, id: c.id, shift_id: e.target.value || null } }); return `${c.name}'s shift saved.`; })}><option value="">No shift yet</option>{data.rota.shifts.map(s => <option key={s.id} value={s.id}>{s.role} · {displayShift(s, zone)} ({s.filled}/{s.needed})</option>)}</select>}</td>
      <td className="px-4 py-4"><div className="flex flex-wrap gap-1">
        {(c.status === "applied" || c.status === "invited" || c.status === "declined") && <Button size="sm" disabled={Boolean(busy)} onClick={() => void perform("confirm", async () => { await updateFn({ data: { key: organiserKey, id: c.id, status: "confirmed" } }); return `${c.name} is confirmed.`; })}><Check />Confirm</Button>}
        {c.status !== "declined" && <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void perform("decline", async () => { await updateFn({ data: { key: organiserKey, id: c.id, status: "declined" } }); return `${c.name} marked as not needed.`; })}><X />{c.status === "confirmed" ? "Release" : "Decline"}</Button>}
        <Button size="sm" variant="ghost" aria-label={`Copy crew page link for ${c.name}`} disabled={Boolean(busy)} onClick={() => void perform("copy", async () => { await navigator.clipboard.writeText(c.link); return "Crew page link copied."; })}><Link2 /></Button>
        <Button size="sm" variant="ghost" aria-label={`Copy message for ${c.name}`} disabled={Boolean(busy)} onClick={() => void perform("copy message", async () => { const kind: VolunteerEmailKind = c.status === "invited" ? "invite" : c.status === "confirmed" ? (c.shift_id ? "shift" : "accepted") : "declined"; const m = await copyFn({ data: { key: organiserKey, id: c.id, kind } }); await navigator.clipboard.writeText(`${m.subject}\n\n${m.body}`); return "Message copied. Paste it into your own email or WhatsApp."; })}><Copy /></Button>
        <Button size="sm" variant="ghost" aria-label={`Remove ${c.name}`} disabled={Boolean(busy)} onClick={() => { if (window.confirm(`Remove ${c.name} from the crew?`)) void perform("remove", async () => { await removeFn({ data: { key: organiserKey, id: c.id } }); return `${c.name} removed.`; }); }}><Trash2 /></Button>
      </div></td>
    </tr>)}</tbody></table>{!rows.length && <p className="p-8 text-center text-muted-foreground">{data.crew.length ? "Nobody with this status." : "No crew yet. Add people you know from Find crew."}</p>}</div>
  </section>;
}

function FindTab({ data, organiserKey, busy, perform }: Ctx) {
  const addFn = useServerFn(addOwnCrowd);
  const settingsFn = useServerFn(saveCrewSettings);
  const poolFn = useServerFn(inviteFromPool);
  const [people, setPeople] = useState("");
  const [roleId, setRoleId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const copy = (text: string, done: string) => void perform("copy", async () => { await navigator.clipboard.writeText(text); return done; });
  return <section className="space-y-6">
    <Block step="1" title="Your own crowd first" text="Past guests, friends and contacts. One person per line, like: Sam Lee, sam@email.com">
      <Textarea rows={5} value={people} onChange={e => setPeople(e.target.value)} placeholder={"Sam Lee, sam@email.com\nAda Obi, ada@email.com"} />
      <div className="mt-3 flex flex-wrap items-center gap-2"><select aria-label="Role to ask them for" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={roleId} onChange={e => setRoleId(e.target.value)}><option value="">Any role</option>{data.roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select><Button disabled={Boolean(busy) || !people.trim()} onClick={() => void perform("add", async () => { const res = await addFn({ data: { key: organiserKey, text: people, role_id: roleId || null } }); setPeople(""); return `${res.added} added as invited${res.alreadyOn ? `, ${res.alreadyOn} already on the list` : ""}${res.invalid.length ? `, ${res.invalid.length} lines skipped` : ""}. Send their invite from Emails, or copy it from People.`; })}><Plus />Add to crew</Button></div>
    </Block>
    <Block step="2" title="Crew pool" text="People who helped at other events in your city and asked to hear about more. Their email stays hidden until they say yes.">
      {data.pool.length ? <><ul className="divide-y divide-border">{data.pool.map(p => <li key={p.id} className="flex items-center justify-between gap-3 py-3"><label className="flex min-w-0 items-center gap-3 text-sm"><input type="checkbox" checked={picked.includes(p.id)} onChange={e => setPicked(x => e.target.checked ? [...x, p.id] : x.filter(i => i !== p.id))} /><span><span className="font-medium">{p.firstName}</span><span className="ml-2 text-xs text-muted-foreground">{p.roles.join(", ") || "Any role"} · {p.shifts_done} {p.shifts_done === 1 ? "shift" : "shifts"} done</span></span></label></li>)}</ul><Button className="mt-3" disabled={Boolean(busy) || !picked.length} onClick={() => void perform("pool", async () => { const res = await poolFn({ data: { key: organiserKey, ids: picked } }); setPicked([]); return `${res.added} invited from the pool. Send their invite from Emails.`; })}><Send />Invite {picked.length || ""} from the pool</Button></> : <p className="text-sm text-muted-foreground">Nobody in the pool for {data.event.city || "your city"} yet. It grows as crew finish shifts at Ripple events.</p>}
    </Block>
    <Block step="3" title="City clubs and groups" text={`The best matches for your roles${data.event.city ? ` in ${data.event.city}` : ""}. Copy the note and send it from your own inbox.`}>
      {data.clubs.length ? <ul className="grid gap-3 sm:grid-cols-2">{data.clubs.map(c => <li key={c.id} className="rounded-lg border border-border p-4"><div className="flex items-start justify-between gap-2"><h4 className="font-medium">{c.name}</h4>{c.is_sample && <span className="rounded-md border border-border px-2 py-0.5 text-xs">Sample</span>}</div><p className="mt-1 text-xs text-muted-foreground">{c.focus} · {c.size_band}</p><p className="mt-1 text-xs text-muted-foreground">Best time to ask: {c.best_time} · Ask the {c.contact_label.toLowerCase()}</p><Button size="sm" variant="outline" className="mt-3" onClick={() => copy(c.note, `Note for ${c.name} copied.`)}><Copy />Copy note</Button></li>)}</ul> : <p className="text-sm text-muted-foreground">No list for {data.event.city || "this city"} yet.</p>}
    </Block>
    <Block step="4" title="Your crew sign up page" text="Share it anywhere you like. People pick a role and you confirm each one.">
      <div className="flex flex-wrap items-center gap-3"><Switch id="signup-open" checked={data.settings.signup_open} disabled={Boolean(busy)} onCheckedChange={open => void perform("signup", async () => { await settingsFn({ data: { key: organiserKey, settings: { contact: data.settings.contact, meeting_point: data.settings.meeting_point, signup_open: open } } }); return open ? "Sign up page is open." : "Sign up page is closed."; })} /><label htmlFor="signup-open" className="text-sm font-medium">{data.settings.signup_open ? "Open for sign ups" : "Closed"}</label></div>
      <p className="mt-3 break-all rounded-md bg-muted px-3 py-2 font-mono text-xs">{data.signup.link}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => copy(data.signup.link, "Sign up link copied.")}><Link2 />Copy link</Button><Button size="sm" variant="outline" onClick={() => copy(data.signup.post, "Post copied.")}><Copy />Copy post</Button><Button size="sm" variant="ghost" asChild><a href={data.signup.link} target="_blank" rel="noopener noreferrer"><Eye />Preview page</a></Button></div>
      <p className="mt-3 whitespace-pre-wrap rounded-md border border-border p-3 text-sm">{data.signup.post}</p>
    </Block>
  </section>;
}
function Block({ step, title, text, children }: { step: string; title: string; text: string; children: React.ReactNode }) {
  return <article className="rounded-lg border border-border bg-card p-5 shadow-card"><div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-md border border-border text-xs font-semibold text-primary">{step}</span><div className="min-w-0 flex-1"><h3 className="text-lg font-semibold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{text}</p><div className="mt-4">{children}</div></div></div></article>;
}

function EmailsTab({ data, organiserKey, busy, perform, zone }: Ctx) {
  const previewFn = useServerFn(previewCrewEmails);
  const sendFn = useServerFn(sendCrewEmails);
  const [kind, setKind] = useState<VolunteerEmailKind>("invite");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirm, setConfirm] = useState(false);
  const ready = data.crew.filter(c => !c.emails[kind].skip);
  return <section className="space-y-5">
    <div className="rounded-lg border border-border bg-card p-5 shadow-card"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-start gap-3"><span className="rounded-lg bg-accent p-3 text-primary"><Mail className="size-5" /></span><div><h2 className="text-lg font-semibold">Crew emails</h2><p className="mt-1 text-sm text-muted-foreground">{data.connection ? `Sent from ${data.connection.from_address}. Replies land in your inbox.` : "Connect your inbox on the Guest emails page to send from your own address. You can still copy each message from People."}</p></div></div>{!data.connection && <Button variant="outline" asChild><Link to="/emails" search={{ key: organiserKey }}><Mail />Connect inbox</Link></Button>}</div></div>
    <div role="tablist" aria-label="Crew email kind" className="flex flex-wrap gap-1">{VOLUNTEER_EMAIL_KINDS.map(k => <Button key={k} role="tab" aria-selected={kind === k} size="sm" variant={kind === k ? "default" : "outline"} onClick={() => { setKind(k); setPreview(null); }}>{VOLUNTEER_EMAIL_LABELS[k]}</Button>)}</div>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="text-xl font-semibold">{VOLUNTEER_EMAIL_LABELS[kind]}</h3><p className="mt-1 text-sm text-muted-foreground">{VOLUNTEER_EMAIL_TIMING[kind]}</p>{kind === "shift" && <p className="mt-2 text-sm">{data.shiftEmailOn ? `Suggested: ${displayEmailDate(data.shiftEmailOn, zone)}` : "Set the event date to get a suggested day"}</p>}</div><div><p className="text-2xl font-semibold text-primary">{ready.length}</p><p className="text-xs text-muted-foreground">Ready to send</p></div></div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={Boolean(busy)} onClick={() => void perform("preview", async () => { const res = await previewFn({ data: { key: organiserKey, kind } }); setPreview(res); return `${res.emails.length} previews. Nothing was sent.`; })}>{busy === "preview" ? <LoaderCircle className="animate-spin" /> : <Eye />}Preview emails</Button><Button disabled={!data.connection || !ready.length || Boolean(busy)} onClick={() => setConfirm(true)}><Send />Send to {ready.length}</Button></div>
    <ul className="divide-y divide-border rounded-lg border border-border">{data.crew.map(c => <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><p className="text-sm font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.email}</p></div><span className={`rounded-md px-2 py-1 text-xs ${c.emails[kind].skip ? "bg-warning-soft text-warning" : "bg-success-soft text-success"}`}>{c.emails[kind].last === "sent" ? "Sent" : c.emails[kind].skip ?? "Ready"}</span></li>)}{!data.crew.length && <li className="p-6 text-center text-sm text-muted-foreground">No crew yet.</li>}</ul>
    {preview && <div className="space-y-3">{preview.emails.filter(e => !e.skip).map(e => <article key={e.id} className="rounded-lg border border-border bg-card p-5 shadow-card"><p className="text-xs text-muted-foreground">To {e.name} · {e.email} · Preview only</p><h4 className="mt-2 font-semibold">{e.subject}</h4><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{e.body_text}</p></article>)}{!preview.emails.some(e => !e.skip) && <p className="text-sm text-muted-foreground">Nobody is ready for this email yet.</p>}</div>}
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-lg"><DialogTitle>Send {VOLUNTEER_EMAIL_LABELS[kind].toLowerCase()} emails?</DialogTitle><DialogDescription>{ready.length} people will get an email from {data.connection?.from_address}. This sends now. Each person gets each email once.</DialogDescription><DialogFooter><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button disabled={Boolean(busy)} onClick={() => { setConfirm(false); void perform("send", async () => { const res = await sendFn({ data: { key: organiserKey, kind } }); return `${res.sent} sent, ${res.skipped} skipped, ${res.failed} failed.`; }); }}><Check />Confirm and send</Button></DialogFooter></DialogContent></Dialog>
  </section>;
}
