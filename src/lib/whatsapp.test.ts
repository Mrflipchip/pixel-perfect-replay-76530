import { describe, expect, it } from "vitest";
import { SAMPLE_EVENT } from "./event";
import { applyLiveEvent, buttonId, changeSummary, confirmQuestion, eventUpdateFor, maskPhone, normalisePhone, parseButtonId, parseClock, parseDay, parseOrganiserText, parseWebhook, pickEvent, waLink } from "./whatsapp";

const NOW = new Date("2026-11-30T15:00:00Z"); // a Monday

describe("phones", () => {
  it("keeps digits with the country code", () => {
    expect(normalisePhone("+1 (646) 555-0100")).toBe("16465550100");
    expect(normalisePhone("0044 7700 900123")).toBe("447700900123");
    expect(normalisePhone("07700 900123")).toBeNull();
    expect(normalisePhone("12")).toBeNull();
  });
  it("masks all but the last four", () => expect(maskPhone("16465550100")).toBe("+•••••••0100"));
  it("builds a tap to chat link", () => expect(waLink("+1 555 0100 000", "Move the start to 7:30pm")).toBe("https://wa.me/15550100000?text=Move%20the%20start%20to%207%3A30pm"));
});

describe("reading a text", () => {
  const p = (t: string) => parseOrganiserText(t, NOW);
  it("start time", () => {
    expect(p("Move the start to 7:30pm")).toEqual({ kind: "start_time", value: "19:30" });
    expect(p("doors open at 7")).toEqual({ kind: "start_time", value: "19:00" });
    expect(p("start time 18.45")).toEqual({ kind: "start_time", value: "18:45" });
    expect(p("starts at 11am")).toEqual({ kind: "start_time", value: "11:00" });
  });
  it("date", () => {
    expect(p("Move it to Friday 12 Dec")).toEqual({ kind: "date", value: "2026-12-12" });
    expect(p("push it to friday")).toEqual({ kind: "date", value: "2026-12-04" });
    expect(p("change the date to December 18th")).toEqual({ kind: "date", value: "2026-12-18" });
    expect(p("move it to 3 Jan")).toEqual({ kind: "date", value: "2027-01-03" });
    expect(p("start on 12 Dec")).toEqual({ kind: "date", value: "2026-12-12" });
  });
  it("venue, capacity and notes", () => {
    expect(p("Venue is The Yard, Shoreditch")).toEqual({ kind: "venue", value: "The Yard, Shoreditch" });
    expect(p("change the venue to Brixton Hall.")).toEqual({ kind: "venue", value: "Brixton Hall" });
    expect(p("Capacity 120")).toEqual({ kind: "capacity", value: "120" });
    expect(p("make it 80 people")).toEqual({ kind: "capacity", value: "80" });
    expect(p("Tell everyone doors open at 7")).toEqual({ kind: "note", value: "doors open at 7" });
  });
  it("says nothing when unsure", () => {
    expect(p("thanks!")).toBeNull();
    expect(p("move it to soon")).toBeNull();
    expect(p("start at 25")).toBeNull();
  });
  it("clock and day edges", () => {
    expect(parseClock("12", undefined, "am")).toBe("00:00");
    expect(parseClock("12", "30", undefined)).toBe("12:30");
    expect(parseDay("2026-11-01", NOW)).toBeNull();
    expect(parseDay("next friday", NOW)).toBe("2026-12-11");
    expect(parseDay("31 feb", NOW)).toBeNull();
  });
});

describe("replies and buttons", () => {
  it("asks before changing", () => {
    expect(confirmQuestion({ kind: "start_time", value: "19:30" }, "Founders Night")).toContain("Change the start time of Founders Night to 7:30 PM?");
    expect(confirmQuestion({ kind: "note", value: "Bring ID" }, "X")).toContain("It won't be sent to anyone yet.");
    expect(changeSummary({ kind: "date", value: "2026-12-12" })).toBe("Date Sat 12 Dec 2026");
  });
  it("round trips button ids and rejects junk", () => {
    const id = "2f1c7a62-1b2c-4d3e-8f90-123456789abc";
    expect(parseButtonId(buttonId("confirm", id))).toEqual({ action: "confirm", changeId: id });
    expect(parseButtonId("confirm:not-a-uuid")).toBeNull();
    expect(parseButtonId("delete:" + id)).toBeNull();
  });
  it("writes only the right column", () => {
    expect(eventUpdateFor({ kind: "capacity", value: "120" })).toEqual({ capacity: 120 });
    expect(eventUpdateFor({ kind: "note", value: "hi" })).toBeNull();
  });
});

describe("webhook", () => {
  it("reads texts and button taps, skips status updates", () => {
    const body = { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: {
      contacts: [{ wa_id: "16465550100", profile: { name: "Julian" } }],
      messages: [
        { id: "wamid.1", from: "16465550100", type: "text", text: { body: "Capacity 120" } },
        { id: "wamid.2", from: "16465550100", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "confirm:x", title: "Confirm" } } },
        { id: "wamid.3", from: "16465550100", type: "image" },
        { id: "wamid.4", from: "bad", type: "text", text: { body: "x" } },
      ] } }, { field: "messages", value: { statuses: [{ id: "s" }] } }] }] };
    const got = parseWebhook(body);
    expect(got.map((m) => m.type)).toEqual(["text", "button", "other"]);
    expect(got[0]).toMatchObject({ from: "16465550100", name: "Julian", text: "Capacity 120" });
    expect(parseWebhook({ object: "page" })).toEqual([]);
  });
  it("sends texts to the soonest upcoming event", () => {
    const events = [{ id: "past", name: "a", event_date: "2026-10-01" }, { id: "late", name: "b", event_date: "2027-02-01" }, { id: "soon", name: "c", event_date: "2026-12-10" }];
    expect(pickEvent(events, NOW)?.id).toBe("soon");
    expect(pickEvent(events.slice(0, 1), NOW)?.id).toBe("past");
    expect(pickEvent([], NOW)).toBeNull();
  });
});

describe("event home", () => {
  it("puts texted details over the sample", () => {
    const e = applyLiveEvent(SAMPLE_EVENT, { name: "Ripple Test Night NYC", event_date: "2026-12-12", venue: "The Yard", city: "New York", capacity: 120, start_time: "19:30" });
    expect(e).toMatchObject({ name: "Ripple Test Night NYC", date: "2026-12-12", city: "New York", headcount: 120 });
    expect(e.programme[0]?.time).toBe("19:30");
    expect(e.venue.selected).toBe("The Yard");
  });
});
