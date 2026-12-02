import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LAYOUT_OPTIONS, type HomeLayout, type HomeTab } from "@/lib/home-layout";
import { EASE_OUT } from "./parts";
import { cn } from "@/lib/utils";
import { Wordmark } from "@/components/brand/Wordmark";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Check, PanelBottom, PanelLeft, PanelTop, CalendarClock, FileText, HandHeart, LayoutDashboard, ListChecks, MapPin, Sparkle, Target, Users, Wallet, type LucideIcon } from "lucide-react";

/** A tiny drawing of each layout, so the choice reads at a glance. */
function Sketch({ id }: { id: HomeLayout }) {
  const bar = "rounded-[2px] bg-muted-foreground/25";
  return (
    <div aria-hidden className="flex h-24 flex-col gap-1.5 rounded-md border bg-card p-2.5">
      {id === "tabs" ? (
        <div className="flex h-full gap-2">
          <div className="flex w-7 shrink-0 flex-col gap-1.5 border-r pr-1.5">
            <span className="h-1.5 w-full rounded-[2px] bg-foreground/70" />
            <span className={cn("h-1.5 w-full", bar)} />
            <span className={cn("h-1.5 w-4/5", bar)} />
            <span className={cn("h-1.5 w-full", bar)} />
            <span className={cn("h-1.5 w-3/5", bar)} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="h-8 rounded-[3px] bg-muted" />
            <div className={cn("h-1.5 w-2/3", bar)} />
            <div className={cn("h-1.5 w-1/2", bar)} />
          </div>
        </div>
      ) : id === "top" ? (
        <>
          <div className="flex gap-1.5 border-b pb-1.5">
            <span className="h-1.5 w-7 rounded-[2px] bg-foreground/70" />
            <span className={cn("h-1.5 w-6", bar)} />
            <span className={cn("h-1.5 w-6", bar)} />
            <span className={cn("h-1.5 w-5", bar)} />
          </div>
          <div className="h-8 rounded-[3px] bg-muted" />
          <div className={cn("h-1.5 w-2/3", bar)} />
        </>
      ) : (
        <>
          <div className="h-6 rounded-[3px] bg-muted" />
          <div className={cn("h-1.5 w-3/4", bar)} />
          <div className={cn("h-1.5 w-1/2", bar)} />
          <div className="mt-auto flex justify-center"><span className="h-3 w-20 rounded-t-md bg-foreground/80" /></div>
        </>
      )}
    </div>
  );
}

/** The two layouts side by side. Used before the first visit and again in Settings. */
export function LayoutPicker({ value, onChange }: { value: HomeLayout | null; onChange: (l: HomeLayout) => void }) {
  return (
    <div role="radiogroup" aria-label="Layout" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
      {LAYOUT_OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn("flex flex-col gap-2.5 rounded-lg border bg-background p-2.5 text-left hover:bg-muted/40", value === o.id && "border-transparent shadow-[0_0_0_1.5px_var(--foreground)]")}
        >
          <Sketch id={o.id} />
          <span className="px-0.5">
            <span className="block text-[13px] font-semibold">{o.title}</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">{o.detail}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Asked once, before the organiser first lands on event home. */
export function LayoutChoice({ open, initial, onChoose }: { open: boolean; initial: HomeLayout | null; onChoose: (l: HomeLayout) => void }) {
  const [pick, setPick] = useState<HomeLayout | null>(initial);
  useEffect(() => { if (open) setPick(initial); }, [open, initial]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div aria-hidden className="absolute inset-0 bg-foreground/25 backdrop-blur-[2px]" />
          <motion.div role="dialog" aria-modal="true" aria-labelledby="layout-choice-title" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-xl bg-background p-5 shadow-lg sm:rounded-xl">
            <h2 id="layout-choice-title" className="text-[17px] font-semibold tracking-[-0.02em]">How do you want to get around?</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">Pick the layout for your event home. You can change it any time in Settings.</p>
            <div className="mt-4"><LayoutPicker value={pick} onChange={setPick} /></div>
            <button type="button" disabled={!pick} onClick={() => pick && onChoose(pick)} className="rim mt-5 flex h-9 w-full items-center justify-center rounded-md text-[13px] font-medium">Open my event</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Tabs across the top: the chosen design for "top", and the phone fallback for side tabs, which don't fit a small screen. */
export function HomeTabs({ tabs, value, onChange, onTalk, phoneOnly = false }: { tabs: HomeTab[]; value: HomeTab; onChange: (t: HomeTab) => void; onTalk: () => void; phoneOnly?: boolean }) {
  return (
    <nav aria-label="Event sections" className={cn("sticky top-0 z-30 -mx-4 mb-6 border-b bg-card/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/75", phoneOnly && "lg:hidden")}>
      <div className="flex items-center gap-2">
      <div role="tablist" className="-mb-px flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={value === t}
            onClick={() => onChange(t)}
            className={cn("relative shrink-0 px-2.5 py-2.5 text-[13px] font-medium transition-colors", value === t ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {t}
            {value === t && <motion.span layoutId="home-tab-line" className="absolute inset-x-1.5 -bottom-px h-[1.5px] rounded-full bg-foreground" transition={{ duration: 0.25, ease: EASE_OUT }} />}
          </button>
        ))}
      </div>
      <button type="button" onClick={onTalk} className="group flex h-7 shrink-0 items-center gap-1.5 rounded-md border bg-background px-2.5 text-[12px] font-medium" aria-label="Talk to your event">
        <Sparkle className="size-3.5" /><span className="glow-text hidden sm:inline">Talk to your event</span><kbd className="hidden rounded border px-1 text-[10px] text-muted-foreground sm:inline">/</kbd>
      </button>
      </div>
    </nav>
  );
}

const TAB_ICONS: Record<HomeTab, LucideIcon> = { Overview: LayoutDashboard, Timeline: ListChecks, Programme: CalendarClock, People: Users, Crew: HandHeart, Targets: Target, Venue: MapPin, Money: Wallet, Files: FileText };

/**
 * Tabs down the left side of event home, at every width: a full sidebar from tablet width up, a slim strip of icons on a phone.
 * Each tab is its own page, and the event's other pages sit below them, so everything about the event is one click away.
 * The account menu sits at the foot, far left, at every width, as Notion keeps it.
 */
export function SideTabs({ eventName, tabs, value, onChange, pages, onTalk, footer }: {
  eventName: string; tabs: HomeTab[]; value: HomeTab | null; onChange: (t: HomeTab) => void;
  pages: { name: string; run: () => void }[]; onTalk: () => void; footer: ReactNode;
}) {
  const row = "relative flex w-full items-center justify-center gap-2.5 rounded-md py-2 text-left text-[13px] transition-colors md:justify-start md:px-2.5 md:py-1.5";
  return (
    <aside aria-label="Event sections" className="fixed inset-y-0 left-0 z-[45] flex w-14 flex-col border-r bg-background md:w-60">
      <div className="flex justify-center px-2 pt-4 md:block md:px-5 md:pt-5"><Wordmark size="sm" wordClassName="hidden md:inline" /></div>
      <p className="hidden truncate px-5 pb-3 pt-2.5 text-[13px] text-muted-foreground md:block">{eventName}</p>
      <div className="px-2 pt-3 md:px-3 md:pt-0">
        <button type="button" onClick={onTalk} aria-label="Talk to your event" title="Talk to your event" className="group flex h-9 w-full items-center justify-center gap-2 rounded-md border bg-card md:h-8 md:justify-start md:px-2.5 md:text-[13px]">
          <Sparkle className="size-4 shrink-0 md:size-3.5" /><span className="glow-text hidden truncate md:inline">Talk to your event</span><kbd className="ml-auto hidden rounded border px-1 text-[10px] text-muted-foreground md:inline">/</kbd>
        </button>
      </div>
      <nav className="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-3 md:mt-4 md:px-3">
        <ul role="tablist" aria-orientation="vertical" className="flex flex-col gap-0.5">
          {tabs.map((t) => {
            const Icon = TAB_ICONS[t];
            const on = value === t;
            return (
              <li key={t}>
                <button type="button" role="tab" aria-selected={on} aria-label={t} title={t} onClick={() => onChange(t)} className={cn(row, on ? "font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                  {on && <motion.span layoutId="side-tab-pill" className="absolute inset-0 -z-10 rounded-md bg-muted" transition={{ duration: 0.25, ease: EASE_OUT }} />}
                  <Icon className="size-4 shrink-0" /><span className="hidden md:inline">{t}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="hidden md:block">
          <p className="mb-1 mt-5 px-2.5 text-[11px] font-medium text-muted-foreground">Pages</p>
          <ul className="flex flex-col gap-0.5">
            {pages.map((pg) => (
              <li key={pg.name}><button type="button" onClick={pg.run} className={cn(row, "text-muted-foreground hover:bg-muted hover:text-foreground")}>{pg.name}</button></li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="border-t px-2 py-2.5 md:px-3">{footer}</div>
    </aside>
  );
}

const LAYOUT_ICONS: Record<HomeLayout, LucideIcon> = { tabs: PanelLeft, top: PanelTop, bar: PanelBottom };

/** A small button beside the light and dark switch: change how event home is laid out at any time. */
export function LayoutMenu({ value, onChange, dark }: { value: HomeLayout | null; onChange: (l: HomeLayout) => void; dark: boolean }) {
  const [open, setOpen] = useState(false);
  const Current = LAYOUT_ICONS[value ?? "bar"];
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button type="button" aria-label="Change layout" title="Change layout" className="flex size-8 items-center justify-center rounded-md border bg-background text-muted-foreground hover:text-foreground data-[state=open]:text-foreground">
          <Current className="size-4" />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content align="end" sideOffset={6} className={cn("quiet z-50 w-64 rounded-lg border bg-background p-1.5 text-foreground shadow-lg", dark && "dim")}>
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-muted-foreground">Layout</p>
          <div role="radiogroup" aria-label="Layout">
            {LAYOUT_OPTIONS.map((o) => {
              const Icon = LAYOUT_ICONS[o.id];
              const on = value === o.id;
              return (
                <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => { onChange(o.id); setOpen(false); }} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-muted">
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1">{o.title}</span>
                  {on && <Check className="size-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
