import { useRef, type ChangeEvent } from "react";
import { ImageIcon, Pipette } from "lucide-react";
import { EVENT_HUES } from "@/lib/event-home";
import { colourSwatch, type EventColour } from "@/lib/event-colour";
import { cn } from "@/lib/utils";

/**
 * The event colour: one of the offered colours, any colour the organiser picks, or the colours of their poster.
 * Used under the countdown and in Settings, so both stay the same.
 */
export function EventColourPicker({ value, onChange, onPoster, size = "sm" }: {
  value: EventColour; onChange: (c: EventColour) => void; onPoster: (file: File) => void; size?: "sm" | "lg";
}) {
  const poster = useRef<HTMLInputElement>(null);
  const dot = size === "lg" ? "size-8" : "size-3";
  const cell = size === "lg" ? "size-8" : "size-7";
  const ring = (on: boolean) => cn("rounded-full ring-offset-2 ring-offset-background", on && (size === "lg" ? "ring-2 ring-foreground" : "ring-1 ring-foreground/50"));
  const pickPoster = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) onPoster(f);
  };
  return (
    <div role="group" aria-label="Event colour" className={cn("flex flex-wrap items-center", size === "lg" ? "gap-2" : "gap-1")}>
      {EVENT_HUES.map((x) => {
        const on = value.kind === "preset" && value.id === x.id;
        return (
          <button key={x.id} type="button" onClick={() => onChange({ kind: "preset", id: x.id })} aria-label={x.label} aria-pressed={on} className={cn("flex items-center justify-center rounded-md hover:bg-muted", cell)}>
            <span className={cn(dot, ring(on))} style={{ background: colourSwatch({ kind: "preset", id: x.id }) }} />
          </button>
        );
      })}
      <label title="Pick any colour" className={cn("relative flex cursor-pointer items-center justify-center rounded-md hover:bg-muted focus-within:ring-2 focus-within:ring-ring", cell)}>
        {value.kind === "custom"
          ? <span className={cn(dot, ring(true))} style={{ background: value.hex }} />
          : <Pipette className={size === "lg" ? "size-4" : "size-3.5"} />}
        <input type="color" aria-label="Pick any colour" value={value.kind === "custom" ? value.hex : "#ff7a1a"} onChange={(e) => onChange({ kind: "custom", hex: e.target.value.toLowerCase() })} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <button type="button" onClick={() => poster.current?.click()} aria-pressed={value.kind === "poster"} className={cn("inline-flex items-center gap-1.5 rounded-md px-1.5 text-muted-foreground hover:bg-muted hover:text-foreground", size === "lg" ? "h-8 border px-2.5 text-[13px]" : "h-7 text-xs")}>
        {value.kind === "poster"
          ? <span className={cn(size === "lg" ? "size-4" : "size-3", ring(true))} style={{ background: colourSwatch(value) }} />
          : <ImageIcon className="size-3.5" />}
        {value.kind === "poster" ? "Matches your poster" : "Match your poster"}
      </button>
      <input ref={poster} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={pickPoster} />
    </div>
  );
}
