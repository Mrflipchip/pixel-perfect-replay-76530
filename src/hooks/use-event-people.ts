import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { enrichEventGuests, getEventPeople, type LookupResult } from "@/lib/treg.functions";
import type { Guest } from "@/lib/event-home";

export type FillAnswer = { guest: Guest | null; result: LookupResult };
/** Real lookups for People when a saved event is open; absent on the sample home. */
export type PeopleLive = { fill: (ids: string[]) => Promise<Record<string, FillAnswer>>; connected: boolean };
export const PeopleLiveContext = createContext<PeopleLive | null>(null);
export const usePeopleLive = () => useContext(PeopleLiveContext);

const BATCH = 40;
const AUTO_BATCHES = 3;

const triedKey = (eventId: string) => `ripple:people-looked-up:${eventId}`;
function readTried(eventId: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(triedKey(eventId)) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
function writeTried(eventId: string, ids: string[]) {
  try { localStorage.setItem(triedKey(eventId), JSON.stringify([...new Set(ids)].slice(-5000))); } catch { /* private window */ }
}

/**
 * The saved event's real guests. Once loaded, anyone missing a role or company is looked up straight away,
 * a batch at a time, so imported guests fill in without a button press.
 */
export function useEventPeople(eventId: string | null) {
  const load = useServerFn(getEventPeople);
  const enrich = useServerFn(enrichEventGuests);
  const [people, setPeople] = useState<Guest[] | null>(null);
  const [connected, setConnected] = useState(false);

  const merge = (fresh: Guest[]) => setPeople((all) => (all ? all.map((g) => fresh.find((f) => f.id === g.id) ?? g) : all));

  const fill = useCallback(async (ids: string[]) => {
    const out: Record<string, FillAnswer> = {};
    if (!eventId) return out;
    for (let i = 0; i < ids.length; i += BATCH) {
      const r = await enrich({ data: { eventId, guestIds: ids.slice(i, i + BATCH) } });
      if (!r.connected) { ids.forEach((id) => { out[id] = { guest: null, result: "missed" }; }); return out; }
      merge(r.people);
      for (const [id, result] of Object.entries(r.results)) out[id] = { guest: r.people.find((g) => g.id === id) ?? null, result };
    }
    return out;
  }, [eventId, enrich]);

  useEffect(() => {
    if (!eventId) return;
    let live = true;
    void (async () => {
      try {
        const r = await load({ data: { eventId } });
        if (!live) return;
        setPeople(r.people);
        setConnected(r.connected);
        // Anyone already tried on this device waits for a Fill column press, so a miss isn't paid for twice.
        const tried = new Set(readTried(eventId));
        const todo = r.toLookUp.filter((id) => !tried.has(id)).slice(0, BATCH * AUTO_BATCHES);
        if (!r.connected || !todo.length) return;
        for (let i = 0; i < todo.length; i += BATCH) {
          const ids = todo.slice(i, i + BATCH);
          const e = await enrich({ data: { eventId, guestIds: ids } });
          if (!e.connected) return;
          writeTried(eventId, [...tried, ...todo.slice(0, i + BATCH)]);
          if (!live) return;
          merge(e.people);
        }
      } catch (e) {
        console.error("people load failed:", (e as Error).message);
      }
    })();
    return () => { live = false; };
  }, [eventId, load, enrich]);

  return { people, live: eventId && people ? ({ fill, connected } as PeopleLive) : null };
}
