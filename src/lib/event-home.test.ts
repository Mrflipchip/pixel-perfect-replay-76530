import { describe, expect, it } from "vitest";
import { SAMPLE_EVENT } from "@/lib/event";
import { SAMPLE_EVENT as SE } from "@/lib/event";
import { mapboxToken, mapboxLight, MAPBOX_STYLE, pinCaption, venueBounds, SAMPLE_VENUES as VENUES_FOR_MAP } from "@/lib/event-home";
import { filesFromOnboarding, organiserFromFacts, sectionOrder, tailorsHome, MOVABLE_SECTIONS, addDays, crewSummary, dueLabel, fillPlan, inView, monthGrids, sponsorChipMatch, sponsorSummary, timelineFor, upcomingMilestones, SAMPLE_GUESTS, SAMPLE_LISTINGS, SAMPLE_OWED, askGuests, chipCount, countdown, eventStart, goalTargets, isPartifulLink, listedCount, moneySummary, phaseFor, pulseShare, stageFor, sponsorGoal, sponsorTiers, fileAsked, fileGroupFor, isPosterImage, fileSize, homeLeads, initialsOf, SAMPLE_ORGANISER, talkAnswer, talkReply, talkShow, upNext, venuesFor, waitingCount } from "@/lib/event-home";

const at = (s: string) => new Date(s);

describe("event home", () => {
  it("starts at doors on the event day", () => {
    const d = eventStart(SAMPLE_EVENT);
    expect(d.getDate()).toBe(10);
    expect(d.getHours()).toBe(18);
  });

  it("picks the phase from the date", () => {
    expect(phaseFor(SAMPLE_EVENT, at("2026-11-29T12:00:00"))).toBe("before");
    expect(phaseFor(SAMPLE_EVENT, at("2026-12-10T20:00:00"))).toBe("night");
    expect(phaseFor(SAMPLE_EVENT, at("2026-12-11T02:00:00"))).toBe("night");
    expect(phaseFor(SAMPLE_EVENT, at("2026-12-12T09:00:00"))).toBe("after");
  });

  it("counts down to doors", () => {
    const c = countdown(at("2026-12-10T18:00:00"), at("2026-11-29T17:30:15"));
    expect(c).toEqual({ days: 11, hours: 0, minutes: 29, seconds: 45, past: false });
    expect(countdown(at("2026-12-10T18:00:00"), at("2026-12-10T19:00:00")).past).toBe(true);
  });

  it("names the stage", () => {
    expect(stageFor(60).name).toBe("Shape it");
    expect(stageFor(30).name).toBe("Book it");
    expect(stageFor(11).name).toBe("Fill the room");
    expect(stageFor(3).name).toBe("Final week");
  });

  it("shows at most three things, approvals first", () => {
    const items = upNext(SAMPLE_EVENT);
    expect(items).toHaveLength(3);
    expect(items[0]?.kind).toBe("approve");
    expect(waitingCount(SAMPLE_EVENT)).toBeGreaterThan(3);
  });

  it("drops finished items and moves the next one up", () => {
    const first = upNext(SAMPLE_EVENT)[0]!;
    const after = upNext(SAMPLE_EVENT, [first.id]);
    expect(after.map((i) => i.id)).not.toContain(first.id);
    expect(after).toHaveLength(3);
  });

  it("asks for a venue choice until one is picked", () => {
    const all = upNext(SAMPLE_EVENT, [], Infinity);
    expect(all.some((i) => i.id === "choose-venue")).toBe(true);
    const picked = { ...SAMPLE_EVENT, venue: { ...SAMPLE_EVENT.venue, selected: "The Yard" } };
    expect(upNext(picked, [], Infinity).some((i) => i.id === "choose-venue")).toBe(false);
  });

  it("matches talk bar requests to a card", () => {
    expect(talkReply("Remind people who haven't replied", SAMPLE_EVENT, 1).action).toBe("Send reminder");
    expect(talkReply("find door help", SAMPLE_EVENT, 2).action).toBe("Send to your crew list");
    expect(talkReply("how are ticket sales?", SAMPLE_EVENT, 3).title).toMatch(/going/);
    expect(talkReply("book a DJ", SAMPLE_EVENT, 4).title).toBe("Added to your list");
  });

  it("answers questions with the right card and sends asks to a draft", () => {
    const cases: [string, ReturnType<typeof talkShow>][] = [
      ["What's happening?", "overview"],
      ["catch me up", "overview"],
      ["How many days left?", "countdown"],
      ["when is my event", "countdown"],
      ["Bring up my Luma", "listings"],
      ["show my eventbrite", "listings"],
      ["What should I do next?", "next"],
      ["next steps", "next"],
      ["bring up my CRM", "people"],
      ["who's coming", "people"],
      ["How are ticket sales?", "tickets"],
      ["show me sponsors", "sponsors"],
      ["how's the budget", "money"],
      ["show the timeline", "timeline"],
      ["crew status", "crew"],
      ["give me a status update", "overview"],
      ["how's my crew", "crew"],
      ["I need a venue", "venue"],
      ["Bring up my agenda", "files"],
      ["where is the sponsor deck", "files"],
      ["show my files", "files"],
      ["Remind people who haven't replied", null],
      ["Find 2 more door helpers", null],
      ["follow up with sponsors", null],
      ["book a DJ", null],
    ];
    for (const [q, want] of cases) expect([q, talkShow(q)]).toEqual([q, want]);
    expect(talkAnswer("Bring up my Luma", SAMPLE_EVENT, 7)).toEqual({ kind: "show", id: "s7", show: "listings", asked: "Bring up my Luma" });
    const d = talkAnswer("Remind people who haven't replied", SAMPLE_EVENT, 8);
    expect(d.kind === "draft" && d.reply.action).toBe("Send reminder");
  });

  it("tailors what the home leads with from the organiser's profile", () => {
    expect(homeLeads(SAMPLE_ORGANISER)).toEqual(["People", "Listings", "Crew", "Sponsors"]);
    expect(homeLeads({ kinds: ["Conference"], size: "s" })).toEqual(["Programme", "Sponsors"]);
    expect(homeLeads({ kinds: [], size: "m" })).toEqual(["Listings", "People", "Venue"]);
    expect(homeLeads({ kinds: ["Dinner", "Party", "Workshop"], size: "xl" })).toHaveLength(4);
    expect(initialsOf("Kemi Adeyemi")).toBe("KA");
    expect(initialsOf("  ade  ")).toBe("A");
  });

  it("sorts new files by name and finds the one a question asks for", () => {
    expect(fileGroupFor("Founders Night Agenda v3.pdf")).toBe("Agenda");
    expect(fileGroupFor("run of show.docx")).toBe("Agenda");
    expect(fileGroupFor("Dec newsletter.docx")).toBe("Newsletters");
    expect(fileGroupFor("welcome booklet.pdf")).toBe("Booklets");
    expect(fileGroupFor("Partnership deck.key")).toBe("Sponsor decks");
    expect(fileGroupFor("venue photo.jpg")).toBe("Other");
    expect(fileGroupFor("Founders Night poster.png")).toBe("Posters");
    expect(isPosterImage("Event flyer.jpg", "image/jpeg")).toBe(true);
    expect(isPosterImage("poster.pdf", "application/pdf")).toBe(false);
    expect(isPosterImage("venue photo.jpg", "image/jpeg")).toBe(false);
    expect(fileAsked("Bring up my agenda")).toBe("Agenda");
    expect(fileAsked("show my files")).toBeNull();
    expect(fileSize(2_400_000)).toBe("2.4 MB");
    expect(fileSize(180_000)).toBe("180 KB");
    expect(fileSize(10)).toBe("1 KB");
  });

  it("fills sponsor tiers from the people list and reads the sponsor goal", () => {
    const tiers = sponsorTiers(SAMPLE_EVENT, SAMPLE_GUESTS);
    expect(tiers.map((t) => t.name)).toEqual(["Headline", "Partner", "Friend"]);
    const friend = tiers.find((t) => t.name === "Friend")!;
    expect(friend.confirmed.map((g) => g.company)).toContain("Brightline Legal");
    expect(friend.open).toBe(friend.slots - friend.confirmed.length);
    expect(tiers.find((t) => t.name === "Headline")!.talking.map((g) => g.company)).toContain("Northwind Bank");
    expect(sponsorGoal(SAMPLE_EVENT)).toBe(3);
    expect(sponsorGoal({ ...SAMPLE_EVENT, goals: { ...SAMPLE_EVENT.goals, metrics: ["250 attendees"] } })).toBeNull();
  });

  it("keeps shares between 0 and 100", () => {
    expect(pulseShare(182, 250)).toBe(73);
    expect(pulseShare(300, 250)).toBe(100);
    expect(pulseShare(5, 0)).toBe(0);
  });

  it("puts payments to make in Up next", () => {
    const all = upNext(SAMPLE_EVENT, [], Infinity);
    const pay = all.find((i) => i.kind === "pay");
    expect(pay?.title).toBe("Pay catering deposit");
    expect(pay?.detail).toMatch(/£200/);
  });

  it("leads venue choices with the area", () => {
    const choose = upNext(SAMPLE_EVENT, [], Infinity).find((i) => i.id === "choose-venue");
    expect(choose?.detail.startsWith("Shoreditch")).toBe(true);
    const vs = venuesFor(SAMPLE_EVENT);
    expect(vs.map((v) => v.area)).toEqual(["Shoreditch", "Brixton", "Kings Cross"]);
    expect(vs.every((v) => v.x >= 0 && v.x <= 100 && v.y >= 0 && v.y <= 100)).toBe(true);
  });

  it("only accepts a real Partiful link", () => {
    expect(isPartifulLink("https://partiful.com/e/abc123")).toBe(true);
    expect(isPartifulLink("https://partiful.com/")).toBe(false);
    expect(isPartifulLink("https://partiful.com.evil.example/e/1")).toBe(false);
    expect(isPartifulLink("partiful")).toBe(false);
    expect(listedCount(SAMPLE_LISTINGS)).toBe(2);
  });

  it("turns goals into targets", () => {
    const ts = goalTargets(SAMPLE_EVENT, { attendees: 182, intros: 46, sponsors: 1 });
    expect(ts.map((t) => t.label)).toEqual(["attendees", "intros made", "sponsors"]);
    expect(ts[0]).toMatchObject({ target: 250, current: 182, share: 73, met: false });
    expect(ts[1]?.met).toBe(true);
  });

  it("sums money into one answer", () => {
    const m = moneySummary(SAMPLE_EVENT, 182, SAMPLE_OWED);
    expect(m.tickets).toBe(2730);
    expect(m.costs).toBe(1700);
    expect(m.profit).toBe(1030);
    expect(m.owedTotal).toBe(1825);
    expect(m.ifPaid).toBe(2855);
  });

  it("answers plain questions about guests", () => {
    expect(askGuests(SAMPLE_GUESTS, "Who hasn't replied?").guests.every((g) => g.status === "invited")).toBe(true);
    const f = askGuests(SAMPLE_GUESTS, "Founders in fintech");
    expect(f.guests.map((g) => g.name)).toEqual(["Kofi Asante"]);
    expect(f.label).toBe("founders, in fintech");
    expect(askGuests(SAMPLE_GUESTS, "Show VIPs").guests).toHaveLength(3);
    expect(askGuests(SAMPLE_GUESTS, "lagos").guests).toHaveLength(3);
    expect(askGuests(SAMPLE_GUESTS, "").guests).toHaveLength(SAMPLE_GUESTS.length);
    expect(chipCount(SAMPLE_GUESTS, "checked")).toBe(0);
  });

  it("keeps guests and sponsor contacts in one list with views", () => {
    expect(SAMPLE_GUESTS.filter((p) => inView(p, "guests"))).toHaveLength(12);
    expect(SAMPLE_GUESTS.filter((p) => inView(p, "sponsors"))).toHaveLength(5);
    expect(SAMPLE_GUESTS.filter((p) => inView(p, "everyone"))).toHaveLength(15);
    expect(chipCount(SAMPLE_GUESTS, "all")).toBe(12);
    expect(SAMPLE_GUESTS.filter((p) => sponsorChipMatch(p, "talking")).map((p) => p.id)).toEqual(["g1", "s1"]);
    expect(askGuests(SAMPLE_GUESTS, "Sponsors in talks").guests.map((p) => p.id)).toEqual(["g1", "s1"]);
    expect(askGuests(SAMPLE_GUESTS, "Who is missing details?").guests.map((p) => p.id)).toEqual(["g5", "g9", "g12", "s3"]);
  });

  it("sums sponsor money, counting only what is confirmed", () => {
    expect(sponsorSummary(SAMPLE_GUESTS)).toEqual({ total: 5, confirmed: 1, talking: 2, notContacted: 2, confirmedAmount: 150, possibleAmount: 2000 });
    expect(sponsorSummary([])).toMatchObject({ total: 0, confirmedAmount: 0 });
  });

  it("fills details from LinkedIn first and a company site as backup", () => {
    const femi = SAMPLE_GUESTS.find((p) => p.id === "s3")!;
    const first = fillPlan(femi, 0);
    expect(first.result).toEqual({ ok: false, reason: "No LinkedIn profile found" });
    expect(fillPlan(femi, 1).result).toEqual({ ok: true, role: "Owner", source: "Company site" });
    const nia = SAMPLE_GUESTS.find((p) => p.id === "g5")!;
    const plan = fillPlan(nia, 0);
    expect(plan.steps[0]).toBe("Searching LinkedIn for Nia Adeyemi");
    expect(plan.result).toEqual({ ok: true, role: "Product manager", source: "LinkedIn" });
  });

  it("builds a timeline counted back from the event day", () => {
    const now = new Date(2026, 10, 29, 12);
    const ms = timelineFor(SE, now, ["page", "invites"]);
    expect(ms.map((m) => m.date)).toEqual(["2026-10-31", "2026-11-20", "2026-12-03", "2026-12-05", "2026-12-07", "2026-12-08", "2026-12-10"]);
    expect(ms.map((m) => m.status)).toEqual(["done", "done", "next", "later", "later", "later", "later"]);
    expect(upcomingMilestones(ms).map((m) => m.id)).toEqual(["venue", "sponsors"]);
    const late = timelineFor(SE, new Date(2026, 11, 4, 12), ["page", "invites"]);
    expect(late.find((m) => m.id === "venue")?.status).toBe("late");
    expect(late.find((m) => m.id === "sponsors")?.status).toBe("next");
    expect(dueLabel("2026-12-03", now)).toBe("in 4 days");
    expect(dueLabel("2026-11-30", now)).toBe("tomorrow");
    expect(dueLabel("2026-11-27", now)).toBe("2 days late");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
  });

  it("lays out month grids Monday first", () => {
    const g = monthGrids("2026-11-29", "2026-12-10");
    expect(g.map((m) => m.label)).toEqual(["November 2026", "December 2026"]);
    expect(g[1]?.weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(g[0]?.weeks.every((w) => w.length === 7)).toBe(true);
    expect(monthGrids("2026-01-01", "2026-12-01", 3)).toHaveLength(3);
  });

  it("counts crew shifts apart from people", () => {
    expect(crewSummary(SE)).toEqual({ needed: 8, filled: 5, open: 3, full: false });
  });
});

describe("Mapbox venue map", () => {
  it("only takes a public key", () => {
    expect(mapboxToken("pk.abc")).toBe("pk.abc");
    expect(mapboxToken("  pk.abc \n")).toBe("pk.abc");
    expect(mapboxToken("sk.secret")).toBeNull();
    expect(mapboxToken("")).toBeNull();
    expect(mapboxToken(undefined)).toBeNull();
  });
  it("matches the home screen's light and dark modes", () => {
    expect(MAPBOX_STYLE).toBe("mapbox://styles/mapbox/standard");
    expect(mapboxLight(false)).toBe("day");
    expect(mapboxLight(true)).toBe("night");
    expect(pinCaption({ area: "Shoreditch", capacity: 300 })).toBe("Shoreditch, fits 300");
  });
  it("fits every venue with room around them", () => {
    const b = venueBounds(VENUES_FOR_MAP);
    expect(b).not.toBeNull();
    const [[w, s], [e, n]] = b!;
    for (const v of VENUES_FOR_MAP) {
      expect(v.lng).toBeGreaterThan(w);
      expect(v.lng).toBeLessThan(e);
      expect(v.lat).toBeGreaterThan(s);
      expect(v.lat).toBeLessThan(n);
    }
    expect(venueBounds([])).toBeNull();
  });
});

describe("Home tailored by onboarding", () => {
  it("builds the organiser profile from the answers", () => {
    const o = organiserFromFacts({ kind: "Meetup", people: "120", help: "Finding sponsors, Volunteers" }, SAMPLE_ORGANISER);
    expect(o.kinds).toEqual(["Community"]);
    expect(o.size).toBe("l");
    expect(o.help).toEqual(["Finding sponsors", "Volunteers"]);
    expect(organiserFromFacts({ kind: "Open", people: "Open" }, SAMPLE_ORGANISER)).toMatchObject({ kinds: SAMPLE_ORGANISER.kinds, size: SAMPLE_ORGANISER.size, help: [] });
    expect(organiserFromFacts({ people: "30" }, SAMPLE_ORGANISER).size).toBe("s");
  });
  it("leads with what they asked for help with", () => {
    const leads = homeLeads(organiserFromFacts({ kind: "Party", help: "Finding a venue, Budget" }, SAMPLE_ORGANISER));
    expect(leads.slice(0, 2)).toEqual(["Venue", "Money"]);
    expect(sectionOrder(leads).slice(0, 3)).toEqual(["Venue", "Money", "Crew"]);
    expect(sectionOrder([])).toEqual([...MOVABLE_SECTIONS]);
    expect(sectionOrder(["Sponsors", "People"]).filter((s) => s === "People")).toHaveLength(1);
  });
  it("only tailors when onboarding said something", () => {
    expect(tailorsHome({})).toBe(false);
    expect(tailorsHome({ kind: "Open" })).toBe(false);
    expect(tailorsHome({ help: "Programme" })).toBe(true);
  });
  it("sorts onboarding files into the Files card", () => {
    const fs = filesFromOnboarding([{ id: "a", name: "Run of show.pdf", bytes: 2048 }, { id: "b", name: "Sponsor deck.pptx", bytes: 3_000_000 }], (id) => (id === "a" ? "blob:x" : undefined));
    expect(fs.map((f) => f.group)).toEqual(["Agenda", "Sponsor decks"]);
    expect(fs[0]?.url).toBe("blob:x");
    expect(fs[1] && "url" in fs[1]).toBe(false);
  });
});

import { SAMPLE_CREW, crewByRole, crewReminder, crewShifts, crewTodoLine, crewTodoSummary, toggleCrewItem } from "@/lib/event-home";

describe("Crew panel", () => {
  it("counts confirmed people as filled places, not invited ones", () => {
    const roles = crewByRole(SE, SAMPLE_CREW);
    expect(roles.map((r) => [r.role, r.filled, r.needed, r.open])).toEqual([
      ["Door and check in", 2, 4, 2],
      ["Hosts", 3, 3, 0],
      ["Photography", 0, 1, 1],
    ]);
    expect(crewShifts(SE, SAMPLE_CREW)).toEqual({ needed: 8, filled: 5, open: 3, full: false });
  });

  it("sums what crew still need to fill in", () => {
    expect(crewTodoSummary(SAMPLE_CREW)).toEqual({ people: 3, items: 6, invited: 1 });
    expect(crewTodoLine(SAMPLE_CREW)).toBe("Leo, Daniel and Jonah have 6 things to fill in");
  });

  it("ticking Confirm shift confirms an invited person and fills the place", () => {
    const jonah = SAMPLE_CREW.find((c) => c.name === "Jonah Feld")!;
    const confirm = jonah.checklist.find((x) => x.label === "Confirm shift")!;
    const after = toggleCrewItem(SAMPLE_CREW, jonah.id, confirm.id);
    expect(after.find((c) => c.id === jonah.id)!.status).toBe("confirmed");
    expect(crewByRole(SE, after).find((r) => r.role === "Photography")!.open).toBe(0);
    expect(toggleCrewItem(after, jonah.id, confirm.id).find((c) => c.id === jonah.id)!.status).toBe("invited");
  });

  it("writes a reminder only for what is still open", () => {
    expect(crewReminder(SAMPLE_CREW.find((c) => c.name === "Leo Martins")!)).toBe("Reminder to Leo to add a phone number for the night and pick a T shirt size");
    expect(crewReminder(SAMPLE_CREW.find((c) => c.name === "Amara Osei")!)).toBeNull();
  });
});

describe("Programme page", () => {
  it("sums up the night and flags the slot with no speaker", async () => {
    const { SAMPLE_PROGRAMME, programmeSummary, programmeLine } = await import("@/lib/event-home");
    const s = programmeSummary(SAMPLE_PROGRAMME);
    expect(s.start).toBe("18:00");
    expect(s.end).toBe("21:30");
    expect(s.slots).toBe(5);
    expect(s.needSpeaker).toEqual(["Fireside chat"]);
    expect(programmeLine(SAMPLE_PROGRAMME)).toBe("Fireside chat still needs a speaker");
  });
  it("moves a slot and everything after it, leaving earlier slots alone", async () => {
    const { SAMPLE_PROGRAMME, shiftFrom } = await import("@/lib/event-home");
    const moved = shiftFrom(SAMPLE_PROGRAMME, "p3", 15);
    expect(moved.find((x) => x.id === "p2")?.time).toBe("18:45");
    expect(moved.find((x) => x.id === "p3")).toMatchObject({ time: "19:15", end: "20:00" });
    expect(moved.find((x) => x.id === "p5")).toMatchObject({ time: "21:30", end: "21:45" });
  });
  it("adds a slot in time order and ticks items off", async () => {
    const { SAMPLE_PROGRAMME, addSlot, toggleSlotItem } = await import("@/lib/event-home");
    const added = addSlot(SAMPLE_PROGRAMME, "19:50", "Sponsor spotlight");
    const i = added.findIndex((x) => x.title === "Sponsor spotlight");
    expect(added[i - 1]?.id).toBe("p3");
    expect(added[i]).toMatchObject({ end: "20:05" });
    const p1 = SAMPLE_PROGRAMME[0]!;
    const open = p1.checklist.find((x) => !x.done)!;
    expect(toggleSlotItem(SAMPLE_PROGRAMME, "p1", open.id)[0]!.checklist.find((x) => x.id === open.id)?.done).toBe(true);
  });
  it("opens the programme card from the talk bar", () => {
    expect(talkShow("who's speaking tonight?")).toBe("programme");
    expect(talkShow("What's left before Thursday?")).toBe("next");
    expect(talkShow("what is still left to do")).toBe("next");
    expect(talkShow("show me the running order")).toBe("programme");
  });
});

describe("fillPlan without a company", () => {
  it("never shows an empty company name", async () => {
    const { fillPlan: plan } = await import("./event-home");
    const p = { id: "x", name: "Ana", role: "", company: "", industry: "", status: "going" as const, vip: false, wants: "", enriched: false };
    expect(plan(p, 0).steps).toEqual(["Searching LinkedIn for Ana", "Checking their work email"]);
  });
});

describe("withFound", () => {
  it("puts what a lookup found on the person and drops the stash", async () => {
    const { withFound: put } = await import("./event-home");
    const g = { id: "x", name: "Ana", role: "", company: "", industry: "", status: "going" as const, vip: false, wants: "", enriched: false, found: { role: "Designer", company: "Fern", industry: "Design", wants: "Peers", photoUrl: "/f.svg" } };
    const r = put(g, "Designer");
    expect(r).toMatchObject({ role: "Designer", company: "Fern", enriched: true, photoUrl: "/f.svg" });
    expect("found" in r).toBe(false);
  });
});

describe("asking about people", () => {
  it("offers the industry these people work in and never matches on a blank industry", async () => {
    const { askGuests: ask, askSuggestions: offer } = await import("./event-home");
    const g = (id: string, industry: string, vip = false) => ({ id, name: id, role: "Designer", company: "Co", industry, status: "going" as const, vip, wants: "", enriched: !!industry });
    const people = [g("a", "Design", true), g("b", "Design"), g("c", "Audio"), g("d", "")];
    expect(offer("guests", people)[1]).toBe("Who's in design?");
    expect(offer("everyone", people)[2]).toBe("Design");
    expect(ask(people, "Show VIPs").guests.map((p) => p.id)).toEqual(["a"]);
    expect(ask(people, "Who's in design?").guests.map((p) => p.id)).toEqual(["a", "b"]);
  });
});
