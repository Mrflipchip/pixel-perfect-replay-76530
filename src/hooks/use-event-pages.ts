import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useOrganiser } from "@/hooks/use-organiser";
import { getMyEvents } from "@/lib/organiser.functions";
import { homeEvent, pagesFor, type EventPagesState } from "@/lib/event-pages";

/** The signed in organiser's event, as the links event home opens. "none" when signed out or there is no saved event yet. */
export function useEventPages(): EventPagesState {
  const who = useOrganiser();
  const list = useServerFn(getMyEvents);
  const [state, setState] = useState<EventPagesState>({ state: "loading" });
  useEffect(() => {
    if (who.status === "loading") return;
    if (who.status === "signed-out") { setState({ state: "none" }); return; }
    let live = true;
    list().then((events) => {
      const e = homeEvent(events);
      if (live) setState(e ? { state: "ready", pages: pagesFor(e), eventId: e.id, guests: e.guests } : { state: "none" });
    }).catch(() => { if (live) setState({ state: "none" }); });
    return () => { live = false; };
  }, [who.status, list]);
  return state;
}
