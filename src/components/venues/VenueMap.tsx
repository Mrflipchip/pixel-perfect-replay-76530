/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { pinPosition, type Venue } from "@/lib/venues";

type Props = { venues: Venue[]; highlighted: string | null; onHighlight: (id: string | null) => void; mode: "sample" | "google" };
declare global { interface Window { rippleVenueMapReady?: () => void; google?: typeof google } }
let mapsLoading: Promise<void> | null = null;
function loadMaps(key: string): Promise<void> {
  if (window.google?.maps?.Map) return Promise.resolve();
  if (mapsLoading) return mapsLoading;
  mapsLoading = new Promise<void>((resolve, reject) => {
    window.rippleVenueMapReady = () => { resolve(); delete window.rippleVenueMapReady; };
    const script = document.createElement("script");
    script.async = true;
    const url = new URL("https://maps.googleapis.com/maps/api/js");
    url.search = new URLSearchParams({ key, loading: "async", callback: "rippleVenueMapReady", channel: import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] || "gmp_lovable_agentskills_v1", language: "en", region: "US" }).toString();
    script.src = url.toString();
    script.onerror = () => { mapsLoading = null; reject(new Error("Map unavailable")); };
    document.head.appendChild(script);
  });
  return mapsLoading;
}
function LiveMap({ venues, highlighted, onHighlight, apiKey }: Omit<Props, "mode"> & { apiKey: string }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const markers = useRef<{ id: string; marker: google.maps.Marker }[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void loadMaps(apiKey).then(() => {
      if (!active || !container.current) return;
      map.current = new google.maps.Map(container.current, { center: { lat: 40.731, lng: -73.985 }, zoom: 12, clickableIcons: false, mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
      setReady(true);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; markers.current.forEach(m => { google.maps.event.clearInstanceListeners(m.marker); m.marker.setMap(null); }); markers.current = []; map.current = null; };
  }, [apiKey]);
  useEffect(() => {
    if (!ready || !map.current) return;
    markers.current.forEach(m => { google.maps.event.clearInstanceListeners(m.marker); m.marker.setMap(null); });
    const bounds = new google.maps.LatLngBounds();
    markers.current = venues.flatMap((v, i) => {
      if (v.lat === null || v.lng === null) return [];
      const position = { lat: v.lat, lng: v.lng };
      bounds.extend(position);
      const marker = new google.maps.Marker({ map: map.current, position, title: v.name, label: String(i + 1) });
      marker.addListener("mouseover", () => onHighlight(v.id));
      marker.addListener("mouseout", () => onHighlight(null));
      return [{ id: v.id, marker }];
    });
    if (!bounds.isEmpty()) map.current.fitBounds(bounds, 50);
  }, [venues, ready, onHighlight]);
  useEffect(() => { if (!ready) return; markers.current.forEach(m => { m.marker.setAnimation(m.id === highlighted ? google.maps.Animation.BOUNCE : null); m.marker.setZIndex(m.id === highlighted ? 1000 : 1); }); }, [highlighted, ready]);
  return <div className="relative h-[520px] w-full overflow-hidden rounded-lg border border-border bg-card"><div ref={container} className="h-full w-full" aria-label="Google map of venue results" />{error && <div role="status" className="absolute inset-0 grid place-items-center bg-card p-8 text-center text-sm text-muted-foreground">Google map could not load. Venue results are still available.</div>}</div>;
}

export function VenueMap(props: Props) {
  const apiKey = import.meta.env["VITE_GOOGLE_MAPS_BROWSER_KEY"] || import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
  if (apiKey) return <LiveMap {...props} apiKey={apiKey} />;
  return <section aria-label="Venue map preview" className="overflow-hidden rounded-lg border border-border bg-card">
    <header className="border-b border-border p-4"><h3 className="flex items-center gap-2 text-sm font-medium"><MapPin className="size-4 text-primary" />Map preview. Google map appears once the key is added.</h3></header>
    <svg viewBox="0 0 500 600" role="img" aria-label="Illustrative New York neighbourhood pin board" className="h-auto max-h-[600px] w-full bg-info-soft">
      <path d="M0 0H118L185 118 225 205 230 360 290 460 365 600H0Z" fill="var(--color-card)" />
      <path d="M224 0H343L341 105 300 190 265 250 254 354 230 412 181 344 175 274 193 175 199 111Z" fill="var(--color-background)" stroke="var(--color-border)" strokeWidth="2" />
      <path d="M500 0H383L356 130 312 230 305 343 269 433 320 600H500Z" fill="var(--color-card)" />
      <g stroke="var(--color-border)" strokeWidth="1.5" opacity="0.9"><path d="M213 66L333 83M210 102L325 119M205 140L308 159M196 181L288 202M186 223L276 245M182 268L261 284M184 308L250 327M200 350L242 360M223 18L205 327M260 18L227 368M297 20L247 335M336 20L269 244" /></g>
      <path d="M250 325L374 325M234 403L353 442" stroke="var(--color-muted-foreground)" strokeWidth="3" strokeDasharray="5 5" />
      <g fill="var(--color-muted-foreground)" fontFamily="Geist, sans-serif" fontSize="12"><text x="50" y="240" transform="rotate(-65 50 240)">Hudson River</text><text x="312" y="268" transform="rotate(-65 312 268)">East River</text><text x="195" y="65">Midtown East</text><text x="98" y="173">Chelsea</text><text x="210" y="223">Flatiron</text><text x="54" y="285">West Village</text><text x="169" y="337">SoHo</text><text x="264" y="374">Lower East Side</text><text x="364" y="204">Williamsburg</text><text x="320" y="464">DUMBO</text><text x="75" y="540" fontSize="16" fill="var(--color-foreground)">New York</text></g>
      {props.mode === "sample" && props.venues.map((venue, i) => {
        const p = pinPosition(venue.lat, venue.lng);
        if (!p) return null;
        const active = props.highlighted === venue.id;
        return <g key={venue.id} transform={`translate(${p.x},${p.y})`} onMouseEnter={() => props.onHighlight(venue.id)} onMouseLeave={() => props.onHighlight(null)}><title>{venue.name}</title><circle r={active ? 20 : 16} fill={active ? "var(--color-primary)" : "var(--color-background)"} stroke="var(--color-primary)" strokeWidth={active ? 3 : 2} /><text textAnchor="middle" dominantBaseline="central" fill={active ? "var(--color-primary-foreground)" : "var(--color-primary)"} fontFamily="Geist, sans-serif" fontSize="12" fontWeight="600">{i + 1}</text></g>;
      })}
    </svg>
    <p className="border-t border-border p-3 text-xs text-muted-foreground">{props.mode === "sample" ? "Illustrative neighbourhood positions for fictional sample venues." : "Live venue locations are shown only on a Google map."}</p>
  </section>;
}