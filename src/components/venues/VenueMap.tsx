/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { pinPosition, type Venue } from "@/lib/venues";

type Props = { venues: Venue[]; highlighted: string | null; onHighlight: (id: string | null) => void; mode: "sample" | "google" };
const MAPBOX_CSS = "https://api.mapbox.com/mapbox-gl-js/v3.16.0/mapbox-gl.css";
const MAPBOX_JS = "https://api.mapbox.com/mapbox-gl-js/v3.16.0/mapbox-gl.js";
type MapboxMarker = { setLngLat: (lngLat: [number, number]) => MapboxMarker; addTo: (map: MapboxMap) => MapboxMarker; getElement: () => HTMLElement; remove: () => void };
type MapboxBounds = { extend: (lngLat: [number, number]) => void; isEmpty: () => boolean };
type MapboxMap = { fitBounds: (bounds: MapboxBounds, options?: { padding?: number; maxZoom?: number }) => void; on(event: "load", handler: () => void): void; on(event: "error", handler: (event: { error?: { message?: string } }) => void): void; remove: () => void };
type MapboxGL = { accessToken: string; Map: new (options: { container: HTMLElement; style: string; center: [number, number]; zoom: number }) => MapboxMap; LngLatBounds: new () => MapboxBounds; Marker: new (options: { element: HTMLElement }) => MapboxMarker };
declare global { interface Window { rippleVenueMapReady?: () => void; google?: typeof google; mapboxgl?: MapboxGL } }
let mapboxLoading: Promise<MapboxGL> | null = null;
function loadMapbox(): Promise<MapboxGL> {
  if (window.mapboxgl) return Promise.resolve(window.mapboxgl);
  if (mapboxLoading) return mapboxLoading;
  mapboxLoading = new Promise<MapboxGL>((resolve, reject) => {
    if (!document.querySelector(`link[href="${MAPBOX_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = MAPBOX_CSS;
      document.head.appendChild(link);
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = MAPBOX_JS;
    script.onload = () => { if (window.mapboxgl) resolve(window.mapboxgl); else { mapboxLoading = null; reject(new Error("Map unavailable")); } };
    script.onerror = () => { mapboxLoading = null; reject(new Error("Map unavailable")); };
    document.head.appendChild(script);
  });
  return mapboxLoading;
}
function stylePin(el: HTMLButtonElement, active: boolean) {
  el.style.width = active ? "32px" : "28px";
  el.style.height = active ? "32px" : "28px";
  el.style.borderRadius = "999px";
  el.style.border = "2px solid var(--color-primary)";
  el.style.background = active ? "var(--color-primary)" : "var(--color-background)";
  el.style.color = active ? "var(--color-primary-foreground)" : "var(--color-primary)";
  el.style.font = "600 12px Arimo, sans-serif";
  el.style.cursor = "pointer";
  el.style.padding = "0";
  el.style.zIndex = active ? "2" : "1";
}
function MapboxLive({ venues, highlighted, onHighlight, token }: Omit<Props, "mode"> & { token: string }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapboxMap | null>(null);
  const markers = useRef<{ id: string; marker: MapboxMarker; button: HTMLButtonElement }[]>([]);
  const highlightedRef = useRef(highlighted);
  highlightedRef.current = highlighted;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void loadMapbox().then((mapbox) => {
      if (!active || !container.current) return;
      mapbox.accessToken = token;
      const next = new mapbox.Map({ container: container.current, style: "mapbox://styles/mapbox/light-v11", center: [-73.985, 40.731], zoom: 11 });
      next.on("load", () => { if (active) setReady(true); });
      next.on("error", (event) => { if (active && /token|unauthorized|forbidden/i.test(event.error?.message ?? "")) setError(true); });
      map.current = next;
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; setReady(false); markers.current.forEach(m => m.marker.remove()); markers.current = []; map.current?.remove(); map.current = null; };
  }, [token]);
  useEffect(() => {
    const current = map.current;
    const mapbox = window.mapboxgl;
    if (!ready || !current || !mapbox) return;
    markers.current.forEach(m => m.marker.remove());
    const bounds = new mapbox.LngLatBounds();
    markers.current = venues.flatMap((venue, index) => {
      if (venue.lat === null || venue.lng === null) return [];
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(index + 1);
      button.title = venue.name;
      button.setAttribute("aria-label", venue.name);
      stylePin(button, highlightedRef.current === venue.id);
      button.addEventListener("mouseenter", () => onHighlight(venue.id));
      button.addEventListener("mouseleave", () => onHighlight(null));
      button.addEventListener("focus", () => onHighlight(venue.id));
      button.addEventListener("blur", () => onHighlight(null));
      bounds.extend([venue.lng, venue.lat]);
      return [{ id: venue.id, button, marker: new mapbox.Marker({ element: button }).setLngLat([venue.lng, venue.lat]).addTo(current) }];
    });
    if (!bounds.isEmpty()) current.fitBounds(bounds, { padding: 48, maxZoom: 14 });
  }, [venues, ready, onHighlight]);
  useEffect(() => { markers.current.forEach(m => stylePin(m.button, m.id === highlighted)); }, [highlighted]);
  return <div className="relative h-[520px] w-full overflow-hidden rounded-lg border border-border bg-card"><div ref={container} className="h-full w-full" aria-label="Map of venue results" />{error && <div role="status" className="absolute inset-0 grid place-items-center bg-card p-8 text-center text-sm text-muted-foreground">Map could not load. Venue results are still available.</div>}</div>;
}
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
  const googleKey = import.meta.env["VITE_GOOGLE_MAPS_BROWSER_KEY"] || import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
  const mapboxToken = import.meta.env["VITE_MAPBOX_TOKEN"];
  if (props.mode === "google" && googleKey) return <LiveMap {...props} apiKey={googleKey} />;
  if (props.mode === "sample" && mapboxToken) return <MapboxLive {...props} token={mapboxToken} />;
  if (googleKey) return <LiveMap {...props} apiKey={googleKey} />;
  return <section aria-label="Venue map preview" className="overflow-hidden rounded-lg border border-border bg-card">
    <header className="border-b border-border p-4"><h3 className="flex items-center gap-2 text-sm font-medium"><MapPin className="size-4 text-primary" />{props.mode === "sample" ? "Map preview. The map appears once a Mapbox token is added." : "Map preview. Google map appears once the key is added."}</h3></header>
    <svg viewBox="0 0 500 600" role="img" aria-label="Illustrative New York neighbourhood pin board" className="h-auto max-h-[600px] w-full bg-info-soft">
      <path d="M0 0H118L185 118 225 205 230 360 290 460 365 600H0Z" fill="var(--color-card)" />
      <path d="M224 0H343L341 105 300 190 265 250 254 354 230 412 181 344 175 274 193 175 199 111Z" fill="var(--color-background)" stroke="var(--color-border)" strokeWidth="2" />
      <path d="M500 0H383L356 130 312 230 305 343 269 433 320 600H500Z" fill="var(--color-card)" />
      <g stroke="var(--color-border)" strokeWidth="1.5" opacity="0.9"><path d="M213 66L333 83M210 102L325 119M205 140L308 159M196 181L288 202M186 223L276 245M182 268L261 284M184 308L250 327M200 350L242 360M223 18L205 327M260 18L227 368M297 20L247 335M336 20L269 244" /></g>
      <path d="M250 325L374 325M234 403L353 442" stroke="var(--color-muted-foreground)" strokeWidth="3" strokeDasharray="5 5" />
      <g fill="var(--color-muted-foreground)" fontFamily="Arimo, sans-serif" fontSize="12"><text x="50" y="240" transform="rotate(-65 50 240)">Hudson River</text><text x="312" y="268" transform="rotate(-65 312 268)">East River</text><text x="195" y="65">Midtown East</text><text x="98" y="173">Chelsea</text><text x="210" y="223">Flatiron</text><text x="54" y="285">West Village</text><text x="169" y="337">SoHo</text><text x="264" y="374">Lower East Side</text><text x="364" y="204">Williamsburg</text><text x="320" y="464">DUMBO</text><text x="75" y="540" fontSize="16" fill="var(--color-foreground)">New York</text></g>
      {props.mode === "sample" && props.venues.map((venue, i) => {
        const p = pinPosition(venue.lat, venue.lng);
        if (!p) return null;
        const active = props.highlighted === venue.id;
        return <g key={venue.id} transform={`translate(${p.x},${p.y})`} onMouseEnter={() => props.onHighlight(venue.id)} onMouseLeave={() => props.onHighlight(null)}><title>{venue.name}</title><circle r={active ? 20 : 16} fill={active ? "var(--color-primary)" : "var(--color-background)"} stroke="var(--color-primary)" strokeWidth={active ? 3 : 2} /><text textAnchor="middle" dominantBaseline="central" fill={active ? "var(--color-primary-foreground)" : "var(--color-primary)"} fontFamily="Arimo, sans-serif" fontSize="12" fontWeight="600">{i + 1}</text></g>;
      })}
    </svg>
    <p className="border-t border-border p-3 text-xs text-muted-foreground">{props.mode === "sample" ? "Illustrative neighbourhood positions for fictional sample venues." : "Live venue locations are shown only on a Google map."}</p>
  </section>;
}