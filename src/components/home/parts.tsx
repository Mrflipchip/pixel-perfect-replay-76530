import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, animate, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Strong ease out: starts fast, so it reads as an answer to the press. */
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

/** Button shapes from the design system: pills, ink for the main action, a hairline for the rest. */
export const BTN = {
  ink: "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-30",
  line: "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border bg-background px-4 text-sm font-medium hover:bg-muted",
  ghost: "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
  sm: "h-8 px-3 text-[13px]",
  big: "h-16 w-full text-[22px] font-semibold",
};

/** Pill switch with a sliding highlight. */
export function Segmented<T extends string>({ value, options, onChange, className }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("inline-flex rounded-full border bg-background p-0.5 text-[13px]", className)}>
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)} className={cn("relative rounded-full px-3 py-1 font-medium transition-colors", value === o.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
          {value === o.id && <motion.span layoutId="seg-pill" className="absolute inset-0 rounded-full bg-muted" transition={{ duration: 0.2, ease: EASE_OUT }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** A number that rolls to its new value when it changes. It does not count up on load. */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) { el.textContent = value.toLocaleString("en-GB"); prev.current = value; return; }
    if (prev.current === value) { el.textContent = value.toLocaleString("en-GB"); return; }
    const c = animate(prev.current, value, { duration: 0.4, ease: EASE_OUT, onUpdate: (v) => { el.textContent = Math.round(v).toLocaleString("en-GB"); } });
    prev.current = value;
    return () => c.stop();
  }, [value, reduce]);
  return <span ref={ref} className={cn("tabular-nums", className)}>{value.toLocaleString("en-GB")}</span>;
}

/** One unit of the countdown: the one large thing on the page, a number that rolls when it changes. */
export function Digit({ value, label }: { value: number; label: string }) {
  const text = String(value).padStart(2, "0");
  return (
    <div className="flex flex-col">
      <div className="relative h-11 w-[3.25rem] overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={text} initial={{ y: "-50%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "50%", opacity: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="absolute inset-0 flex items-center text-[40px] font-medium leading-none tabular-nums tracking-[-0.04em]">
            {text}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

/** A row that opens in place, so nothing needs its own page. Sits inside a list surface. */
export function ExpandableCard({ icon, title, detail, open, onToggle, children, tone = "default" }: { icon: ReactNode; title: string; detail: string; open: boolean; onToggle: () => void; children: ReactNode; tone?: "default" | "accent" }) {
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.18, ease: EASE_OUT } }} transition={{ duration: 0.2, ease: EASE_OUT }} className="overflow-hidden">
      <button onClick={onToggle} aria-expanded={open} className={cn("flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-muted/50", open && "bg-muted/40")}>
        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md border", tone === "accent" ? "text-accent" : "text-muted-foreground")}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{detail}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: EASE_OUT }}>
            <div className="px-3.5 pb-3.5 pl-[3.375rem] pt-1">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Thin progress bar. It moves when the value changes, not on load. */
export function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1 overflow-hidden rounded-full bg-track", className)}>
      <motion.div className="h-full rounded-full bg-foreground/70" initial={false} animate={{ width: `${value}%` }} transition={{ duration: 0.25, ease: EASE_OUT }} />
    </div>
  );
}

/** Overlapping initials for recent sign ups. */
export function AvatarGroup({ names, extra }: { names: string[]; extra: number }) {
  return (
    <div className="flex items-center">
      {names.map((n) => (
        <span key={n} title={n} className="-ml-1.5 flex size-6 items-center justify-center rounded-full border bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-background first:ml-0">
          {n.split(" ").map((p) => p[0]).join("")}
        </span>
      ))}
      <span className="-ml-1.5 flex h-6 items-center rounded-full border bg-background px-2 text-[11px] font-medium text-muted-foreground ring-2 ring-background">+{extra}</span>
    </div>
  );
}

/** Small message at the bottom of the screen, with an optional undo. */
export function useToast() {
  const [toast, setToast] = useState<{ id: number; text: string; undo?: (() => void) | undefined } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  const node = (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-32 z-50 flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.3, ease: EASE_OUT }} className="pointer-events-auto flex items-center gap-3 rounded-full bg-foreground py-2 pl-4 pr-1.5 text-[13px] text-background">
            <span>{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo?.(); setToast(null); }} className="rounded-full px-2.5 py-1 font-medium text-background/80 hover:bg-background/10 hover:text-background">Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
  return { show: (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo }), node };
}
