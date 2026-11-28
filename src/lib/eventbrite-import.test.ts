import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/eventbrite-sample-nyc.csv?raw";
import { MAX_BYTES, MAX_ROWS, mapEventbriteApiAttendee, mapEventbriteRow, mapEventbriteRows, normaliseHeader, parseEventbriteCsv, validateEventbriteLink } from "./eventbrite-import";

describe("Eventbrite import", () => {
  it("imports 10 guests and skips 1 not attending, 1 missing details and 1 duplicate", () => {
    const rows = parseEventbriteCsv(fixture);
    expect(rows).toHaveLength(13);
    const mapped = mapEventbriteRows(rows);
    expect(mapped.guests).toHaveLength(10);
    expect(mapped.skipped).toEqual({ notAttending: 1, missingDetails: 1, duplicate: 1 });
    expect(new Set(mapped.guests.map(g => g.email)).size).toBe(10);
  });
  it("handles loose renamed headers and number aliases", () => {
    const rename: Record<string, string> = { Email: "ATTENDEE.email", "First Name": "first_name", "Last Name": "last-name", "Cell Phone": "Mobile Phone", "Attendee Status": "STATUS", "Order #": "Order Number", "Attendee #": "Attendee ID", "Order Date": "DATE", "Ticket Type": "Ticket Class" };
    const rows = parseEventbriteCsv(fixture).map(row => Object.fromEntries(Object.entries(row).map(([k,v]) => [rename[k] ?? k,v])));
    const mapped = mapEventbriteRows(rows);
    expect(mapped.guests).toHaveLength(10); expect(mapped.skipped).toEqual({ notAttending: 1, missingDetails: 1, duplicate: 1 });
    expect(mapped.guests[0]?.eventbrite_attendee_id).toBe("21000000001");
    expect(normaliseHeader("Order #")).toBe(normaliseHeader("ORDER number"));
  });
  it("lowercases and trims emails and normalises LinkedIn", () => {
    const mapped = mapEventbriteRows(parseEventbriteCsv(fixture));
    expect(mapped.guests.find(g => g.name === "Chloe Park")?.email).toBe("chloe.park@example.com");
    expect(mapped.guests.find(g => g.name === "Ben Carter")?.linkedin_url).toBe("https://www.linkedin.com/in/ripple-eb-ben-carter");
  });
  it("keeps ticket type, job, company and custom questions with original headers but no money", () => {
    const guest = mapEventbriteRows(parseEventbriteCsv(fixture)).guests[0];
    expect(guest?.eventbrite_answers).toMatchObject({ "Ticket Type": "General Admission", "Job Title": "Founder", Company: "Lumen Pay", "What are you hoping to get out of tonight?": "Meet seed investors" });
    for (const key of ["Order #", "Order Date", "Quantity", "Attendee #", "Currency", "Total Paid", "Fees Paid", "Eventbrite Fees", "Eventbrite Payment Processing", "Attendee Status"]) expect(guest?.eventbrite_answers).not.toHaveProperty(key);
    expect(guest?.registered_at).toBe("2026-11-20T10:02:11.000Z");
  });
  it("does not carry Eventbrite check in into Ripple", () => {
    const guest = mapEventbriteRows(parseEventbriteCsv(fixture)).guests.find(g => g.name === "Esther Kim");
    expect(guest?.approval_status).toBe("checked in"); expect(guest).not.toHaveProperty("checked_in"); expect(guest).not.toHaveProperty("checked_in_at");
  });
  for (const status of ["Not Attending", "Refunded", "Cancelled", "Deleted", "Transferred"]) it(`skips ${status} regardless of case`, () => { expect(mapEventbriteRow({ Name: "Guest", Email: "guest@example.com", Status: status.toUpperCase() }).skip).toBe("not attending"); });
  it("counts missing, info requested and invalid details", () => {
    const rows = [{ Name: "Info requested", Email: "g@example.com" }, { Name: "Guest", Email: "Info requested" }, { Name: "", Email: "g@example.com" }, { Name: "Guest", Email: "" }, { Name: "Guest", Email: "invalid" }];
    expect(mapEventbriteRows(rows).skipped.missingDetails).toBe(5);
  });
  it("uses full name when first and last names are unavailable", () => { expect(mapEventbriteRow({ "Attendee Name": "Taylor Reed", "Email Address": " TAYLOR@example.com ", "First Name": "Info requested", "Last Name": "Info requested", "Work Phone": "123" }).guest).toMatchObject({ name: "Taylor Reed", email: "taylor@example.com", phone: "123" }); });
  it("drops address and unexpected financial columns", () => {
    const guest = mapEventbriteRow({ Name: "Guest", Email: "g@example.com", "Home City": "NYC", "Billing Address": "Street", "Service Charge Fees": "2", "Gross Revenue": "20", "Custom Question": "Answer" }).guest;
    expect(guest?.eventbrite_answers).toEqual({ "Custom Question": "Answer" });
  });
  it("parses quoted commas and newlines", () => { const guest = mapEventbriteRows(parseEventbriteCsv('Name,Email,Company,Question\n"Taylor, Reed",t@example.com,"One, Two","First\nSecond"')).guests[0]; expect(guest?.name).toBe("Taylor, Reed"); expect(guest?.eventbrite_answers["Question"]).toBe("First\nSecond"); });
  it("keeps invalid order dates null", () => { expect(mapEventbriteRow({ Name: "Guest", Email: "g@example.com", Date: "not a date" }).guest?.registered_at).toBeNull(); });
  it("maps an API attendee to the same guest shape", () => {
    const mapped = mapEventbriteApiAttendee({ id: "123", created: "2026-11-20T10:00:00Z", status: "attending", ticket_class_name: "VIP", profile: { first_name: "Taylor", last_name: "Reed", email: "TAYLOR@example.com", cell_phone: "123", company: "Canal", job_title: "Designer" }, answers: [{ question: "LinkedIn", answer: "linkedin.com/in/taylor" }, { question: "Who would you like to meet?", answer: "Founders" }, { question: "Total Paid", answer: "50" }] });
    expect(mapped.skip).toBeNull(); expect(mapped.guest).toMatchObject({ name: "Taylor Reed", email: "taylor@example.com", phone: "123", eventbrite_attendee_id: "123", linkedin_url: "https://www.linkedin.com/in/taylor", registered_at: "2026-11-20T10:00:00.000Z", eventbrite_answers: { Company: "Canal", "Job Title": "Designer", "Ticket Type": "VIP", "Who would you like to meet?": "Founders" } });
    expect(mapped.guest?.eventbrite_answers).not.toHaveProperty("Total Paid");
  });
  it("applies cancellation, refunds and missing details to API attendees", () => {
    const attendee = { profile: { name: "Guest", email: "g@example.com" }, status: "attending" };
    expect(mapEventbriteApiAttendee({ ...attendee, cancelled: true }).skip).toBe("not attending"); expect(mapEventbriteApiAttendee({ ...attendee, refunded: true }).skip).toBe("not attending"); expect(mapEventbriteApiAttendee({ profile: { name: "Info requested" } }).skip).toBe("missing details");
  });
  it("enforces 2 MB and 2000 rows", () => { expect(() => parseEventbriteCsv("x".repeat(MAX_BYTES + 1))).toThrow("over 2 MB"); expect(() => parseEventbriteCsv("Name,Email\n" + "Guest,g@example.com\n".repeat(MAX_ROWS + 1))).toThrow("more than 2,000 rows"); });
  it("validates country Eventbrite links and extracts the numeric event id", () => { expect(validateEventbriteLink("eventbrite.co.uk/e/founders-night-tickets-123456789?aff=email")).toEqual({ url: "https://eventbrite.co.uk/e/founders-night-tickets-123456789", eventId: "123456789" }); expect(validateEventbriteLink("https://www.eventbrite.com/e/123456789")?.eventId).toBe("123456789"); });
  it("rejects misleading and unsafe link hosts or paths", () => { for (const url of ["https://eventbrite.com.evil.com/e/night-123", "http://localhost/e/night-123", "https://eventbrite.fake/e/night-123", "https://user@eventbrite.com/e/night-123", "https://eventbrite.com:444/e/night-123", "https://eventbrite.com/e/no-id"]) expect(validateEventbriteLink(url)).toBeNull(); });
});