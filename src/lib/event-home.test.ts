import { describe, expect, it } from "vitest";
import { SAMPLE_EVENT } from "@/lib/event";
import { SAMPLE_GUESTS, SAMPLE_LISTINGS, SAMPLE_OWED, askGuests, chipCount, countdown, eventStart, goalTargets, isPartifulLink, listedCount, moneySummary, phaseFor, pulseShare, stageFor, talkReply, upNext, venuesFor, waitingCount } from "@/lib/event-home";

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
    expect(askGuests(SAMPLE_GUESTS, "lagos").guests).toHaveLength(2);
    expect(askGuests(SAMPLE_GUESTS, "").guests).toHaveLength(SAMPLE_GUESTS.length);
    expect(chipCount(SAMPLE_GUESTS, "checked")).toBe(0);
  });
});
