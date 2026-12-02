import { useRef, type ChangeEvent } from "react";
import { ImagePlus } from "lucide-react";
import icon from "@/assets/mangooo-icon.png";
import type { Event } from "@/lib/event";
import { colourHue, type EventColour } from "@/lib/event-colour";
import { cn } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;
const readAsDataUrl = (f: File) => new Promise<string>((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(f); });

/**
 * The event poster beside the countdown: the ticket page's cover when there is one, a picture the organiser adds,
 * or otherwise a poster made from the event's name, date and colour with the mango on it.
 */
export function EventPoster({ event, day, colour, poster, fromPage, onPicture, onDone }: {
  event: Event; day: string; colour: EventColour; poster: string | null; fromPage: boolean;
  onPicture: ((dataUrl: string | null, file: File | null) => void) | null; onDone: (t: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const h = colourHue(colour);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !onPicture) return;
    if (!f.type.startsWith("image/")) { onDone("Pick a picture, such as a PNG or JPG"); return; }
    if (f.size > MAX_BYTES) { onDone("That picture is over 5 MB. Try a smaller one"); return; }
    try { onPicture(await readAsDataUrl(f), f); onDone("Poster added"); } catch { onDone("That picture couldn't be read"); }
  };
  const label = poster ? (fromPage ? "Event poster from your ticket page" : "Your event poster") : "Event poster";
  const body = poster ? (
    <img src={poster} alt={label} className="absolute inset-0 size-full object-cover" />
  ) : (
    <span className="absolute inset-0 flex flex-col justify-between p-2 text-left text-white sm:p-2.5" style={{ backgroundImage: `linear-gradient(150deg, oklch(0.7 0.16 ${h - 20}), oklch(0.42 0.19 ${h + 25}))` }}>
      <img src={icon} alt="" width={96} height={96} className="size-5 rounded-[24%] sm:size-7" />
      <span className="min-w-0">
        <span className="line-clamp-3 text-[10px] font-semibold leading-tight sm:text-[12px]">{event.name}</span>
        <span className="mt-0.5 block truncate text-[9px] opacity-80 sm:text-[10px]">{day}</span>
      </span>
    </span>
  );
  return (
    <div className="shrink-0">
      {onPicture ? (
        <button onClick={() => input.current?.click()} aria-label={poster ? `${label}. Change the poster` : "Add an event poster"} className="group relative block aspect-square w-16 overflow-hidden rounded-md shadow-[0_0_0_1px_rgb(255_255_255/0.25),0_6px_16px_rgb(0_0_0/0.18)] sm:w-28">
          {body}
          <span className={cn("absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100")}><ImagePlus className="size-3" />{poster ? "Change" : "Add poster"}</span>
        </button>
      ) : (
        <div role="img" aria-label={label} className="relative aspect-square w-16 overflow-hidden rounded-md shadow-[0_0_0_1px_rgb(255_255_255/0.25),0_6px_16px_rgb(0_0_0/0.18)] sm:w-28">{body}</div>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={pick} />
    </div>
  );
}
