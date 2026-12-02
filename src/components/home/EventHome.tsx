import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type RefObject } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Calendar } from "@/components/ui/calendar";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, CreditCard, DoorOpen, Link2, Mail, MapPin, Megaphone, Moon, Sun, MessageSquareText, Inbox, Plus, Repeat, ScanLine, Target as TargetIcon, Users, UsersRound } from "lucide-react";
import { type Event } from "@/lib/event";
import type { Facts } from "@/lib/onboarding.logic";
import type { EventPage, EventPagesState } from "@/lib/event-pages";
import { PHASES, SAMPLE_GUESTS, SAMPLE_LISTINGS, SAMPLE_ORGANISER, SAMPLE_FILES, SAMPLE_OWED, TALK_SUGGESTIONS, countdown, eventStart, gbp, goalTargets, isPartifulLink, listedCount, moneySummary, phaseFor, pulseShare, stageFor, STAGES, talkAnswer, upNext, venuesFor, crewShifts, SAMPLE_CREW, type CrewMember, SAMPLE_PROGRAMME, type ProgrammeSlot, homeLeads, organiserFromFacts, sectionOrder, tailorsHome, MOVABLE_SECTIONS, type MovableSection, sponsorSummary, timelineFor, upcomingMilestones, type Guest, type Milestone, type MilestoneId, type PeopleView, type PeopleLayout, type EventFile, type Listing, type Organiser, type Phase, type Pulse, type TalkAnswer, type UpNext } from "@/lib/event-home";
import { Initials, PeopleSheet } from "@/components/home/GuestSheet";
import { PeopleLiveContext, useEventPeople } from "@/hooks/use-event-people";
import { useEventHome, type EventHomeLive } from "@/hooks/use-event-home";
import { useOrganiser } from "@/hooks/use-organiser";
import { blankOrganiser, connectionsFrom, crewFromRows, inHandFrom, listingsFrom, liveEvent, pulseFrom, savedNote, type HomeVenue, type InHandItem, type LiveConnection } from "@/lib/home-live";
import { validateLumaUrl } from "@/lib/luma-import";
import { validateEventbriteLink } from "@/lib/eventbrite-import";
import { EventPoster } from "./EventPoster";
import type { DemoHome } from "@/lib/demo-event";
import { DemoMode } from "@/components/home/demo-mode";
import { CrewCard, PeoplePreview, SponsorStrip, TimelineCard, TimelineStrip } from "@/components/home/PlanCards";
import { VenueCard } from "@/components/home/VenueCard";
import { AnimatedNumber, AvatarGroup, Bar, Digit, EASE_OUT, ExpandableCard, Segmented, useToast } from "@/components/home/parts";
import { NotchToolbar, type NotchItem } from "./NotchToolbar";
import { cardFor, type TalkCtx } from "./TalkCards";
import { AccountMenu, AccountSheet, type AccountPage } from "./AccountSheet";
import { FilesCard } from "./FilesCard";
import { SponsorsSheet } from "./SponsorsSheet";
import { CrewSheet, ROLE_ICON } from "./CrewSheet";
import { ProgrammeCard, ProgrammeSheet } from "./ProgrammeSheet";
import { cn } from "@/lib/utils";
import { MeshGradient } from "@paper-design/shaders-react";
import { LayoutChoice, LayoutMenu, HomeTabs, SideTabs } from "./LayoutChoice";
import { OPEN_TALK_EVENT } from "./NotchToolbar";
import { homeTabs, tabFor, usesTabs, type HomeLayout, type HomeTab } from "@/lib/home-layout";
import { loadEventColour, loadStoredColour, readPosterColours, saveEventColour } from "@/hooks/use-event-colour";
import { DEFAULT_EVENT_COLOUR, colourHue, colourMesh, sameColour, shouldMatchPoster, type EventColour } from "@/lib/event-colour";
import { EventColourPicker } from "./EventColourPicker";
import { Wordmark } from "@/components/brand/Wordmark";
import { loadHomeLayout, saveHomeLayout } from "@/hooks/use-home-layout";

// The sample numbers only ever show on the private preview page. A real event shows its own.
const SAMPLE_PULSE: Pulse = { going: 182, capacity: 250, replied: 196, invited: 237, profiles: 118, newThisWeek: 23 };
const EMPTY_PULSE: Pulse = { going: 0, capacity: 0, replied: 0, invited: 0, profiles: 0, newThisWeek: 0 };
const SAMPLE_IN_HAND: InHandItem[] = [
  { kind: "listing", text: "Ticket link is live on Luma" },
  { kind: "crew", text: "Shift emails sent to your 6 crew" },
  { kind: "mail", text: "Guest reminder goes out Tue 8 Dec at 9:00" },
];
const PREVIEW_HOME: DemoHome = { people: SAMPLE_GUESTS, crew: SAMPLE_CREW, programme: SAMPLE_PROGRAMME, pulse: SAMPLE_PULSE, listings: SAMPLE_LISTINGS, inHand: SAMPLE_IN_HAND, organiser: SAMPLE_ORGANISER, files: SAMPLE_FILES, owed: SAMPLE_OWED, poster: null };
const IN_HAND_ICON: Record<InHandItem["kind"], typeof Mail> = { guests: Users, mail: Mail, crew: UsersRound, venue: MapPin, listing: CheckCircle2 };

/** `preview` is the private mockup page, where links to other pages of the app have nowhere to go. */
/** `tailor` carries the onboarding answers and files, so the home leads with what this organiser needs. */
const PAGE_NAMES: Record<EventPage, string> = { venues: "Find a venue", emails: "the email centre", door: "the door scanner" };

export function EventHome({ event: base, preview: previewProp = false, tailor, pages, demo }: { event: Event; preview?: boolean; tailor?: { facts: Facts; files: EventFile[] } | undefined; pages?: EventPagesState; demo?: DemoHome }) {
  // The demo page behaves like the preview, with its own made up event in place of the samples.
  const preview = previewProp || !!demo;
  const S = demo ?? PREVIEW_HOME;
  const [now, setNow] = useState<Date | null>(null);
  const [phase, setPhase] = useState<Phase>("before");
  // Anywhere but the preview page, the home reads the organiser's saved event and nothing made up.
  const isLive = !preview;
  const who = useOrganiser();
  const home = useEventHome(isLive && pages?.state === "ready" ? pages.eventId : null);
  const data = home.data;
  const merged = useMemo(() => (isLive ? liveEvent(base, data?.event ?? null, data?.crew ?? null) : base), [isLive, base, data]);
  const [date, setDate] = useState(merged.date);
  useEffect(() => { setDate(merged.date); }, [merged.date]);
  const event = useMemo(() => ({ ...merged, date }), [merged, date]);
  const pulse = useMemo<Pulse>(() => (!isLive ? S.pulse : data ? pulseFrom(data.stats, data.event.capacity ?? event.headcount) : { ...EMPTY_PULSE, capacity: event.headcount ?? 0 }), [isLive, data, event.headcount]);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = new Date();
    setNow(first);
    setPhase(phaseFor(merged, first));
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [merged]);
  const toast = useToast();
  const [colour, setColourRaw] = useState<EventColour>(DEFAULT_EVENT_COLOUR);
  // The colour is kept, so it carries onto every other page of the event.
  useEffect(() => { setColourRaw(loadEventColour()); }, []);
  const setColour = (c: EventColour) => { setColourRaw(c); saveEventColour(c); };
  // A poster's colours: picked by hand always applies; a poster added to Files applies only until a colour is picked by hand.
  const matchPoster = (file: File, auto = false) => {
    if (auto && !shouldMatchPoster(loadStoredColour())) return;
    const before = colour;
    void readPosterColours(file).then((colours) => {
      if (!colours.length) { if (!auto) toast.show("That picture's colours couldn't be read. Try a PNG or JPG."); return; }
      const next: EventColour = { kind: "poster", colours };
      if (sameColour(next, before)) return;
      setColour(next);
      toast.show("Your event colour now matches your poster", () => setColour(before));
    });
  };
  // Tabs on the left, tabs across the top or the bar at the bottom: asked once, then kept, and changeable in Settings.
  const [homeLayout, setHomeLayoutRaw] = useState<HomeLayout | null>(null);
  const [askLayout, setAskLayout] = useState(false);
  useEffect(() => { const l = loadHomeLayout(); setHomeLayoutRaw(l); setAskLayout(!l); }, []);
  const setHomeLayout = (l: HomeLayout) => { setHomeLayoutRaw(l); saveHomeLayout(l); setAskLayout(false); };
  const tabbed = usesTabs(homeLayout);
  const sideTabs = homeLayout === "tabs";
  const [tab, setTab] = useState<HomeTab>("Overview");
  const [dark, setDark] = useState(false);
  const [guests, setGuests] = useState<Guest[]>(isLive ? [] : S.people);
  // A saved event with guests shows them on People, imported from a CSV, Luma or Eventbrite, and looks up missing details.
  const real = useEventPeople(!preview && pages?.state === "ready" && pages.guests > 0 ? pages.eventId : null);
  useEffect(() => { if (real.people) setGuests(real.people); }, [real.people]);
  const [sheet, setSheet] = useState(false);
  const [view, setView] = useState<PeopleView>("everyone");
  const [layout, setLayout] = useState<PeopleLayout>("table");
  const [focus, setFocus] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(event.venue.selected);
  const baseMe = useMemo(() => (isLive ? blankOrganiser(who.status === "signed-in" ? who.email : null) : S.organiser), [isLive, who, S]);
  const [me, setMeRaw] = useState<Organiser>(baseMe);
  // The sample home keeps its order until onboarding answers or a profile edit say what leads.
  const [tailored, setTailored] = useState(false);
  const setMe = (o: Organiser) => { setMeRaw(o); setTailored(true); };
  const [account, setAccount] = useState<AccountPage | null>(null);
  const [files, setFiles] = useState<EventFile[]>(isLive ? [] : S.files);
  // Onboarding answers tailor the organiser; the name comes from their sign in until they edit their profile.
  useEffect(() => {
    const facts = tailor?.facts;
    if (facts && tailorsHome(facts)) { setMeRaw(organiserFromFacts(facts, baseMe)); setTailored(true); }
    else if (isLive) setMeRaw(baseMe);
  }, [tailor, baseMe, isLive]);
  useEffect(() => { if (tailor?.files.length) setFiles(tailor.files); }, [tailor]);
  const order = useMemo<readonly MovableSection[]>(() => (tailored ? sectionOrder(homeLeads(me)) : MOVABLE_SECTIONS), [tailored, me]);
  const [sponsorsOpen, setSponsorsOpen] = useState(false);
  const openSponsors = () => setSponsorsOpen(true);
  const [crew, setCrew] = useState<CrewMember[]>(isLive ? [] : S.crew);
  useEffect(() => { if (data?.crew) setCrew(crewFromRows(data.crew)); }, [data]);
  const [crewOpen, setCrewOpen] = useState(false);
  const openCrew = () => setCrewOpen(true);
  const [programme, setProgramme] = useState<ProgrammeSlot[]>(isLive ? [] : S.programme);
  const [programmeOpen, setProgrammeOpen] = useState(false);
  const openProgramme = () => setProgrammeOpen(true);
  // Full pages open from a card button or toolbar search. With no saved event yet, My events walks them through sign in and saving.
  const goTo = (page: EventPage) => {
    const name = PAGE_NAMES[page];
    if (preview || !pages) { toast.show(`Opens ${name} for your event`); return; }
    if (pages.state === "loading") { toast.show("Still loading your event. Try again in a moment"); return; }
    if (pages.state === "none") { window.location.assign("/events"); return; }
    const href = pages.pages[page];
    if (!href) { toast.show("Check in runs on your ticket page for this event, so there's no door scanner here"); return; }
    window.location.assign(href);
  };
  const crewSignup = pages?.state === "ready" ? pages.pages.crewSignup : null;
  const openFile = (f: EventFile) => { if (f.url) window.open(f.url, "_blank", "noopener"); else toast.show(isLive ? `${f.name} can't be opened on this device` : `${f.name} is a sample file. Add your own to open it`); };
  const listings = useMemo(() => (isLive ? listingsFrom(data?.event ?? null, data?.stats ?? null, home.partiful) : S.listings), [isLive, data, home.partiful, S]);
  const inHand = isLive ? inHandFrom(data) : S.inHand;
  const owed = isLive ? [] : S.owed;
  const connections = isLive ? connectionsFrom(data?.event ?? null, data?.mail ?? null, { emails: pages?.state === "ready" ? pages.pages.emails : null, events: "/events" }) : null;
  const openPeople = (v: PeopleView, id: string | null = null, l?: PeopleLayout) => { setView(v); setFocus(id); if (l) setLayout(l); setSheet(true); };
  const done = useMemo<MilestoneId[]>(() => {
    const sp = sponsorSummary(guests);
    return [
      "page", "invites",
      ...(picked ? (["venue"] as const) : []),
      ...(sp.total > 0 && sp.talking + sp.notContacted === 0 ? (["sponsors"] as const) : []),
      ...(crewShifts(event, crew).full ? (["crew"] as const) : []),
    ];
  }, [guests, picked, event, crew]);
  const milestones = useMemo(() => (now ? timelineFor(event, now, done) : []), [event, now, done]);
  const shared: Shared = { poster: isLive ? null : S.poster, live: isLive ? { home, venues: data?.venues ?? [], saved: !!data } : null, pulse, listings, owed, inHand, order, dark, root: rootRef, setDate, colour, setColour, matchPoster: (f: File) => matchPoster(f), autoPoster: (f: File) => matchPoster(f, true), picked, setPicked, openPeople, people: guests, setPeople: setGuests, milestones, onDone: toast.show, files, setFiles, openFile, openSponsors, crew, openCrew, programme, openProgramme, goTo };

  const jump = (heading: string | null) => {
    if (tabbed) setTab(tabFor(heading, order));
    const go = () => {
      if (!heading) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      const h = [...(rootRef.current?.querySelectorAll("h2") ?? [])].find((x) => x.textContent?.trim() === heading);
      (h?.closest("section") ?? h)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    if (phase !== "before") { setPhase("before"); setTimeout(go, 260); } else if (tabbed) setTimeout(go, 60); else go();
  };
  const phaseAt = PHASES.findIndex((p) => p.id === phase);
  const stepPhase = (d: number) => setPhase(PHASES[(phaseAt + d + PHASES.length) % PHASES.length]?.id ?? "before");
  const copyLink = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    navigator.clipboard?.writeText(url).then(() => toast.show("Event link copied"), () => toast.show("Couldn't copy the link"));
  };
  const notchItems: NotchItem[] = [
    ...([["Countdown", null], ["Where it's listed", "Where it's listed"], ["Up next", "Up next"], ["To send", "To send"], ["Timeline", "Timeline"], ["Programme", "Programme"], ["People", "People"], ["Crew", "Crew"], ["Venue", "Venue"], ["Money", "Money"], ["Files", "Files"], ["In hand", "In hand"]] as const).map(([name, h]) => ({ name, kind: "Section", run: () => jump(h) })),
    { name: "All people", kind: "Action", run: () => openPeople("everyone", null, "table") },
    { name: "Everyone's faces", kind: "Action", run: () => openPeople("everyone", null, "faces") },
    { name: "Sponsors", kind: "Page", run: openSponsors },
    { name: "Crew", kind: "Page", run: openCrew },
    { name: "Programme", kind: "Page", run: openProgramme },
    { name: "Find a venue", kind: "Page", run: () => goTo("venues") },
    { name: "Email centre", kind: "Page", run: () => goTo("emails") },
    { name: "Door scanner", kind: "Page", run: () => goTo("door") },
    { name: dark ? "Switch to light mode" : "Switch to dark mode", kind: "Action", run: () => setDark((d) => !d) },
    { name: "Copy event link", kind: "Action", run: copyLink },
    ...(homeLayout !== "tabs" ? [{ name: "Switch to tabs on the left", kind: "Action", run: () => setHomeLayout("tabs") }] : []),
    ...(homeLayout !== "top" ? [{ name: "Switch to tabs across the top", kind: "Action", run: () => setHomeLayout("top") }] : []),
    ...(homeLayout !== "bar" ? [{ name: "Switch to the bar at the bottom", kind: "Action", run: () => setHomeLayout("bar") }] : []),
    { name: "Change layout", kind: "Account", run: () => setAccount("settings") },
    { name: "Your profile", kind: "Account", run: () => setAccount("profile") },
    { name: "Settings", kind: "Account", run: () => setAccount("settings") },
    ...PHASES.map((p) => ({ name: p.label, kind: "Phase", run: () => setPhase(p.id) })),
    ...guests.map((g) => ({ name: g.name, kind: "Person", run: () => openPeople("everyone", g.id) })),
  ];

  const day = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const accountMenu = (className: string, side: "top" | "bottom", textClassName?: string) => (
    <AccountMenu name={me.name} org={me.org} eventName={event.name} dark={dark} eventsHref={preview ? null : "/events"} newEventHref={preview ? null : "/onboarding"} onOpen={setAccount} onDone={toast.show} className={className} textClassName={textClassName} side={side} />
  );

  return (
    <PeopleLiveContext.Provider value={real.live}>
    <DemoMode.Provider value={!!demo}>
    <div ref={rootRef} style={{ "--eh": colourHue(colour) } as CSSProperties} className={cn("quiet min-h-screen bg-card text-foreground transition-colors duration-300", dark && "dim", sideTabs && "pl-14 md:pl-60")}>
      <div className="event-home-content mx-auto max-w-2xl px-4 pb-40 pt-6 sm:pt-10">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            {!sideTabs && <div className="mb-3 flex items-center gap-3"><Wordmark size="sm" />{accountMenu("ml-auto lg:hidden", "bottom")}</div>}
            <h1 className="text-[30px] font-extrabold leading-tight tracking-normal break-words">{event.name}</h1>
            <p className="text-[13px] text-muted-foreground">{isLive ? (home.loading ? "Loading your event" : savedNote(data?.event ?? null, who.status === "signed-in")) : demo ? "Brought in from Luma, 80 guests" : "Sample event"}</p>
          </div>
          <div className="flex items-center gap-2">
            <Segmented value={phase} options={PHASES} onChange={setPhase} />
            <LayoutMenu value={homeLayout} onChange={(l) => { setHomeLayout(l); window.scrollTo({ top: 0 }); }} dark={dark} />
            <button onClick={() => setDark((d) => !d)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={dark} className="flex size-8 items-center justify-center rounded-md border bg-background text-muted-foreground hover:text-foreground">{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
          </div>
        </header>
        {homeLayout === "top" && phase === "before" && <HomeTabs tabs={homeTabs(order)} value={tab} onChange={(t) => { setTab(t); window.scrollTo({ top: 0 }); }} onTalk={() => window.dispatchEvent(new CustomEvent(OPEN_TALK_EVENT))} />}

        <AnimatePresence mode="wait">
          <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15, ease: EASE_OUT }} className="flex flex-col gap-8">
            {phase === "before" && <Before event={event} now={now} day={day} s={shared} only={tabbed ? tab : null} />}
            {phase === "night" && <Night event={event} now={now} pulse={pulse} inside={isLive ? data?.stats.checkedIn ?? 0 : 97} onDone={toast.show} programme={programme} crew={crew} agenda={files.find((f) => f.group === "Agenda") ?? null} openFile={openFile} onDoor={() => goTo("door")} />}
            {phase === "after" && <After event={event} onDone={toast.show} s={shared} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <PeopleSheet open={sheet} onClose={() => { setSheet(false); setFocus(null); }} view={view} setView={setView} focus={focus} setFocus={setFocus} people={guests} setPeople={setGuests} onDone={toast.show} layout={layout} setLayout={setLayout} />
      <ProgrammeSheet open={programmeOpen} onClose={() => setProgrammeOpen(false)} slots={programme} setSlots={setProgramme} crew={crew} agenda={files.find((f) => f.group === "Agenda") ?? null} openFile={openFile} openCrew={() => { setProgrammeOpen(false); openCrew(); }} onDone={toast.show} />
      <CrewSheet open={crewOpen} onClose={() => setCrewOpen(false)} event={event} crew={crew} setCrew={setCrew} onDone={toast.show} signupLink={crewSignup} />
      <SponsorsSheet open={sponsorsOpen} onClose={() => setSponsorsOpen(false)} event={event} people={guests} setPeople={setGuests} deck={files.find((f) => f.group === "Sponsor decks") ?? null} openFile={openFile} openPerson={(id) => { setSponsorsOpen(false); openPeople("sponsors", id); }} onDone={toast.show} />
      <AccountSheet connections={connections} page={account} onClose={() => setAccount(null)} me={me} setMe={setMe} event={event} colour={colour} setColour={setColour} matchPoster={(f: File) => matchPoster(f)} dark={dark} setDark={setDark} layout={homeLayout} setLayout={setHomeLayout} onDone={toast.show} />
      {sideTabs ? (
        <SideTabs
          tabs={homeTabs(order)}
          value={phase === "before" ? tab : null}
          onChange={(t) => { setPhase("before"); setTab(t); window.scrollTo({ top: 0 }); }}
          pages={[
            { name: "All people", run: () => openPeople("everyone", null, "table") },
            { name: "Sponsors", run: openSponsors },
            { name: "Programme", run: openProgramme },
            { name: "Crew", run: openCrew },
            { name: "Find a venue", run: () => goTo("venues") },
            { name: "Email centre", run: () => goTo("emails") },
            { name: "Door scanner", run: () => goTo("door") },
          ]}
          onTalk={() => window.dispatchEvent(new CustomEvent(OPEN_TALK_EVENT))}
          footer={accountMenu("w-full max-w-none justify-center md:justify-start", "top", "hidden md:inline")}
        />
      ) : <div className="fixed bottom-3 left-3 z-[46] hidden lg:block">{accountMenu("", "top")}</div>}
      <TalkDock event={event} onDone={toast.show} ctx={{ event, now, pulse, listings, owed, people: guests, picked, milestones, files, openFile, openSponsors, openCrew, programme, openProgramme, jump, openPeople }} notch={{ items: notchItems, phaseLabel: PHASES[phaseAt]?.label ?? "", onPrev: () => stepPhase(-1), onNext: () => stepPhase(1), onCopy: copyLink, tucked: tabbed }} />
      <LayoutChoice open={askLayout} initial={homeLayout} onChoose={setHomeLayout} />
      {toast.node}
    </div>
    </DemoMode.Provider>
    </PeopleLiveContext.Provider>
  );
}

type Notify = (t: string, undo?: () => void) => void;
type LiveShared = { home: EventHomeLive; venues: HomeVenue[]; saved: boolean };
type Shared = { poster: string | null; live: LiveShared | null; pulse: Pulse; listings: Listing[]; owed: typeof SAMPLE_OWED; inHand: InHandItem[]; goTo: (page: EventPage) => void; order: readonly MovableSection[]; dark: boolean; openSponsors: () => void; crew: CrewMember[]; openCrew: () => void; programme: ProgrammeSlot[]; openProgramme: () => void; files: EventFile[]; setFiles: (fn: (f: EventFile[]) => EventFile[]) => void; openFile: (f: EventFile) => void; root: RefObject<HTMLDivElement | null>; setDate: (d: string) => void; colour: EventColour; setColour: (c: EventColour) => void; matchPoster: (f: File) => void; autoPoster: (f: File) => void; picked: string | null; setPicked: (n: string | null) => void; openPeople: (v: PeopleView, id?: string | null, l?: PeopleLayout) => void; people: Guest[]; setPeople: (fn: (g: Guest[]) => Guest[]) => void; milestones: Milestone[]; onDone: Notify };

function Hero({ event, now, day, s }: { event: Event; now: Date | null; day: string; s: Shared }) {
  const c = now ? countdown(eventStart(event), now) : null;
  const stage = stageFor(c?.days ?? 11);
  const h = colourHue(s.colour);
  const venue = venuesFor(event).find((v) => v.name === s.picked);
  const [dd, mon] = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).split(" ");
  return (
    <section className="surface overflow-hidden rounded-lg">
      <div className="glow relative overflow-hidden">
        <div aria-hidden className="animate-pan absolute inset-0 -z-10 transition-[background-image] duration-500" style={{ backgroundImage: `linear-gradient(120deg, oklch(0.5 0.22 ${h}), oklch(0.36 0.2 ${h + 28}), oklch(0.62 0.2 ${h - 22}), oklch(0.5 0.22 ${h}))` }} />
        <MeshGradient aria-hidden className="absolute inset-0 -z-10" colors={colourMesh(s.colour)} distortion={1} swirl={0.6} grainOverlay={0.05} speed={0.5} />
      <div className="flex items-start gap-4 p-4 sm:p-5">
        <DatePicker event={event} dd={dd} mon={mon} s={s} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{venue ? `${venue.area}, ${venue.name}` : [event.city, s.picked ?? "venue to pick"].filter(Boolean).join(", ")}</span>
            <span>{day}, doors {event.programme[0]?.time ?? "18:00"}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{s.live ? `${s.pulse.going} going${event.headcount ? ` of ${event.headcount}` : ""}` : `${event.headcount ?? "?"} people`}</span>
          </div>
          <div className="mt-4 flex gap-3 sm:gap-6" aria-label={c ? `${c.days} days ${c.hours} hours ${c.minutes} minutes to go` : "Counting down"}>
            <Digit value={c?.days ?? 0} label="days" />
            <Digit value={c?.hours ?? 0} label="hours" />
            <Digit value={c?.minutes ?? 0} label="mins" />
            <Digit value={c?.seconds ?? 0} label="secs" />
          </div>
        </div>
        <EventPoster event={event} day={day} colour={s.colour} poster={s.live ? s.live.home.poster : s.poster} fromPage={s.live?.home.posterFromPage ?? false} onPicture={s.live ? (url, file) => { s.live?.home.setOwnPoster(url); if (file) s.matchPoster(file); } : null} onDone={s.onDone} />
      </div>
      </div>
      <div className="border-t px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-sm font-semibold">Stage {stage.index + 1} of {STAGES.length}: {stage.name}</span>
          <span className="text-muted-foreground">Next: {STAGES[stage.index + 1] ?? "Doors open"}</span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {STAGES.map((st, i) => (
            <div key={st} className={cn("h-1 rounded-full", i < stage.index ? "bg-foreground/70" : i === stage.index ? "bg-primary" : "bg-track")} />
          ))}
        </div>
        <TimelineStrip items={upcomingMilestones(s.milestones)} now={now} onOpen={() => document.getElementById("timeline")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t px-4 py-1.5 sm:px-5">
        <span className="mr-1 text-xs text-muted-foreground">Event colour</span>
        <EventColourPicker value={s.colour} onChange={s.setColour} onPoster={s.matchPoster} />
      </div>
    </section>
  );
}

const BTN = {
  ink: "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md rim px-3 text-[13px] font-medium",
  line: "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md rim-pale px-3 text-[13px] font-medium",
  ghost: "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
  sm: "",
};

type Draft = { id: string; kind: "Email" | "Announce"; title: string; reason: string; body: string; state: "todo" | "later" | "sent" };
const REASON: Record<string, string> = {
  venue: "You haven't picked a venue yet",
  sponsors: "The headline sponsor slot is still open",
  volunteers: "Door and photo shifts are short",
};

/** Drafts waiting for a yes, one row each, inbox style. Nothing goes out until you approve it. */
function ToSend({ event, going, live, onDone, onEmails }: { event: Event; going: number; live: boolean; onDone: Notify; onEmails: () => void }) {
  const [drafts, setDrafts] = useState<Draft[]>(() => [
    ...event.actions.filter((a) => a.kind === "email" && a.status === "draft").map<Draft>((a) => ({ id: a.id, kind: "Email", title: a.title, reason: REASON[a.panel] ?? (a.to ? `To ${a.to}` : "Ready to check"), body: a.body, state: "todo" })),
    ...(going > 0 ? [{ id: "ann1", kind: "Announce", title: "Doors reminder for the morning", reason: `Goes to your ${going} ${going === 1 ? "guest" : "guests"} on the day`, body: `See you tonight at ${event.name}. Doors open at ${event.programme[0]?.time ?? "18:00"}, bring your ticket.`, state: "todo" } satisfies Draft] : []),
  ]);
  const [tab, setTab] = useState<"todo" | "sent">("todo");
  const [open, setOpen] = useState<string | null>(null);
  const move = (id: string, state: Draft["state"], text: string) => {
    if (live && state === "sent") { onEmails(); return; }
    const before = drafts;
    setDrafts((d) => d.map((x) => (x.id === id ? { ...x, state } : x)));
    setOpen(null);
    onDone(text, () => setDrafts(before));
  };
  const todo = drafts.filter((d) => d.state === "todo");
  const sent = drafts.filter((d) => d.state === "sent");
  const rows = tab === "todo" ? todo : sent;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">To send</h2>
        <div className="flex gap-1.5">
          {([["todo", `To send ${todo.length}`], ["sent", `Sent ${sent.length}`]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={cn("rounded-md border px-2.5 py-0.5 text-[13px] font-medium tabular-nums", tab === id ? "border-foreground/20 bg-background text-foreground" : "text-muted-foreground hover:text-foreground")}>{label}</button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <ul className="surface divide-y overflow-hidden rounded-lg">
          <AnimatePresence initial={false}>
            {rows.map((d) => (
              <motion.li key={d.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-[4.75rem] shrink-0"><span className="inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{d.kind === "Email" ? <Mail className="size-3" /> : <Megaphone className="size-3" />}{d.kind}</span></span>
                  <button onClick={() => setOpen(open === d.id ? null : d.id)} aria-expanded={open === d.id} className="min-w-0 flex-1 text-left">
                    <span className="block text-[15px] font-semibold leading-snug">{d.title}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{d.reason}</span>
                  </button>
                  {d.state === "todo" ? (
                    <div className="hidden shrink-0 gap-1.5 sm:flex">
                      <button onClick={() => move(d.id, "sent", `${d.title} approved`)} className={cn(BTN.ink, BTN.sm)}>Approve</button>
                      <button onClick={() => move(d.id, "later", "Moved to later")} className={cn(BTN.line, BTN.sm)}>Later</button>
                    </div>
                  ) : (
                    <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted-foreground"><Check className="size-3.5" />Sent</span>
                  )}
                </div>
                <AnimatePresence initial={false}>
                  {open === d.id && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
                      <blockquote className="mt-3 border-l-2 pl-3 leading-relaxed text-foreground/80 sm:ml-[5.5rem]">“{d.body}”</blockquote>
                    </motion.div>
                  )}
                </AnimatePresence>
                {d.state === "todo" && (
                  <div className="mt-3 flex gap-1.5 sm:hidden">
                    <button onClick={() => move(d.id, "sent", `${d.title} approved`)} className={cn(BTN.ink, BTN.sm)}>Approve</button>
                    <button onClick={() => move(d.id, "later", "Moved to later")} className={cn(BTN.line, BTN.sm)}>Later</button>
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed bg-background px-4 py-6 text-center text-[13px] text-muted-foreground">
          {tab === "todo" ? "Nothing to send. New drafts show up here for your yes." : "Nothing sent yet. Approved drafts move here."}
        </p>
      )}
      <button onClick={onEmails} className="mt-2 inline-flex items-center gap-1 text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Open email centre<ChevronRight className="size-3.5" /></button>
    </section>
  );
}

/** Everything else, one tap away: people, crew, timeline, venue, money, listings. */
type NotchProps = { items: NotchItem[]; phaseLabel: string; onPrev: () => void; onNext: () => void; onCopy: () => void; tucked?: boolean };

/** Talk to your event: the notch toolbar at the bottom edge, with the event's suggestion card just above it. */
function TalkDock({ event, onDone, notch, ctx }: { event: Event; onDone: Notify; notch: NotchProps; ctx: TalkCtx }) {
  const [answer, setAnswer] = useState<TalkAnswer | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [seq, setSeq] = useState(1);
  const ask = (q: string) => {
    if (!q.trim()) return;
    const a = talkAnswer(q, event, seq);
    setAnswer(a); setEditing(false);
    if (a.kind === "draft") setDraft(a.reply.body);
    setSeq((n) => n + 1);
  };
  const close = () => setAnswer(null);
  const first = (seq - 1) % TALK_SUGGESTIONS.length;
  const suggestions = [...TALK_SUGGESTIONS.slice(first), ...TALK_SUGGESTIONS.slice(0, first)];
  const shown = answer?.kind === "show" ? cardFor(answer.show, ctx, answer.asked) : null;
  const key = answer ? (answer.kind === "show" ? answer.id : answer.reply.id) : "none";
  return (
    <>
    <div className={cn("pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-16 pt-8 sm:pb-[4.5rem]", answer && "bg-gradient-to-t from-card via-card/90 to-transparent")}>
      <div className="pointer-events-auto mx-auto max-w-xl">
        <AnimatePresence mode="wait">
          {answer && (
            <motion.div key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="glow-card group mb-2 rounded-lg border bg-background p-4">
              {answer.kind === "show" && shown ? (
                <>
                  <p className="truncate text-[12px] font-medium text-muted-foreground"><span className="glow-text">“{answer.asked}”</span></p>
                  <p className="mb-3 mt-0.5 font-semibold leading-snug">{shown.title}</p>
                  {shown.body}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {shown.open && <button onClick={() => { close(); shown.open?.run(); }} className={BTN.ink}>{shown.open.label}</button>}
                    {shown.second && <button onClick={() => { close(); shown.second?.run(); }} className={BTN.line}>{shown.second.label}</button>}
                    <button onClick={close} className={BTN.ghost}>Dismiss</button>
                  </div>
                </>
              ) : answer.kind === "draft" ? (
                <>
                  <p className="text-[12px] font-medium text-muted-foreground"><span className="glow-text">Your event suggests</span></p>
                  <p className="mt-0.5 font-semibold leading-snug">{answer.reply.title}</p>
                  {editing ? (
                    <textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} aria-label="Edit the draft" className="mt-2 w-full resize-none rounded-sm border bg-background p-3 leading-relaxed outline-none focus:border-foreground/30" />
                  ) : (
                    <blockquote className="mt-2 border-l-2 pl-3 leading-relaxed text-foreground/80">“{draft}”</blockquote>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => { const a = answer; close(); onDone(a.reply.done, () => setAnswer(a)); }} className={BTN.ink}>{answer.reply.action}</button>
                    <button onClick={() => setEditing((e) => !e)} className={BTN.line}>{editing ? "Done editing" : "Edit"}</button>
                    <button onClick={close} className={BTN.ghost}>Dismiss</button>
                  </div>
                </>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
    <NotchToolbar {...notch} suggestions={answer ? [] : suggestions} onAsk={ask} />
    </>
  );
}




const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The date tile on the countdown. Hover or tap opens a calendar, and picking a day moves the event. */
function DatePicker({ event, dd, mon, s }: { event: Event; dd: string | undefined; mon: string | undefined; s: Shared }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hold = () => { if (timer.current) clearTimeout(timer.current); setOpen(true); };
  const leave = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 180); };
  const selected = new Date(`${event.date}T00:00:00`);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const pick = (d: Date | undefined) => {
    if (!d) return;
    const before = event.date;
    const next = isoOf(d);
    if (next === before) { setOpen(false); return; }
    s.setDate(next);
    setOpen(false);
    s.onDone(`Event moved to ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`, () => s.setDate(before));
  };
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button onMouseEnter={hold} onMouseLeave={leave} aria-label={`Event date, ${dd} ${mon}. Change date`} className="group flex w-12 shrink-0 flex-col items-center overflow-hidden rounded-md border bg-white/10 backdrop-blur-sm hover:bg-white/20 data-[state=open]:bg-white/20">
          <span className="h-1 w-full bg-white/70" />
          <span className="pt-1.5 text-[11px] text-muted-foreground">{mon}</span>
          <span className="pb-1.5 text-lg font-semibold leading-tight tabular-nums">{dd}</span>
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal container={s.root.current ?? undefined}>
        <PopoverPrimitive.Content onMouseEnter={hold} onMouseLeave={leave} align="start" sideOffset={8} className="surface z-50 rounded-lg text-foreground outline-none data-[state=open]:animate-rise">
          <p className="px-3 pt-3 text-[13px] font-medium">Move the event</p>
          <Calendar mode="single" selected={selected} defaultMonth={selected} onSelect={pick} disabled={{ before: today }} weekStartsOn={1} className="rounded-lg" />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

const EMBED: Record<Listing["platform"], { cta: string; path: string }> = {
  Luma: { cta: "Register", path: "lu.ma/" },
  Eventbrite: { cta: "Get tickets", path: "eventbrite.co.uk/e/" },
  Partiful: { cta: "RSVP", path: "partiful.com/e/" },
};

/** Each listing shown as it sits on that platform: a small embedded view of the event page. */
function Listings({ event, s }: { event: Event; s: Shared }) {
  const onDone = s.onDone;
  const h = colourHue(s.colour);
  const [list, setList] = useState<Listing[]>(s.listings);
  useEffect(() => { setList(s.listings); }, [s.listings]);
  const [adding, setAdding] = useState<Listing["platform"] | null>(null);
  const [link, setLink] = useState("");
  const [err, setErr] = useState(false);
  const [saving, setSaving] = useState(false);
  const poster = s.live ? s.live.home.poster : s.poster;
  const slug = event.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const when = new Date(`${event.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const valid = (p: Listing["platform"], t: string) => (p === "Partiful" ? isPartifulLink(t) : p === "Luma" ? !!validateLumaUrl(t) : !!validateEventbriteLink(t));
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!adding || !valid(adding, link)) { setErr(true); return; }
    const platform = adding;
    const url = link.trim();
    // Luma and Eventbrite links are saved to the event, so the listing and its poster show on every device.
    if (s.live && platform !== "Partiful") {
      if (!s.live.saved) { onDone("Save your event first, then add its link"); return; }
      setSaving(true);
      try { await s.live.home.saveLink(url); onDone(`${platform} link saved. Its cover becomes your poster`); setAdding(null); setLink(""); setErr(false); }
      catch (x) { onDone((x as Error).message || "Couldn't save that link"); }
      finally { setSaving(false); }
      return;
    }
    if (s.live && platform === "Partiful") s.live.home.setPartiful(url);
    const before = list;
    setList((l) => l.map((x) => (x.platform === platform ? { ...x, status: "live", detail: "Link added", url } : x)));
    setAdding(null); setLink(""); setErr(false);
    onDone(`${platform} link added`, s.live ? undefined : () => setList(before));
  };
  const host = (u: string | undefined) => { try { const x = new URL(u ?? ""); return `${x.hostname.replace(/^www\./, "")}${x.pathname}`; } catch { return null; } };
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Where it's listed</h2>
        <span className="text-[13px] text-muted-foreground">{listedCount(list)} of {list.length} live</span>
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
        {list.map((l) => (
          <figure key={l.platform} className="surface w-60 shrink-0 snap-start overflow-hidden rounded-lg sm:w-auto">
            <figcaption className="flex items-center gap-2 border-b bg-muted/60 px-2.5 py-1.5">
              <span className="flex gap-1" aria-hidden><span className="size-1.5 rounded-full bg-foreground/15" /><span className="size-1.5 rounded-full bg-foreground/15" /><span className="size-1.5 rounded-full bg-foreground/15" /></span>
              <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{l.status === "live" ? (s.live ? host(l.url) ?? l.platform : `${EMBED[l.platform].path}${slug}`) : l.platform}</span>
              <span className="text-[11px] font-medium">{l.platform}</span>
            </figcaption>
            {l.status === "live" ? (
              <div className="p-2.5">
                <div className="relative h-16 overflow-hidden rounded-md transition-[background-image] duration-500" style={{ backgroundImage: `linear-gradient(135deg, oklch(0.62 0.15 ${h - 15}), oklch(0.42 0.17 ${h + 25}))` }}>
                  {poster && l.platform !== "Partiful" ? <img src={poster} alt="" className="absolute inset-0 size-full object-cover" /> : <span aria-hidden className="absolute -right-4 -top-6 size-16 rounded-full bg-white/25 blur-xl" />}
                </div>
                <p className="mt-2 text-[14px] font-semibold leading-snug break-words">{event.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{when}, {event.city}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="size-1.5 rounded-full bg-[oklch(0.65_0.15_150)]" />{l.detail}</span>
                  {l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer" className="rounded-md rim px-2 py-1 text-[11px] font-medium">Open page</a> : <span className="rounded-md rim px-2 py-1 text-[11px] font-medium">{EMBED[l.platform].cta}</span>}
                </div>
              </div>
            ) : (
              <div className="flex h-[9.5rem] flex-col items-center justify-center gap-2 p-3 text-center">
                <p className="text-[13px] text-muted-foreground">Not on {l.platform} yet</p>
                <button onClick={() => { setAdding((a) => (a === l.platform ? null : l.platform)); setErr(false); }} className="inline-flex items-center gap-1 rounded-md rim-pale px-2.5 py-1 text-xs font-medium"><Plus className="size-3" />Add link</button>
              </div>
            )}
          </figure>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 flex items-center gap-2 rounded-lg border bg-background p-1 pl-3 focus-within:border-foreground/30">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <input autoFocus value={link} onChange={(e) => { setLink(e.target.value); setErr(false); }} placeholder={`Paste your ${adding} event link`} aria-label={`${adding} event link`} className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground" />
              <button type="submit" disabled={!link.trim() || saving} className="rounded-md rim px-3 py-1.5 text-[13px] font-medium disabled:opacity-30">{saving ? "Saving" : "Add"}</button>
            </div>
            {err && <p className="mt-1.5 text-xs text-primary">That doesn't look like a {adding} event link. Copy it from the event's own page.</p>}
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
}

const KIND_ICON = { approve: Mail, pay: CreditCard, choose: MapPin, crew: Users, task: CheckCircle2 } as const;

function UpNextList({ event, onDone, onPick, onCrew }: { event: Event; onDone: Notify; onPick: (n: string | null) => void; onCrew: (() => void) | null }) {
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => upNext(event, done, Infinity).filter((i) => i.kind !== "approve"), [event, done]);
  const items = all.slice(0, 4);
  const left = all.length;
  const finish = (item: UpNext, text: string) => {
    setDone((d) => [...d, item.id]);
    setOpen(null);
    onDone(text, () => setDone((d) => d.filter((x) => x !== item.id)));
  };
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Up next</h2>
        <span className="text-[13px] text-muted-foreground">{left === 0 ? "All clear" : `${left} waiting on you`}</span>
      </div>
      <div className={cn("surface divide-y overflow-hidden rounded-lg", items.length === 0 && "hidden")}>
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind];
            const action = event.actions.find((a) => a.id === item.id);
            return (
              <ExpandableCard key={item.id} icon={<Icon className="size-4" />} title={item.title} detail={item.detail} open={open === item.id} onToggle={() => setOpen(open === item.id ? null : item.id)} tone={item.kind === "approve" ? "accent" : "default"}>
                {item.kind === "approve" && action && (
                  <>
                    <p className="rounded-md bg-muted px-3 py-2.5 leading-relaxed text-foreground/80">{action.body}</p>
                    <Actions primary="Approve and send" onPrimary={() => finish(item, `${action.title} approved`)} onLater={() => finish(item, "Moved to later")} />
                  </>
                )}
                {item.kind === "pay" && action && (
                  <>
                    <p className="rounded-md bg-muted px-3 py-2.5 leading-relaxed text-foreground/80">{action.body} You pay them from your own account, then mark it here.</p>
                    <Actions primary="Mark as paid" onPrimary={() => finish(item, `${action.title} marked as paid`)} onLater={() => finish(item, "Moved to later")} />
                  </>
                )}
                {item.kind === "choose" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {event.venue.shortlist.slice(0, 2).map((v) => (
                      <button key={v.name} onClick={() => { onPick(v.name); finish(item, `${v.name} picked`); }} className="rounded-md border p-3 text-left hover:bg-muted">
                        <span className="flex items-center gap-1 font-medium"><MapPin className="size-3.5 text-muted-foreground" />{v.area}</span>
                        <span className="block text-[13px] text-muted-foreground">{v.name}, fits {v.capacity}, £{v.price.toLocaleString("en-GB")}</span>
                      </button>
                    ))}
                  </div>
                )}
                {item.kind === "crew" && <Actions primary={onCrew ? "Find crew" : "Ask your crew list"} onPrimary={() => (onCrew ? onCrew() : finish(item, "Call out sent to your crew list"))} onLater={() => finish(item, "Moved to later")} />}
                {item.kind === "task" && <Actions primary="Mark done" onPrimary={() => finish(item, "Marked done")} onLater={() => finish(item, "Moved to later")} />}
              </ExpandableCard>
            );
          })}
        </AnimatePresence>
      </div>
      <div>
        {items.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center rounded-lg border border-dashed bg-background py-8 text-center">
            <Inbox className="size-6 text-muted-foreground" />
            <p className="mt-2 font-medium">Nothing waiting on you</p>
            <p className="text-[13px] text-muted-foreground">New things land here as the date gets closer.</p>
          </motion.div>
        )}
      </div>
    </section>
  );
}

function Actions({ primary, onPrimary, onLater }: { primary: string; onPrimary: () => void; onLater: () => void }) {
  return (
    <div className="mt-3 flex gap-2">
      <button onClick={onPrimary} className="h-8 rounded-md rim px-3 text-[13px] font-medium">{primary}</button>
      <button onClick={onLater} className="h-8 rounded-md px-3 text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Later</button>
    </div>
  );
}

function People({ event, s }: { event: Event; s: Shared }) {
  const PULSE = s.pulse;
  const going = pulseShare(PULSE.going, PULSE.capacity);
  const goal = goalTargets(event, { attendees: PULSE.going, intros: 0, sponsors: 0 }).find((t) => t.label.includes("attend"));
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">People</h2>
          <p className="text-[13px] text-muted-foreground">{s.live && !PULSE.invited ? "No guests yet. Bring in a CSV, Luma or Eventbrite list" : `Guests and sponsors, +${PULSE.newThisWeek} this week`}</p>
        </div>
        <button onClick={() => s.openPeople("everyone", null, "table")} className="inline-flex shrink-0 items-center gap-1 rounded-md rim-pale px-2.5 py-1 text-[13px] font-medium"><Users className="size-3.5" />All people <span className="text-muted-foreground tabular-nums">{s.people.length}</span></button>
      </div>
      <div className="surface grid divide-y rounded-lg sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Tile label="Going" sub={goal ? `goal ${goal.target}, ${PULSE.capacity} spots` : `of ${PULSE.capacity} spots`}><AnimatedNumber value={PULSE.going} /><Bar value={goal ? goal.share : going} className="mt-3" /></Tile>
        <Tile label="Replied" sub={`${PULSE.replied} of ${PULSE.invited} on the list`}><AnimatedNumber value={pulseShare(PULSE.replied, PULSE.invited)} />%</Tile>
        <Tile label="Profiles filled" sub="ready to meet people"><AnimatedNumber value={PULSE.profiles} /></Tile>
      </div>
      <div className="mt-2.5"><SponsorStrip people={s.people} onOpen={s.openSponsors} /></div>
      <div className="mt-2.5"><PeoplePreview people={s.people} setPeople={s.setPeople} onOpen={(id) => s.openPeople("everyone", id)} onDone={s.onDone} /></div>
      <button onClick={() => s.openPeople("everyone", null, "faces")} className="surface surface-hover mt-2.5 flex w-full items-center gap-3 rounded-lg px-3.5 py-3 text-left">
        <span className="flex items-center">
          {s.people.slice(0, 7).map((p) => <span key={p.id} className="-ml-2 rounded-full ring-2 ring-background first:ml-0"><Initials name={p.name} person={p} /></span>)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium">See everyone's faces</span>
          <span className="block truncate text-[12px] text-muted-foreground">{s.live && !s.people.length ? "Shows once guests are on your list" : "From LinkedIn or your guest CSV"}</span>
        </span>
      </button>
    </section>
  );
}

function Targets({ event, pulse }: { event: Event; pulse: Pulse }) {
  const ts = goalTargets(event, { attendees: pulse.going, intros: 0, sponsors: 0 });
  if (!ts.length) return null;
  return (
    <div className="surface rounded-lg p-3.5">
      <p className="mb-3 flex items-center gap-1.5 font-medium"><TargetIcon className="size-4 text-muted-foreground" />Your goals</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {ts.map((t) => (
          <div key={t.label}>
            <p><span className="font-semibold tabular-nums">{t.current}</span><span className="text-muted-foreground"> of {t.target} {t.label}</span></p>
            <Bar value={t.share} className="mt-1.5" />
            {t.label.includes("intro") && <p className="mt-1 text-xs text-muted-foreground">Counts up on the night</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function MoneyCard({ event, onDone, pulse, owedList }: { event: Event; onDone: Notify; pulse: Pulse; owedList: typeof SAMPLE_OWED }) {
  const PULSE = pulse;
  const [open, setOpen] = useState(false);
  const m = moneySummary(event, PULSE.going, owedList);
  const empty = !event.money.ticketPrice && !event.money.costs.length && !owedList.length;
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">Money</h2>
      <div className="surface overflow-hidden rounded-lg">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-3.5 text-left hover:bg-muted/50">
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-muted-foreground">On track for</span>
            <span className={cn("block text-[28px] font-semibold leading-tight tracking-normal", m.profit >= 0 ? "" : "text-primary")}>{m.profit >= 0 ? "+" : ""}{gbp(m.profit)}</span>
            <span className="block text-[13px] text-muted-foreground">{empty ? "Add a ticket price in onboarding or talk to your event to start tracking" : `${gbp(m.owedTotal)} still owed to you, ${gbp(m.ifPaid)} if it all comes in`}</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="flex flex-col gap-4 border-t px-3.5 pb-3.5 pt-3">
                <div>
                  <p className="mb-2 text-xs text-muted-foreground">Who owes you</p>
                  <ul className="flex flex-col gap-2">
                    {!m.owed.length && <li className="text-muted-foreground">Nobody owes you anything yet.</li>}
                    {m.owed.map((o) => (
                      <li key={o.who} className="flex items-center gap-3">
                        <span className="min-w-0 flex-1"><span className="block font-medium">{o.who}</span><span className="block text-muted-foreground">{o.what}</span></span>
                        <span className="font-medium tabular-nums">{gbp(o.amount)}</span>
                        <button onClick={() => onDone(`Nudge to ${o.who} drafted for you to check`)} className="rounded-md rim-pale px-2.5 py-1 text-xs font-medium">Nudge</button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-xs text-muted-foreground">In and out</p>
                  <ul className="flex flex-col gap-1.5">
                    <li className="flex justify-between"><span>Tickets, {PULSE.going} at {gbp(event.money.ticketPrice ?? 0)}</span><span className="tabular-nums">+{gbp(m.tickets)}</span></li>
                    {event.money.costs.map((c) => <li key={c.label} className="flex justify-between text-muted-foreground"><span>{c.label}</span><span className="tabular-nums">-{gbp(c.amount)}</span></li>)}
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">Ripple keeps track. Money moves through your own bank and ticketing apps.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function Tile({ label, sub, children }: { label: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="p-3.5">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-[28px] font-semibold leading-tight tracking-normal">{children}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function InHand({ items }: { items: InHandItem[] }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">In hand</h2>
      {items.length ? (
        <ul className="surface divide-y rounded-lg">
          {items.map(({ kind, text }) => {
            const Icon = IN_HAND_ICON[kind];
            return <li key={text} className="flex items-center gap-3 px-3.5 py-2.5"><Icon className="size-4 text-muted-foreground" />{text}</li>;
          })}
        </ul>
      ) : <p className="rounded-lg border border-dashed bg-background px-4 py-6 text-center text-[13px] text-muted-foreground">Nothing done yet. Guests, crew, venue and emails land here as they're sorted.</p>}
    </section>
  );
}

function movable(id: MovableSection, event: Event, now: Date | null, s: Shared) {
  switch (id) {
    case "Timeline": return <TimelineCard event={event} items={s.milestones} now={now} />;
    case "Programme": return <ProgrammeCard slots={s.programme} onOpen={s.openProgramme} />;
    case "People": return <People event={event} s={s} />;
    case "Crew": return <CrewCard event={event} crew={s.crew} onOpen={s.openCrew} onDone={s.onDone} />;
    case "Targets": return <Targets event={event} pulse={s.pulse} />;
    case "Venue": return s.live ? <VenueList venues={s.live.venues} picked={s.picked} onFind={() => s.goTo("venues")} /> : <VenueCard venues={venuesFor(event)} picked={s.picked} onPick={s.setPicked} onDone={s.onDone} dark={s.dark} onFind={() => s.goTo("venues")} />;
    case "Money": return <MoneyCard event={event} onDone={s.onDone} pulse={s.pulse} owedList={s.owed} />;
    case "Files": return <FilesCard files={s.files} setFiles={s.setFiles} openFile={s.openFile} onDone={s.onDone} onPoster={s.autoPoster} />;
  }
}

const VENUE_STATUS: Record<string, string> = { shortlisted: "On your shortlist", enquired: "Enquiry sent", holding: "Holding a date", booked: "Booked" };

/** The real venue shortlist from Find a venue. Google results stay on Find a venue's Google map, so this is a list. */
function VenueList({ venues, picked, onFind }: { venues: HomeVenue[]; picked: string | null; onFind: () => void }) {
  const order = ["booked", "holding", "enquired", "shortlisted"];
  const rows = [...venues].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Venue</h2>
        <button onClick={onFind} className="inline-flex items-center gap-1 text-[13px] font-medium underline-offset-4 hover:underline">Find a venue<ChevronRight className="size-3.5" /></button>
      </div>
      {rows.length ? (
        <ul className="surface divide-y rounded-lg">
          {rows.map((v) => (
            <li key={v.name} className="flex items-center gap-3 px-3.5 py-2.5">
              <MapPin className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{v.name}</span><span className="block truncate text-[13px] text-muted-foreground">{v.area || "Area not listed"}</span></span>
              <span className="shrink-0 text-[13px] text-muted-foreground">{VENUE_STATUS[v.status] ?? v.status}</span>
            </li>
          ))}
        </ul>
      ) : (
        <button onClick={onFind} className="w-full rounded-lg border border-dashed bg-background px-4 py-6 text-center text-[13px] text-muted-foreground hover:text-foreground">
          {picked ? `${picked} is your venue. Find a venue to compare or enquire` : "No venues on your shortlist yet. Find a venue near you"}
        </button>
      )}
    </section>
  );
}

/** `only` is the open tab in tab mode: Overview holds the countdown and what's next, each other tab one section. Null shows the whole page. */
function Before({ event, now, day, s, only = null }: { event: Event; now: Date | null; day: string; s: Shared; only?: HomeTab | null }) {
  if (only && only !== "Overview") return <>{movable(only, event, now, s)}</>;
  return (
    <>
      <Hero event={event} now={now} day={day} s={s} />
      <Listings event={event} s={s} />
      <UpNextList event={event} onDone={s.onDone} onPick={s.setPicked} onCrew={s.live ? s.openCrew : null} />
      <ToSend event={event} going={s.pulse.going} live={!!s.live} onDone={s.onDone} onEmails={() => s.goTo("emails")} />
      {!only && s.order.map((id) => <Fragment key={id}>{movable(id, event, now, s)}</Fragment>)}
      <InHand items={s.inHand} />
    </>
  );
}

function Night({ now, onDone, agenda, openFile, programme, crew, onDoor, pulse: PULSE, inside }: { event: Event; now: Date | null; pulse: Pulse; inside: number; programme: ProgrammeSlot[]; crew: CrewMember[]; onDone: (t: string, undo?: () => void) => void; agenda: EventFile | null; openFile: (f: EventFile) => void; onDoor: () => void }) {
    const clock = now ? now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "--:--";
  // The slot running now: the last one that has started by the clock.
  const nowIndex = now ? programme.reduce((n, b, i) => (b.time <= clock ? i : n), -1) : -1;
  return (
    <>
      <section className="surface rounded-lg p-4 sm:p-5">
        <p className="text-[13px] text-muted-foreground">Checked in</p>
        <p className="mt-1 text-[40px] font-medium leading-none tracking-[-0.04em]"><AnimatedNumber value={inside} /><span className="text-lg text-muted-foreground"> / {PULSE.going}</span></p>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-track"><div className="h-full rounded-full bg-primary" style={{ width: `${pulseShare(inside, PULSE.going)}%` }} /></div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={onDoor} className="flex h-9 items-center justify-center gap-2 rounded-md rim text-[13px] font-medium"><ScanLine className="size-4" />Open door scanner</button>
          <button onClick={() => onDone("Message to everyone inside queued")} className="flex h-9 items-center justify-center gap-2 rounded-md rim-pale text-[13px] font-medium"><MessageSquareText className="size-4" />Message the room</button>
        </div>
      </section>
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Tonight</h2>
          <span className="flex items-center gap-3 text-[13px] tabular-nums text-muted-foreground">
            {agenda && <button onClick={() => openFile(agenda)} className="font-medium text-foreground underline-offset-4 hover:underline">Open agenda</button>}
            {clock}
          </span>
        </div>
        {!programme.length && <p className="rounded-lg border border-dashed bg-background px-4 py-6 text-center text-[13px] text-muted-foreground">No programme yet. Add slots from Programme.</p>}
        <ol className={cn("surface relative flex flex-col gap-1 rounded-lg p-3.5", !programme.length && "hidden")}>
          {programme.map((b, i) => (
            <li key={b.id} className="flex items-center gap-3 py-1.5">
              <span className={cn("size-1.5 shrink-0 rounded-full", i < nowIndex ? "bg-muted-foreground/30" : i === nowIndex ? "bg-primary" : "bg-border")} />
              <span className="w-12 tabular-nums text-muted-foreground">{b.time}</span>
              <span className={cn(i === nowIndex ? "font-semibold" : i < nowIndex ? "text-muted-foreground line-through" : "")}>{b.title}</span>
              {i === nowIndex && <span className="ml-auto text-xs font-medium text-primary">Now</span>}
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold">Crew on shift</h2>
        {!crew.some((c) => c.status === "confirmed") && <p className="rounded-lg border border-dashed bg-background px-4 py-6 text-center text-[13px] text-muted-foreground">No crew confirmed yet.</p>}
        <ul className={cn("surface divide-y rounded-lg", !crew.some((c) => c.status === "confirmed") && "hidden")}>
          {crew.filter((c) => c.status === "confirmed").map((c) => {
            const Icon = ROLE_ICON[c.role] ?? UsersRound;
            return (
              <li key={c.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <Icon className="size-4 text-muted-foreground" />
                <span className="font-medium">{c.name}</span>
                <span className="ml-auto truncate text-muted-foreground">{c.role}, {c.shift}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function After({ event, onDone, s: sh }: { event: Event; onDone: (t: string, undo?: () => void) => void; s: Shared }) {
  const live = !!sh.live;
  const inside = live ? sh.live?.home.data?.stats.checkedIn ?? 0 : 135;
  const metrics = live
    ? [{ v: pulseShare(inside, sh.pulse.going), s: "%", l: "turned up" }, { v: inside, s: "", l: "checked in" }, { v: sh.pulse.profiles, s: "", l: "profiles filled" }]
    : [{ v: 74, s: "%", l: "turned up" }, { v: 46, s: "", l: "intros made" }, { v: 31, s: "", l: "new contacts" }];
  const crewCount = sh.crew.filter((c) => c.status === "confirmed").length;
  const wrap = live
    ? [
      { t: `Thank you note to ${inside || sh.pulse.going} ${(inside || sh.pulse.going) === 1 ? "guest" : "guests"}`, d: "From your own inbox, checked by you first", a: "Write it", run: () => sh.goTo("emails") },
      ...(crewCount ? [{ t: `Thank your ${crewCount} crew`, d: "Hours and check ins from the night", a: "Open crew", run: sh.openCrew }] : []),
    ]
    : [{ t: "Thank you note to 135 guests", d: "With photos and next date", a: "Send thank you", run: () => onDone("Send thank you: sample only") }, { t: "Pay your 6 crew", d: "Hours logged on the night", a: "Review hours", run: () => onDone("Review hours: sample only") }, { t: "Report for Northwind Bank", d: "Turnout and who they met", a: "Open report", run: () => onDone("Open report: sample only") }];
  return (
    <>
      <section className="surface rounded-lg p-4 sm:p-5">
        <p className="text-[13px] text-muted-foreground">How {event.name} went</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {metrics.map((m) => (
            <div key={m.l}><p className="text-2xl font-medium tracking-tight"><AnimatedNumber value={m.v} />{m.s}</p><p className="mt-1 text-[13px] text-muted-foreground">{m.l}</p></div>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-2 border-t pt-4">
          {goalTargets(event, live ? { attendees: inside, intros: 0, sponsors: 0 } : { attendees: 135, intros: 46, sponsors: 1 }).map((t) => (
            <div key={t.label} className="flex items-center gap-2">
              {t.met ? <CheckCircle2 className="size-4 text-muted-foreground" /> : <TargetIcon className="size-4 text-primary" />}
              <span>{t.current} of {t.target} {t.label}</span>
              <span className="ml-auto text-muted-foreground">{t.met ? "Goal met" : `${t.share}%`}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold">Wrap up</h2>
        <div className="surface divide-y rounded-lg">
        {wrap.map((w) => (
          <div key={w.t} className="flex items-center gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1"><span className="block font-medium">{w.t}</span><span className="block text-[13px] text-muted-foreground">{w.d}</span></span>
            <button onClick={w.run} className="h-8 rounded-md rim-pale px-3 text-[13px] font-medium">{w.a}</button>
          </div>
        ))}
        </div>
      </section>
      <button onClick={() => (live ? window.location.assign("/onboarding") : onDone("New event started from this one"))} className="flex h-9 w-full items-center justify-center gap-2 rounded-md rim text-[13px] font-medium"><Repeat className="size-4" />Run it again</button>
    </>
  );
}
