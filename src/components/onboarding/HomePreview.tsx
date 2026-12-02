import { motion, useReducedMotion } from "framer-motion";
import { Check, Lock } from "lucide-react";
import { homePreview, type Facts } from "@/lib/onboarding.logic";
import { cn } from "@/lib/utils";

/** Fills the space above the chat with the parts of the event home that answers are unlocking. */
export function HomePreview({ facts }: { facts: Facts }) {
  const items = homePreview(facts);
  const ready = items.filter((i) => i.unlocked).length;
  const reduced = useReducedMotion();
  return (
    <section aria-label="Your event home" className="home-preview">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] opacity-70">What you're building</p>
        <p className="text-xs opacity-70" aria-live="polite">{ready} of {items.length} ready</p>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((item) => (
          <motion.li
            key={item.id}
            layout={!reduced}
            animate={item.unlocked && !reduced ? { scale: [0.96, 1.03, 1] } : { scale: 1 }}
            transition={{ duration: 0.35 }}
            className={cn("home-preview-tile", item.unlocked && "is-ready")}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              {item.unlocked ? <Check className="size-3.5 shrink-0" /> : <Lock className="size-3.5 shrink-0 opacity-60" />}
              {item.label}
            </span>
            <span className="mt-0.5 block text-xs opacity-70">{item.unlocked ? "Ready on your event home" : item.hint}</span>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
