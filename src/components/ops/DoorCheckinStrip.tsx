import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getRecentDoorEvents } from "@/lib/checkin.functions";
import { Button } from "@/components/ui/button";

export function DoorCheckinStrip() {
  const fetchEvents = useServerFn(getRecentDoorEvents);
  const [events, setEvents] = useState<Awaited<ReturnType<typeof getRecentDoorEvents>>>([]);
  useEffect(() => {
    let live = true;
    async function load() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { if (live) setEvents([]); return; }
      try {
        const rows = await fetchEvents();
        if (live) setEvents(rows);
      } catch { if (live) setEvents([]); }
    }
    void load();
    const interval = setInterval(() => void load(), 10000);
    return () => { live = false; clearInterval(interval); };
  }, [fetchEvents]);
  if (!events.length) return null;
  return <section className="divide-y divide-border" aria-label="Door check in">{events.map(e => <div key={e.id} className="flex flex-wrap items-center gap-3 py-2 text-sm"><span className="font-medium">{e.name}</span><span className="text-muted-foreground">{e.arrived} of {e.total} arrived</span><Button asChild variant="link" size="sm"><Link to="/checkin" search={{ key: e.key }}>Open door scanner</Link></Button></div>)}</section>;
}