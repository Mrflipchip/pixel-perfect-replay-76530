import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LAYOUT_OPTIONS, type HomeLayout, type HomeTab } from "@/lib/home-layout";
import { EASE_OUT } from "./parts";
import { cn } from "@/lib/utils";
import { Sparkle } from "lucide-react";

/** A tiny drawing of each layout, so the choice reads at a glance. */
function Sketch({ id }: { id: HomeLayout }) {
  const bar = "rounded-[2px] bg-muted-foreground/25";
  return (
    <div aria-hidden className="flex h-24 flex-col gap-1.5 rounded-md border bg-card p-2.5">
      {id === "tabs" ? (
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
    <div role="radiogroup" aria-label="Layout" className="grid grid-cols-2 gap-3">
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
          <motion.div role="dialog" aria-modal="true" aria-labelledby="layout-choice-title" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="relative w-full max-w-md rounded-t-xl bg-background p-5 shadow-lg sm:rounded-xl">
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

/** Tabs across the top of event home. Each one opens that part of the event on its own. */
export function HomeTabs({ tabs, value, onChange, onTalk }: { tabs: HomeTab[]; value: HomeTab; onChange: (t: HomeTab) => void; onTalk: () => void }) {
  return (
    <nav aria-label="Event sections" className="sticky top-0 z-30 -mx-4 mb-6 border-b bg-card/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/75">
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
