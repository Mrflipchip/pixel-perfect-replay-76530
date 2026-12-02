import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LayoutPicker } from "./LayoutChoice";
import type { HomeLayout } from "@/lib/home-layout";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Check, ChevronsUpDown, LogOut, Plus, Settings, UserPlus, UserRound, X } from "lucide-react";
import { type Event } from "@/lib/event";
import {
  EVENT_KINDS, EVENT_SIZES, NOTIFY_OPTIONS, SAMPLE_CONNECTIONS, homeLeads, initialsOf,
  type Connection, type NotifyId, type Organiser,
} from "@/lib/event-home";
import { Switch } from "@/components/ui/switch";
import type { LiveConnection } from "@/lib/home-live";
import { EASE_OUT, Segmented } from "./parts";
import { cn } from "@/lib/utils";
import type { EventColour } from "@/lib/event-colour";
import { EventColourPicker } from "./EventColourPicker";

type Notify = (t: string, undo?: () => void) => void;
export type AccountPage = "profile" | "settings";

function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full rim font-medium", size === "lg" ? "size-14 text-base" : "size-8 text-[11px]")}>
      {initialsOf(name)}
    </span>
  );
}

/**
 * The organiser's name with an arrow, small, in the bottom left corner (top of the page on phones), the way Notion does it.
 * Only the name shows, never the email. Profile, settings and their events open from the menu above it.
 */
export function AccountMenu({ name, org, eventName, dark, eventsHref, newEventHref, onOpen, onDone, className, textClassName, side = "top" }: {
  name: string; org: string; eventName: string; dark: boolean; eventsHref: string | null; newEventHref: string | null;
  onOpen: (p: AccountPage) => void; onDone: Notify; className?: string; textClassName?: string | undefined; side?: "top" | "bottom";
}) {
  const [open, setOpen] = useState(false);
  const item = "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-muted";
  const icon = "size-4 shrink-0 text-muted-foreground";
  const go = (p: AccountPage) => { setOpen(false); onOpen(p); };
  const note = (t: string) => { setOpen(false); onDone(t); };
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button aria-label={`${name}, open account menu`} title={name} className={cn("flex max-w-[13rem] items-center gap-2 rounded-md px-1.5 py-1 text-[13px] font-medium hover:bg-muted data-[state=open]:bg-muted", className)}>
          <span className="flex size-5 shrink-0 items-center justify-center rounded rim text-[10px] font-semibold">{initialsOf(name).slice(0, 1)}</span>
          <span className={cn("min-w-0 truncate", textClassName)}>{name}</span>
          <ChevronsUpDown className={cn("size-3.5 shrink-0 text-muted-foreground", textClassName)} />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content side={side} align="start" sideOffset={6} className={cn("quiet z-50 w-64 rounded-lg border bg-background p-1.5 text-foreground shadow-lg", dark && "dim")}>
          <div className="flex items-center gap-2.5 px-2.5 pb-2 pt-1.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md rim text-[12px] font-semibold">{initialsOf(name).slice(0, 1)}</span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{name}</span>
              <span className="block truncate text-[12px] text-muted-foreground">{org}</span>
            </span>
          </div>
          <div className="my-1 h-px bg-border" />
          <button className={item} onClick={() => go("profile")}><UserRound className={icon} />Your profile</button>
          <button className={item} onClick={() => go("settings")}><Settings className={icon} />Settings</button>
          <button className={item} onClick={() => go("settings")}><UserPlus className={icon} />Invite co-organisers</button>
          <div className="my-1 h-px bg-border" />
          <p className="px-2.5 pb-1 pt-1.5 text-[12px] text-muted-foreground">Your events</p>
          <div className={item}><span className="flex size-4 shrink-0 items-center justify-center rounded-sm border text-[9px] font-semibold">{eventName.charAt(0)}</span><span className="min-w-0 flex-1 truncate">{eventName}</span><Check className="size-3.5 text-muted-foreground" /></div>
          {eventsHref
            ? <a className={item} href={eventsHref}><Calendar className={icon} />All your events</a>
            : <button className={item} onClick={() => note("All your events opens the list of everything you run")}><Calendar className={icon} />All your events</button>}
          {newEventHref
            ? <a className={item} href={newEventHref}><Plus className={icon} />New event</a>
            : <button className={item} onClick={() => note("New event starts with talking to your event")}><Plus className={icon} />New event</button>}
          <div className="my-1 h-px bg-border" />
          <button className={item} onClick={() => note("Signing out works once sign in is live")}><LogOut className={icon} />Sign out</button>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t py-5 first:border-t-0 first:pt-0">
      <h3 className="text-[13px] font-semibold">{title}</h3>
      {note && <p className="mt-0.5 text-[12px] text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-[14px] outline-none focus:border-foreground/30" />
    </label>
  );
}

function Line({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block text-[14px]">{label}</span>
        {value && <span className="block truncate text-[12px] text-muted-foreground">{value}</span>}
      </span>
      {children}
    </div>
  );
}

const BTN_LINE = "inline-flex h-8 shrink-0 items-center justify-center rounded-md rim-pale px-3 text-[13px] font-medium";
const BTN_INK = "inline-flex h-9 shrink-0 items-center justify-center rounded-md rim px-4 text-[13px] font-medium";

function ProfilePage({ me, setMe, onDone, onClose }: { me: Organiser; setMe: (o: Organiser) => void; onDone: Notify; onClose: () => void }) {
  const [d, setD] = useState(me);
  const set = <K extends keyof Organiser>(k: K, v: Organiser[K]) => setD((x) => ({ ...x, [k]: v }));
  const toggleKind = (k: Organiser["kinds"][number]) => set("kinds", d.kinds.includes(k) ? d.kinds.filter((x) => x !== k) : [...d.kinds, k]);
  const save = (e: FormEvent) => { e.preventDefault(); const before = me; setMe(d); onClose(); onDone("Profile saved", () => setMe(before)); };
  return (
    <form onSubmit={save}>
      <Section title="You">
        <div className="mb-4 flex items-center gap-3">
          <Avatar name={d.name || "?"} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-medium">{d.name || "Your name"}</p>
            <p className="truncate text-[13px] text-muted-foreground">{[d.role, d.org].filter(Boolean).join(" at ")}</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" value={d.name} onChange={(v) => set("name", v)} />
          <Field label="Organisation" value={d.org} onChange={(v) => set("org", v)} />
          <Field label="Your role" value={d.role} onChange={(v) => set("role", v)} />
          <Field label="City" value={d.city} onChange={(v) => set("city", v)} />
        </div>
      </Section>
      <Section title="What you run" note="This shapes what your event home puts first.">
        <div className="flex flex-wrap gap-1.5">
          {EVENT_KINDS.map((k) => (
            <button type="button" key={k} aria-pressed={d.kinds.includes(k)} onClick={() => toggleKind(k)} className={cn("h-8 rounded-md px-3 text-[13px] font-medium", d.kinds.includes(k) ? "rim" : "rim-pale")}>{k}</button>
          ))}
        </div>
        <p className="mb-2 mt-4 text-[12px] text-muted-foreground">Usual size</p>
        <Segmented value={d.size} options={EVENT_SIZES.map((s) => ({ id: s.id, label: s.label }))} onChange={(v) => set("size", v)} />
        <p className="mt-4 rounded-md bg-muted px-3 py-2.5 text-[13px]">Your home leads with <b className="font-semibold">{homeLeads(d).join(", ")}</b>.</p>
      </Section>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="inline-flex h-9 items-center rounded-md px-3 text-[13px] font-medium text-muted-foreground hover:bg-muted">Cancel</button>
        <button type="submit" className={BTN_INK}>Save profile</button>
      </div>
    </form>
  );
}

function SettingsPage({ connections, event, colour, setColour, matchPoster, dark, setDark, layout, setLayout, onDone }: { connections: LiveConnection[] | null; event: Event; colour: EventColour; setColour: (c: EventColour) => void; matchPoster: (f: File) => void; dark: boolean; setDark: (d: boolean) => void; layout?: HomeLayout | null | undefined; setLayout?: ((l: HomeLayout) => void) | undefined; onDone: Notify }) {
  const [apps, setApps] = useState<Connection[]>(SAMPLE_CONNECTIONS);
  const live = connections;
  const [notify, setNotify] = useState<Record<NotifyId, boolean>>({ morning: true, signup: false, sponsor: true, crew: true });
  const [team, setTeam] = useState<{ who: string; role: string }[]>([{ who: "You", role: "Owner" }]);
  const [invite, setInvite] = useState("");
  const day = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const flip = (a: Connection) => {
    const next = a.state === "on" ? "off" : "on";
    setApps((l) => l.map((x) => (x.id === a.id ? { ...x, state: next } : x)));
    onDone(next === "on" ? `${a.name} connected` : `${a.name} disconnected`, () => setApps((l) => l.map((x) => (x.id === a.id ? { ...x, state: a.state } : x))));
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const who = invite.trim();
    if (!/^\S+@\S+\.\S+$/.test(who)) { onDone("Add an email address to invite someone"); return; }
    setTeam((t) => [...t, { who, role: "Invited" }]);
    setInvite("");
    onDone(`Invite ready for ${who}`, () => setTeam((t) => t.filter((x) => x.who !== who)));
  };
  return (
    <>
      <Section title="Event">
        <Line label="Name" value={event.name} />
        <Line label="Date" value={`${day}, change it from the date on the countdown`} />
        <Line label="City" value={event.city} />
        <Line label="Expected people" value={String(event.headcount ?? "Not set")} />
      </Section>
      {setLayout && (
        <Section title="Layout" note="How you get around your event home.">
          <LayoutPicker value={layout ?? null} onChange={setLayout} />
        </Section>
      )}
      <Section title="Look" note="The colour runs through the countdown, the top of every page and the glow on buttons. Pick one, choose any colour, or match it to your event poster.">
        <EventColourPicker value={colour} onChange={setColour} onPoster={matchPoster} size="lg" />
        <Line label="Dark mode"><Switch checked={dark} onCheckedChange={setDark} aria-label="Dark mode" /></Line>
      </Section>
      <Section title="Connected apps">
        {(live ?? apps).map((a) => (
          <Line key={a.id} label={a.name} value={a.state === "on" ? a.on : a.off}>
            <span className={cn("size-2 rounded-full", a.state === "on" ? "bg-emerald-500" : "border border-dashed border-muted-foreground")} aria-hidden />
            {live ? (
              "href" in a && a.href
                ? <a href={a.href as string} className={BTN_LINE}>{a.state === "on" ? "Manage" : "Connect"}</a>
                : <span className="text-[13px] text-muted-foreground">Save your event first</span>
            ) : <button onClick={() => flip(a)} className={BTN_LINE}>{a.state === "on" ? "Disconnect" : "Connect"}</button>}
          </Line>
        ))}
      </Section>
      <Section title="Team" note="People who can run this event with you.">
        {team.map((t) => <Line key={t.who} label={t.who} value={t.role} />)}
        <form onSubmit={add} className="mt-2 flex gap-2">
          <input value={invite} onChange={(e) => setInvite(e.target.value)} type="email" placeholder="Their email" aria-label="Co-organiser's email" className="h-8 min-w-0 flex-1 rounded-md border bg-background px-3 text-[13px] outline-none focus:border-foreground/30" />
          <button type="submit" className={BTN_LINE}>Invite</button>
        </form>
      </Section>
      <Section title="Notifications">
        {NOTIFY_OPTIONS.map((n) => (
          <Line key={n.id} label={n.label} value={n.detail}>
            <Switch checked={notify[n.id]} onCheckedChange={(v) => setNotify((x) => ({ ...x, [n.id]: v }))} aria-label={n.label} />
          </Line>
        ))}
      </Section>
    </>
  );
}

/** Profile and settings open as a sheet over the home, the same way People does. */
export function AccountSheet({ connections = null, page, onClose, me, setMe, event, colour, setColour, matchPoster, dark, setDark, layout, setLayout, onDone }: {
  connections?: LiveConnection[] | null; page: AccountPage | null; onClose: () => void; me: Organiser; setMe: (o: Organiser) => void;
  event: Event; colour: EventColour; setColour: (c: EventColour) => void; matchPoster: (f: File) => void; dark: boolean; setDark: (d: boolean) => void;
  layout?: HomeLayout | null; setLayout?: (l: HomeLayout) => void; onDone: Notify;
}) {
  useEffect(() => {
    if (!page) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [page, onClose]);
  return (
    <AnimatePresence>
      {page && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-foreground/20" />
          <motion.div role="dialog" aria-label={page === "profile" ? "Your profile" : "Settings"} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-xl bg-background shadow-lg sm:rounded-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h2 className="text-sm font-semibold">{page === "profile" ? "Your profile" : "Settings"}</h2>
              <button onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
            </div>
            <motion.div key={page} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, ease: EASE_OUT }} className="overflow-y-auto overscroll-contain p-5">
              {page === "profile"
                ? <ProfilePage me={me} setMe={setMe} onDone={onDone} onClose={onClose} />
                : <SettingsPage connections={connections} event={event} colour={colour} setColour={setColour} matchPoster={matchPoster} dark={dark} setDark={setDark} layout={layout} setLayout={setLayout} onDone={onDone} />}
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
