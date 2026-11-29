import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, animate, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Pill switch with a sliding highlight. */
export function Segmented<T extends string>({ value, options, onChange, className }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("inline-flex rounded-md border bg-background p-0.5 text-[13px]", className)}>
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)} className={cn("relative rounded px-3 py-1 font-medium transition-colors", value === o.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
          {value === o.id && <motion.span layoutId="seg-pill" className="absolute inset-0 rounded bg-muted" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Counts up to a number when it first appears or changes. */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) { el.textContent = value.toLocaleString("en-GB"); prev.current = value; return; }
    const c = animate(prev.current, value, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { el.textContent = Math.round(v).toLocaleString("en-GB"); } });
    prev.current = value;
    return () => c.stop();
  }, [value, reduce]);
  return <span ref={ref} className={cn("tabular-nums", className)}>0</span>;
}

/** One unit of the countdown: a plain number that rolls softly when it changes. */
export function Digit({ value, label }: { value: number; label: string }) {
  const text = String(value).padStart(2, "0");
  return (
    <div className="flex flex-col">
      <div className="relative h-8 w-10 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={text} initial={{ y: "-50%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "50%", opacity: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0 flex items-center text-[28px] font-medium leading-none tabular-nums tracking-tight">
            {text}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

/** A card that opens in place, so nothing needs its own page. */
export function ExpandableCard({ icon, title, detail, open, onToggle, children, tone = "default" }: { icon: ReactNode; title: string; detail: string; open: boolean; onToggle: () => void; children: ReactNode; tone?: "default" | "accent" }) {
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }} transition={{ type: "spring", stiffness: 420, damping: 36 }} className={cn("overflow-hidden rounded-lg border bg-background transition-colors", open && "border-foreground/20")}>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-muted/50">
        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md border", tone === "accent" ? "text-primary" : "text-muted-foreground")}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{detail}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted-foreground"><ChevronDown className="size-4" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}>
            <div className="border-t px-3.5 pb-3.5 pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Thin progress bar that fills on first view. */
export function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1 overflow-hidden rounded-full bg-track", className)}>
      <motion.div className="h-full rounded-full bg-foreground/70" initial={{ width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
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
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} className="pointer-events-auto flex items-center gap-3 rounded-md bg-foreground py-2 pl-3.5 pr-1.5 text-[13px] text-background shadow-md">
            <span>{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo?.(); setToast(null); }} className="rounded px-2.5 py-1 font-medium text-background/80 hover:bg-white/10 hover:text-background">Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
  return { show: (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo }), node };
}
