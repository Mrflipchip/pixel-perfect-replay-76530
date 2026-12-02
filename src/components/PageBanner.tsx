import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The event colour, drawn the same way as the countdown on event home. `--eh` is set on every page from the organiser's choice. */
const GRADIENT = "linear-gradient(120deg, oklch(0.5 0.22 var(--eh, 275)), oklch(0.36 0.2 calc(var(--eh, 275) + 28)), oklch(0.62 0.2 calc(var(--eh, 275) - 22)), oklch(0.5 0.22 var(--eh, 275)))";

/**
 * The coloured top of every page, so each one looks like it belongs to the same event as the home screen.
 * `back` is a plain link so it works on pages outside the router's typed links too.
 */
export function PageBanner({ back, eyebrow, title, detail, children, className }: {
  back?: { href: string; label: string };
  eyebrow?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("surface glow relative overflow-hidden rounded-lg", className)}>
      <div aria-hidden className="animate-pan absolute inset-0 -z-10 motion-reduce:animate-none" style={{ backgroundImage: GRADIENT }} />
      <div className="p-5 sm:p-6">
        {back && <a href={back.href} className="inline-flex items-center gap-1 rounded-sm text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />{back.label}</a>}
        {eyebrow && <p className={cn("flex items-center gap-1.5 text-[13px] text-muted-foreground", back && "mt-3")}>{eyebrow}</p>}
        <h1 className={cn("break-words text-[26px] font-semibold leading-tight tracking-[-0.03em]", (back || eyebrow) && "mt-1.5")}>{title}</h1>
        {detail && <p className="mt-1 text-[13px] text-muted-foreground">{detail}</p>}
        {children}
      </div>
    </header>
  );
}
