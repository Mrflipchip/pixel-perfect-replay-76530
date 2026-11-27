import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getRecentDoorEvents } from "@/lib/checkin.functions";
import { Button } from "@/components/ui/button";

export function DoorCheckinStrip() {
  const fetchEvents = useServerFn(getRecentDoorEvents);
  const [events, setEvents] = useState<Awaited<ReturnType<typeof getRecentDoorEvents>>>([]);
  const [note, setNote] = useState("Loading scanner links…");
  useEffect(() => {
    let live = true;
    async function load() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { if (live) setNote("Scanner links are available to signed in event owners."); return; }
      try {
        const rows = await fetchEvents();
        if (live) { setEvents(rows); setNote(rows.length ? "" : "No events with guests yet."); }
      } catch { if (live) setNote("Could not load scanner links. Try again later."); }
    }
    void load();
    const interval = setInterval(() => void load(), 10000);
    return () => { live = false; clearInterval(interval); };
  }, [fetchEvents]);
  return <section className="rounded-lg border border-border bg-card p-4" aria-label="Door check in"><h2 className="flex items-center gap-2 text-sm font-semibold"><ScanLine className="h-4 w-4 text-primary" />Door check in</h2>{note && <p className="mt-2 text-sm text-muted-foreground">{note}</p>}<div className="divide-y divide-border">{events.map(e => <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-medium">{e.name}</p><p className="text-xs text-muted-foreground">{e.arrived} of {e.total} arrived</p></div><Button asChild variant="outline" size="sm"><Link to="/checkin" search={{ key: e.key }}>Open door scanner</Link></Button></div>)}</div></section>;
}