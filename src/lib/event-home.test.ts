import { describe, expect, it } from "vitest";
import { SAMPLE_EVENT } from "@/lib/event";
import { countdown, eventStart, phaseFor, pulseShare, stageFor, talkReply, upNext, waitingCount } from "@/lib/event-home";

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
});
