import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const BotAvatar = lazy(() => import("bot-avatars"));

type Props = { state: "default" | "working" | "sleeping"; reduced: boolean };

function Dot({ state }: { state: Props["state"] }) {
  return (
    <span className="flex h-10 w-10 items-center justify-center" aria-hidden>
      <span className={cn("h-2.5 w-2.5 rounded-full bg-primary-foreground", state === "working" && "animate-breathe")} />
    </span>
  );
}

export function EventAvatar({ state, reduced }: Props) {
  const dot = <Dot state={state} />;
  return (
    <ClientOnly fallback={dot}>
      <Suspense fallback={dot}>
        <span className="block h-10 w-10 grayscale" aria-hidden>
          <BotAvatar type="clover" shading="plastic" color="#f2f2f2" ink="#111111" state={state} size={40} paused={reduced} />
        </span>
      </Suspense>
    </ClientOnly>
  );
}
