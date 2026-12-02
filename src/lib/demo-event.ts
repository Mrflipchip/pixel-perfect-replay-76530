import { SAMPLE_EVENT, type Event } from "./event";
import { NEW_YORK_SAMPLE_VENUES as DEMO_VENUES, type CrewItem, type CrewMember, type EventFile, type Guest, type Listing, type Organiser, type Owed, type ProgrammeSlot, type Pulse } from "./event-home";
import type { InHandItem } from "./home-live";

/**
 * A made up event for filming the demo on /demo. Every guest, company and crew member here is invented,
 * every email is on example.com, and the faces are drawn (DiceBear notionists, CC0), never photos of real people.
 * Nothing in the organiser's own app reads this file.
 */

const FIRST = [
  "Maya", "Theo", "Ines", "Kwame", "Lena", "Rafael", "Noor", "Elliot", "Sana", "Marcus",
  "Iris", "Dev", "Camila", "Owen", "Hana", "Julian", "Zara", "Felix", "Amira", "Leo",
  "Priya", "Sam", "Nadia", "Oscar", "Yara", "Mateo", "Chloe", "Idris", "Ruby", "Kai",
  "Elena", "Tobi", "Mira", "Jonah", "Aisha", "Luca", "Freya", "Omar", "Talia", "Ezra",
  "Bea", "Arjun", "Sofia", "Malik", "Nina", "Hugo", "Lila", "Ravi", "Greta", "Andre",
  "Juno", "Kofi", "Esme", "Diego", "Wren", "Tariq", "Alma", "Nico", "Ada", "Bastian",
  "Rosa", "Kenji", "Leah", "Emeka", "Clara", "Milo", "Selin", "Rowan", "Dalia", "Finn",
  "Mei", "Isaac", "Lucia", "Ayo", "Vera", "Jude", "Paloma", "Cyrus", "Elsa", "Remy",
];
const LAST = [
  "Alvarez", "Brennan", "Castillo", "Daley", "Ekwueme", "Fontaine", "Gallo", "Haddad", "Ito", "Jansen",
  "Kowalski", "Lindqvist", "Mbatha", "Nakamura", "Okonjo", "Pereira", "Quinlan", "Rahman", "Silva", "Takahashi",
  "Ueda", "Varga", "Whitlock", "Xu", "Yilmaz", "Zamora", "Achebe", "Bianchi", "Chen", "Duarte",
  "Esposito", "Farouk", "Grant", "Hollis", "Iyer", "Joshi", "Kaplan", "Lowe", "Moreau", "Novak",
];
const ROLES: [role: string, industry: string, wants: string][] = [
  ["Content creator", "Content", "Brand deals for a cooking channel"],
  ["Product designer", "Design", "A small team to design for"],
  ["Social media manager", "Social", "Creators for a spring campaign"],
  ["Podcaster", "Audio", "Guests for a show about making things"],
  ["Creative technologist", "Creative tech", "People to build voice projects with"],
  ["Video editor", "Film", "A director to cut a short film for"],
  ["Brand designer", "Design", "Startups that need a name and a look"],
  ["Motion designer", "Design", "Studios hiring for title sequences"],
  ["Music producer", "Music", "Podcasters who need theme music"],
  ["Photographer", "Content", "Creators who need portraits"],
  ["Illustrator", "Design", "Picture book and editorial work"],
  ["Copywriter", "Content", "Brands with a voice to find"],
  ["Art director", "Design", "A studio to join next year"],
  ["Sound designer", "Audio", "Game and app teams"],
  ["Creative director", "Content", "Freelancers for a launch film"],
];
const COMPANIES = [
  "Studio Halcyon", "Brightloop Media", "Fernwood Audio", "Paper Moon Pods", "Kitepost", "Northlight Studio",
  "Oddfellow Creative", "Lanternhouse", "Small Hours Radio", "Gridline Design", "Marigold Works", "Tidewater Films",
  "Foxglove Labs", "Common Thread", "Wildtype Studio", "Bluebird Social", "Saltbox Media", "Honeycomb Digital",
  "Quarry Lane", "Juniper Sound", "Freelance", "Freelance",
];

const pad = (n: number) => String(n).padStart(2, "0");
/** The drawn face for one person, made ahead of time into public/demo/faces. */
export const demoFace = (id: string) => `/demo/faces/${id}.svg`;

/** 80 invited guests: 72 going, 8 not replied yet. A few still lack details, so the lookup has something to show. */
export const DEMO_GUESTS: Guest[] = FIRST.map((first, i) => {
  const id = `g${pad(i + 1)}`;
  const [role, industry, wants] = ROLES[i % ROLES.length]!;
  const missing = i % 13 === 7;
  const details = { role, company: COMPANIES[(i * 5 + 2) % COMPANIES.length]!, industry, wants, photo: "csv" as const, photoUrl: demoFace(id) };
  return {
    id,
    name: `${first} ${LAST[(i * 7 + 3) % LAST.length]}`,
    role: missing ? "" : role,
    company: missing ? "" : COMPANIES[(i * 5 + 2) % COMPANIES.length]!,
    industry: missing ? "" : industry,
    status: i % 10 === 9 ? "invited" : "going",
    vip: [2, 11, 23, 38, 54].includes(i),
    wants: missing ? "" : wants,
    enriched: !missing,
    ...(missing ? { found: details } : { photo: details.photo, photoUrl: details.photoUrl }),
  };
});

/** Three sponsor contacts, kept apart from the 80 guests. */
export const DEMO_SPONSORS: Guest[] = [
  { id: "s1", name: "Celeste Marlowe", role: "Head of partnerships", company: "Brightloop Media", industry: "Content", status: "contact", vip: false, wants: "Reach with working creators", enriched: true, photo: "csv", photoUrl: demoFace("s1"), sponsor: { tier: "Headline", stage: "talking", amount: 2000 } },
  { id: "s2", name: "Gideon Park", role: "Marketing lead", company: "Juniper Sound", industry: "Audio", status: "contact", vip: false, wants: "Podcasters trying new gear", enriched: true, photo: "csv", photoUrl: demoFace("s2"), sponsor: { tier: "Partner", stage: "confirmed", amount: 750 } },
  { id: "s3", name: "Imogen Reyes", role: "Community manager", company: "Honeycomb Digital", industry: "Creative tech", status: "contact", vip: false, wants: "Designers for a beta", enriched: true, photo: "csv", photoUrl: demoFace("s3"), sponsor: { tier: "Partner", stage: "not-contacted", amount: 750 } },
];

export const DEMO_PEOPLE: Guest[] = [...DEMO_GUESTS, ...DEMO_SPONSORS];

const items = (...l: [string, boolean][]): CrewItem[] => l.map(([label, done], i) => ({ id: `c${i}`, label, done }));
const slotItems = (id: string, ...l: [string, boolean][]): CrewItem[] => l.map(([label, done], i) => ({ id: `${id}-${i}`, label, done }));

/** Four crew, all invented, all on example.com. The door is one person short, so "What's left" has something to say. */
export const DEMO_CREW: CrewMember[] = [
  { id: "cr1", name: "Harper Quill", role: "Door and check in", status: "confirmed", shift: "17:30 to 19:30", doing: "Checking names at the door", about: "harper.quill@example.com, helped at your last two nights", from: "Your crowd, 2 events helped", checklist: items(["Confirm shift", true], ["Add a phone number for the night", true], ["Read the door brief", true]) },
  { id: "cr2", name: "Desmond Achterberg", role: "Bar", status: "confirmed", shift: "18:00 to 21:00", doing: "Running the drinks table", about: "des.achterberg@example.com, works events at a gallery", from: "Sign up page", checklist: items(["Confirm shift", true], ["Add a phone number for the night", false], ["Read the bar brief", true]) },
  { id: "cr3", name: "Lottie Fairweather", role: "Hosts", status: "confirmed", shift: "18:00 to 21:00", doing: "Welcoming newcomers and making introductions", about: "lottie.f@example.com, runs a creators' meetup", from: "Crew pool", checklist: items(["Confirm shift", true], ["Read the host brief", false]) },
  { id: "cr4", name: "Benji Okoro", role: "Photos", status: "invited", shift: "18:00 to 20:30", doing: "Asked to photograph the room", about: "benji.okoro@example.com, shoots for a music blog", from: "Invited by you on Mon", checklist: items(["Confirm shift", false], ["Share a portfolio link", true]) },
];

export const DEMO_PROGRAMME: ProgrammeSlot[] = [
  { id: "p1", time: "18:00", end: "18:45", title: "Doors open, drinks and bites", kind: "doors", where: "Front room", who: [], crew: "Harper Quill", checklist: slotItems("p1", ["Guest list on the door", true], ["Drinks and bites ordered", true]) },
  { id: "p2", time: "18:45", end: "19:00", title: "Welcome", kind: "talk", where: "Main room", who: ["You"], checklist: slotItems("p2", ["Welcome notes written", false]) },
  { id: "p3", time: "19:00", end: "19:30", title: "Show and tell: three creators", kind: "talk", where: "Main room", who: [], crew: "Lottie Fairweather", checklist: slotItems("p3", ["Three creators confirmed", false], ["Slides in by Tuesday", false]) },
  { id: "p4", time: "19:30", end: "20:45", title: "Open floor and music", kind: "networking", where: "Main room and bar", who: [], crew: "Lottie Fairweather", checklist: slotItems("p4", ["Playlist ready", true]) },
  { id: "p5", time: "20:45", end: "21:00", title: "Take home gifts and close", kind: "close", where: "Front room", who: [], checklist: slotItems("p5", ["Gift bags packed", false]) },
];

/** The demo event: Thursday 10 December, 80 guests in New York. */
export const DEMO_EVENT: Event = {
  ...SAMPLE_EVENT,
  name: "ElevenCreative After Hours: New York",
  status: "Ready",
  date: "2026-12-10",
  city: "New York",
  headcount: 80,
  nextDeadline: { label: "Pick your venue", date: "2026-12-04" },
  goals: { outcome: "Bring creatives together", audience: "Creators and designers in New York", metrics: ["80 guests", "20 new faces", "2 sponsors"] },
  money: { budget: 4000, ticketPrice: 55, costs: [{ label: "Venue", amount: 1800 }, { label: "Drinks and bites", amount: 1100 }, { label: "Take home gifts", amount: 400 }] },
  venue: { shortlist: DEMO_VENUES.map((v) => ({ name: v.name, capacity: v.capacity, price: v.price, area: v.area })), selected: null },
  sponsors: {
    tiers: [{ name: "Headline", amount: 2000, slots: 1 }, { name: "Partner", amount: 750, slots: 2 }],
    prospects: [
      { company: "Brightloop Media", tier: "Headline", contact: "Celeste Marlowe", stage: "Talking" },
      { company: "Juniper Sound", tier: "Partner", contact: "Gideon Park", stage: "Confirmed" },
      { company: "Honeycomb Digital", tier: "Partner", contact: "Imogen Reyes", stage: "Not contacted" },
    ],
  },
  volunteers: { roles: [{ role: "Door and check in", needed: 2, filled: 1 }, { role: "Bar", needed: 1, filled: 1 }, { role: "Hosts", needed: 1, filled: 1 }, { role: "Photos", needed: 1, filled: 0 }] },
  programme: DEMO_PROGRAMME.map((s) => ({ time: s.time, title: s.title, speaker: s.who.join(", ") })),
  todos: [{ id: "t1", text: "Order the take home gifts", panel: "money", done: false }],
  actions: [
    { id: "a1", kind: "email", panel: "venue", title: "Venue enquiry to Orchard Street Loft", to: "events@orchardloft.example.com", body: "Hello, we would love to hold an evening for about 80 creatives on Thursday 10 December. Is the loft free from 5pm?", status: "draft" },
    { id: "a2", kind: "email", panel: "volunteers", title: "Crew call out for one more door helper", to: "Your crew list", body: "We need one more person on the door on Thursday from 17:30. Reply if you can help.", status: "draft" },
  ],
};

export const DEMO_PULSE: Pulse = { going: 72, capacity: 80, replied: 76, invited: 80, profiles: 64, newThisWeek: 18 };

export const DEMO_LISTINGS: Listing[] = [
  { platform: "Luma", status: "live", detail: "72 going", url: "https://luma.com/nycafterhours" },
  { platform: "Eventbrite", status: "missing", detail: "Paste your Eventbrite link" },
  { platform: "Partiful", status: "missing", detail: "Paste your Partiful link" },
];

export const DEMO_IN_HAND: InHandItem[] = [
  { kind: "guests", text: "80 guests on your list, brought in from your ticket page" },
  { kind: "crew", text: "3 crew confirmed, shift emails sent" },
  { kind: "mail", text: "Guest reminder goes out Tue 8 Dec at 10:00" },
];

export const DEMO_ORGANISER: Organiser = { name: "Julian", org: "Mangooo", role: "Organiser", city: "New York", kinds: ["Networking", "Community"], size: "m" };

export const DEMO_FILES: EventFile[] = [
  { id: "f1", name: "Running order.pdf", group: "Agenda", size: "120 KB", where: "Shows on the night screen" },
  { id: "f2", name: "Guest list.csv", group: "Other", size: "14 KB", where: "Brought into People" },
];

export const DEMO_OWED: Owed[] = [{ who: "Juniper Sound", what: "Partner sponsor, confirmed", amount: 750 }];

/** The cover from the event's ticket page, shown beside the countdown. */
export const DEMO_POSTER = "https://images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,dpr=2,background=white,quality=75,width=400,height=400/uploads/g5/627ada9d-fbdf-4677-a228-2f1136992a6b.png";

/** Everything the event home needs to show the demo instead of the organiser's saved event. */
export type DemoHome = {
  people: Guest[]; crew: CrewMember[]; programme: ProgrammeSlot[]; pulse: Pulse; listings: Listing[];
  inHand: InHandItem[]; organiser: Organiser; files: EventFile[]; owed: Owed[]; poster: string | null;
};

export const DEMO_HOME: DemoHome = {
  people: DEMO_PEOPLE, crew: DEMO_CREW, programme: DEMO_PROGRAMME, pulse: DEMO_PULSE, listings: DEMO_LISTINGS,
  inHand: DEMO_IN_HAND, organiser: DEMO_ORGANISER, files: DEMO_FILES, owed: DEMO_OWED, poster: DEMO_POSTER,
};
