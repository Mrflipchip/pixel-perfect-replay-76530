import { motion, useReducedMotion } from "framer-motion";
import { Check, Lock } from "lucide-react";
import { homePreview, type Facts } from "@/lib/onboarding.logic";
import { cn } from "@/lib/utils";

/** A compact row of the event home parts that answers are unlocking; the hint shows on hover and to screen readers. */
export function HomePreview({ facts }: { facts: Facts }) {
  const items = homePreview(facts);
  const ready = items.filter((i) => i.unlocked).length;
  const reduced = useReducedMotion();
  return (
    <section aria-label="What you're building" className="home-preview">
      <p className="text-xs opacity-70" aria-live="polite">
        <span className="font-semibold uppercase tracking-[0.12em]">Building</span> · {ready} of {items.length} ready
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <motion.li
            key={item.id}
            title={item.unlocked ? "Ready on your event home" : item.hint}
            animate={item.unlocked && !reduced ? { scale: [0.94, 1.06, 1] } : { scale: 1 }}
            transition={{ duration: 0.35 }}
            className={cn("home-preview-tile", item.unlocked && "is-ready")}
          >
            {item.unlocked ? <Check className="size-3 shrink-0" /> : <Lock className="size-3 shrink-0 opacity-60" />}
            {item.label}
            <span className="sr-only">{item.unlocked ? ", ready" : `, ${item.hint}`}</span>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
