import { MOVABLE_SECTIONS, type MovableSection } from "./event-home";

/** How the organiser moves around event home: one scrolling page with the bar at the bottom, or tabs down the left side ("tabs"), each section on its own page. */
export type HomeLayout = "bar" | "tabs";
export type HomeTab = "Overview" | MovableSection;

export const HOME_LAYOUT_KEY = "mangooo.home-layout";

export const LAYOUT_OPTIONS: readonly { id: HomeLayout; title: string; detail: string }[] = [
  { id: "tabs", title: "Tabs on the left", detail: "Each part of your event gets its own page, listed down the side. Good if you like to focus on one thing at a time." },
  { id: "bar", title: "Bar at the bottom", detail: "One page you scroll, with a bar to jump anywhere and talk to your event." },
];

/** A stored choice, or null when they haven't picked yet (so we ask). Anything unknown counts as not picked. */
export function readLayout(raw: string | null | undefined): HomeLayout | null {
  return raw === "bar" || raw === "tabs" ? raw : null;
}

/** Tabs follow the home's own order, so a tailored home also leads with what matters to this organiser. */
export function homeTabs(order: readonly MovableSection[] = MOVABLE_SECTIONS): HomeTab[] {
  return ["Overview", ...order];
}

/** Where a jump lands in tab mode: a section's own tab, or Overview for everything that lives there. */
export function tabFor(heading: string | null, order: readonly MovableSection[] = MOVABLE_SECTIONS): HomeTab {
  return order.find((s) => s === heading) ?? "Overview";
}
