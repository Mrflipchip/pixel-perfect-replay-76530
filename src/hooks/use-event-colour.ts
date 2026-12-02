import { useEffect } from "react";
import { DEFAULT_EVENT_COLOUR, EVENT_COLOUR_KEY, colourHue, posterPalette, readEventColour, serialiseEventColour, shouldMatchPoster, type EventColour } from "@/lib/event-colour";
import type { EventHue } from "@/lib/event-home";

/** What the organiser saved, or null when they never picked. Storage can be missing or blocked, so every read and write is guarded. */
export function loadStoredColour(): EventColour | null {
  try { return readEventColour(window.localStorage.getItem(EVENT_COLOUR_KEY)); } catch { return null; }
}

export const loadEventColour = (): EventColour => loadStoredColour() ?? DEFAULT_EVENT_COLOUR;

/** Saves the colour and tints the page straight away. */
export function saveEventColour(c: EventColour) {
  try { window.localStorage.setItem(EVENT_COLOUR_KEY, serialiseEventColour(c)); } catch { /* the page still shows it */ }
  applyEventColour(c);
}

export function applyEventColour(c: EventColour) {
  if (typeof document !== "undefined") document.documentElement.style.setProperty("--eh", String(colourHue(c)));
}

/** Older callers that only know the offered colours. */
export const loadEventHue = (): EventHue => { const c = loadEventColour(); return c.kind === "preset" ? c.id : "blue"; };
export const saveEventHue = (id: EventHue) => saveEventColour({ kind: "preset", id });
export const applyEventHue = (id: EventHue) => applyEventColour({ kind: "preset", id });

/**
 * Reads a poster picture in the browser and returns its main colours. The picture never leaves the device.
 * Resolves to an empty list when it cannot be read, so callers can say so instead of failing.
 */
export function readPosterColours(file: Blob): Promise<string[]> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !file.type.startsWith("image/")) { resolve([]); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 64;
        const canvas = document.createElement("canvas");
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve([]); return; }
        ctx.drawImage(img, 0, 0, size, size);
        resolve(posterPalette(ctx.getImageData(0, 0, size, size).data));
      } catch { resolve([]); } finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve([]); };
    img.src = url;
  });
}

/** Reads colours from a picture sent back as a data address (the imported event's cover). */
export async function readPosterColoursFromDataUrl(dataUrl: string): Promise<string[]> {
  if (!/^data:image\/(png|jpeg|webp|gif|avif);base64,/i.test(dataUrl)) return [];
  try { return await readPosterColours(await (await fetch(dataUrl)).blob()); } catch { return []; }
}

/**
 * Sets the event colour from an imported event's cover, unless the organiser
 * already picked a colour by hand. Returns true when the colour changed.
 */
export async function matchImportedPoster(dataUrl: string | null): Promise<boolean> {
  if (!dataUrl || !shouldMatchPoster(loadStoredColour())) return false;
  const colours = await readPosterColoursFromDataUrl(dataUrl);
  if (!colours.length || !shouldMatchPoster(loadStoredColour())) return false;
  const colour = { kind: "poster", colours } as const;
  saveEventColour(colour);
  return true;
}

/** Every page picks up the organiser's event colour as its accent. */
export function useEventColour() {
  useEffect(() => {
    applyEventColour(loadEventColour());
    const sync = (e: StorageEvent) => { if (e.key === EVENT_COLOUR_KEY) applyEventColour(readEventColour(e.newValue) ?? DEFAULT_EVENT_COLOUR); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
}
