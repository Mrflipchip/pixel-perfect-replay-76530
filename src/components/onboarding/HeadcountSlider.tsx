import { useState } from "react";
import { HEADCOUNT_STOPS } from "@/lib/onboarding.logic";

export function HeadcountSlider({ onConfirm }: { onConfirm: (s: (typeof HEADCOUNT_STOPS)[number]) => void }) {
  const [i, setI] = useState(3);
  const stop = HEADCOUNT_STOPS[i]!;
  return (
    <div className="flex w-full max-w-[340px] flex-col gap-3">
      <p className="text-3xl font-medium tracking-tight">{stop.label} <span className="text-base text-muted-foreground">people</span></p>
      <input
        type="range"
        min={0}
        max={HEADCOUNT_STOPS.length - 1}
        step={1}
        value={i}
        onChange={(e) => setI(Number(e.target.value))}
        aria-label="Expected headcount"
        aria-valuetext={`${stop.label} people`}
        className="w-full accent-[var(--accent-glow)]"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground">
        {HEADCOUNT_STOPS.map((s, k) => (
          <button type="button" key={s.label} onClick={() => setI(k)} className={k === i ? "text-primary-foreground" : ""}>{s.label}</button>
        ))}
      </div>
      <button type="button" onClick={() => onConfirm(stop)} className="self-start rounded-lg bg-accent-glow px-4 py-2 text-sm font-medium text-primary">
        Confirm
      </button>
    </div>
  );
}
