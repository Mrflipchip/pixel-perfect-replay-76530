import { eventLinks, type MyEvent } from "./organiser";
import { signupLink } from "./volunteers";

/** The full pages event home opens: Find a venue, the email centre, the door scanner and the crew sign up link. */
export type EventPages = { venues: string; emails: string; door: string | null; crewSignup: string | null };
export type EventPagesState = { state: "loading" } | { state: "none" } | { state: "ready"; pages: EventPages; eventId: string; guests: number };
export type EventPage = "venues" | "emails" | "door";

/** The event home stands for: the next one coming up, or the latest one if all are past. */
export function homeEvent(events: MyEvent[], now = new Date()): MyEvent | null {
  if (!events.length) return null;
  const today = now.toISOString().slice(0, 10);
  const dated = events.filter((e) => e.date).sort((a, b) => (a.date! < b.date! ? -1 : 1));
  return dated.find((e) => e.date!.slice(0, 10) >= today) ?? dated[dated.length - 1] ?? events[0] ?? null;
}

/** Links for one event. The door is left out for events that check in on Luma or Eventbrite. */
export function pagesFor(e: MyEvent, origin?: string): EventPages {
  const l = eventLinks(e);
  return { venues: l.venues, emails: l.emails, door: l.door ?? null, crewSignup: e.crewCode ? signupLink(e.crewCode, origin) : null };
}

export const PAGE_NAMES: Record<EventPage, string> = { venues: "Find a venue", emails: "the email centre", door: "the door scanner" };
