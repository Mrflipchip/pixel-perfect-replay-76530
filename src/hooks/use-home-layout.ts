import { HOME_LAYOUT_KEY, readLayout, type HomeLayout } from "@/lib/home-layout";

/** The layout the organiser picked, or null when they have not picked one yet. Storage can be blocked, so both sides are guarded. */
export function loadHomeLayout(): HomeLayout | null {
  try { return readLayout(window.localStorage.getItem(HOME_LAYOUT_KEY)); } catch { return null; }
}

export function saveHomeLayout(l: HomeLayout) {
  try { window.localStorage.setItem(HOME_LAYOUT_KEY, l); } catch { /* the choice still holds for this visit */ }
}
