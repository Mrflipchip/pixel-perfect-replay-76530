import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock, HandHeart, LoaderCircle, MapPin, Phone, UserCheck, Users, X } from "lucide-react";
import { displayEmailDate } from "@/lib/guest-emails";
import { arriveBy, displayShift, displayTime, PERK } from "@/lib/volunteers";
import { answerCrewInvite, crewCheckIn, getShiftPage, setPoolChoice } from "@/lib/volunteers.functions";

export const crewShiftQuery = (t: string) => queryOptions({ queryKey: ["crew-shift", t], queryFn: () => getShiftPage({ data: { t } }) });

export function CrewShift({ token }: { token: string }) {
  const { data } = useSuspenseQuery(crewShiftQuery(token));
  const queries = useQueryClient();
  const answerFn = useServerFn(answerCrewInvite);
  const checkInFn = useServerFn(crewCheckIn);
  const poolFn = useServerFn(setPoolChoice);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [pick, setPick] = useState("");
  if (!data.found) return <Shell><h1 className="text-xl font-semibold">This crew page is not available</h1><p className="mt-2 text-sm text-muted-foreground">Check you opened the whole link from your email, or ask the organiser.</p></Shell>;
  async function act(label: string, action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(label); setError("");
    try { await action(); await queries.invalidateQueries({ queryKey: ["crew-shift", token] }); } catch (e) { setError(e instanceof Error ? e.message : "Could not save that. Try again."); } finally { setBusy(""); }
  }
  const { me, event, role, shift, team, choices } = data;
  const zone = event.timezone;
  return <Shell>
    <p className="flex items-center gap-2 text-sm text-muted-foreground"><HandHeart className="size-4" />Your crew page</p>
    <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.03em]">Hi {me.firstName}</h1>
    <p className="mt-1 text-sm text-muted-foreground">{event.name} · {displayEmailDate(event.event_date, zone)}</p>
    {error && <p role="alert" className="mt-4 rounded-md bg-background surface px-4 py-3 text-sm text-destructive">{error}</p>}

    {me.status === "invited" && <section className="mt-6 rounded-xl bg-background p-5 surface">
      <h2 className="text-lg font-semibold">Can you help out?</h2><p className="mt-1 text-sm text-muted-foreground">{PERK}.</p>
      {choices.length > 0 && <fieldset className="mt-4 space-y-2"><legend className="text-sm font-medium">Pick a shift</legend>{choices.map(c => <label key={c.id} className={`flex cursor-pointer gap-3 rounded-xl p-3 text-sm ${pick === c.id ? "bg-background shadow-[0_0_0_1.5px_var(--foreground)]" : "bg-background surface"}`}><input type="radio" className="accent-foreground" name="shift" checked={pick === c.id} onChange={() => setPick(c.id)} /><span><span className="font-medium">{c.role}</span><span className="block text-muted-foreground">{displayShift(c, zone)}</span></span></label>)}<label className={`flex cursor-pointer gap-3 rounded-xl p-3 text-sm ${pick === "" ? "bg-background shadow-[0_0_0_1.5px_var(--foreground)]" : "bg-background surface"}`}><input type="radio" className="accent-foreground" name="shift" checked={pick === ""} onChange={() => setPick("")} />Let the organiser choose</label></fieldset>}
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="rim flex h-10 items-center gap-2 px-4 text-sm disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void act("yes", () => answerFn({ data: { t: token, answer: "yes", shift_id: pick || null } }))}>{busy === "yes" ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}Yes, I'm in</button><button type="button" className="rim-pale flex h-10 items-center gap-2 px-4 text-sm disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void act("no", () => answerFn({ data: { t: token, answer: "no", shift_id: null } }))}><X className="size-4" />Not this time</button></div>
    </section>}
    {me.status === "applied" && <p className="mt-6 rounded-lg bg-muted p-5 text-sm">Thanks for signing up{role ? ` for ${role.name}` : ""}. The organiser will confirm your place by email.</p>}
    {me.status === "declined" && <p className="mt-6 rounded-lg bg-muted p-5 text-sm">You're not on the crew for this one. Thank you for offering.</p>}

    {me.status === "confirmed" && <>
      <section className="mt-6 rounded-xl bg-background p-5 surface">
        <p className="text-sm text-foreground">You're on the crew</p>
        <h2 className="mt-1 text-xl font-semibold">{role?.name ?? "Crew"}</h2>
        {shift ? <ul className="mt-4 space-y-3 text-sm">
          <li className="flex gap-3"><Clock className="mt-0.5 size-4 text-muted-foreground" /><span>{displayShift(shift, zone)}<span className="block font-medium">Arrive by {displayTime(arriveBy(shift), zone)}</span></span></li>
          {(event.meeting_point || shift.location || event.venue) && <li className="flex gap-3"><MapPin className="mt-0.5 size-4 text-muted-foreground" /><span>{event.meeting_point || shift.location || event.venue}{event.meeting_point && event.venue ? <span className="block text-muted-foreground">{event.venue}</span> : null}</span></li>}
          <li className="flex gap-3"><Phone className="mt-0.5 size-4 text-muted-foreground" /><span>On the day, ask for {event.contact}</span></li>
          {team.length > 0 && <li className="flex gap-3"><Users className="mt-0.5 size-4 text-muted-foreground" /><span>With {team.join(", ")}</span></li>}
        </ul> : <p className="mt-3 text-sm text-muted-foreground">The organiser will add your shift time soon. Check back here or watch your inbox.</p>}
        {role?.brief && <div className="mt-5 border-t pt-4"><h3 className="text-sm font-medium">What you'll do</h3><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{role.brief}</p></div>}
      </section>
      <section className="mt-4 rounded-xl bg-background p-5 surface">
        {me.checked_in_at ? <p className="flex items-center gap-2 font-medium text-foreground"><UserCheck className="size-5" />You're checked in at {displayTime(me.checked_in_at, zone)}. Thank you!</p>
          : data.canCheckIn ? <><h2 className="text-lg font-semibold">Arrived?</h2><p className="mt-1 text-sm text-muted-foreground">Tap so the organiser knows you're here.</p><button type="button" className="rim flex mt-3 h-11 items-center gap-2 px-4 text-sm disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void act("here", () => checkInFn({ data: { t: token } }))}>{busy === "here" ? <LoaderCircle className="size-4 animate-spin" /> : <UserCheck className="size-4" />}I'm here</button></>
          : <p className="text-sm text-muted-foreground">On the day, open this page and tap I'm here when you arrive. It opens 3 hours before your shift.</p>}
      </section>
      {data.canJoinPool && <section className="mt-4 rounded-xl bg-background p-5 surface">
        <h2 className="text-lg font-semibold">Help at more events?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Join the crew pool and organisers{event.city ? ` in ${event.city}` : ""} may email you about crew roles. You can leave at any time.</p>
        {me.inPool ? <div className="mt-3 flex flex-wrap items-center gap-3"><span className="flex items-center gap-1 text-sm text-foreground"><Check className="size-4" />You're in the pool</span><button type="button" className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void act("leave", () => poolFn({ data: { t: token, join: false } }))}>Leave the pool</button></div>
          : <button type="button" className="rim-pale mt-3 flex h-10 items-center gap-2 px-4 text-sm disabled:opacity-50" disabled={Boolean(busy)} onClick={() => void act("join", () => poolFn({ data: { t: token, join: true } }))}>{busy === "join" ? <LoaderCircle className="size-4 animate-spin" /> : <HandHeart className="size-4" />}Join the crew pool</button>}
      </section>}
    </>}
    <p className="mt-8 text-xs text-muted-foreground">This page is just for you. Please don't share the link.</p>
  </Shell>;
}
function Shell({ children }: { children: React.ReactNode }) {
  return <main className="quiet min-h-dvh bg-card text-foreground"><div className="mx-auto max-w-xl px-4 py-10 sm:px-6">{children}</div></main>;
}
