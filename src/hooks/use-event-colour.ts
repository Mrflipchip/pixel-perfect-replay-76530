import { useEffect } from "react";
import { DEFAULT_EVENT_HUE, EVENT_COLOUR_KEY, readEventHue } from "@/lib/event-colour";
import { hueOf, type EventHue } from "@/lib/event-home";

/** Storage can be missing or blocked (private windows, previews), so every read and write is guarded. */
export function loadEventHue(): EventHue {
  try { return readEventHue(window.localStorage.getItem(EVENT_COLOUR_KEY)) ?? DEFAULT_EVENT_HUE; } catch { return DEFAULT_EVENT_HUE; }
}

/** Saves the colour and tints the page straight away. */
export function saveEventHue(id: EventHue) {
  try { window.localStorage.setItem(EVENT_COLOUR_KEY, id); } catch { /* the page still shows it */ }
  applyEventHue(id);
}

export function applyEventHue(id: EventHue) {
  if (typeof document !== "undefined") document.documentElement.style.setProperty("--eh", String(hueOf(id)));
}

/** Every page picks up the organiser's event colour as its accent. */
export function useEventColour() {
  useEffect(() => {
    applyEventHue(loadEventHue());
    const sync = (e: StorageEvent) => { if (e.key === EVENT_COLOUR_KEY) applyEventHue(readEventHue(e.newValue) ?? DEFAULT_EVENT_HUE); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
}
