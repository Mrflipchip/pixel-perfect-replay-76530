import { EVENT_HUES, type EventHue } from "./event-home";

/** The colour the organiser picks for their event. It tints every page they open, not only event home. */
export const EVENT_COLOUR_KEY = "mangooo.event-colour";
export const DEFAULT_EVENT_HUE: EventHue = "blue";

/** A stored colour, or null when nothing valid is stored. */
export function readEventHue(raw: string | null | undefined): EventHue | null {
  return EVENT_HUES.some((h) => h.id === raw) ? (raw as EventHue) : null;
}
