import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Map as MapboxMapType, Marker } from "mapbox-gl";
import { MAPBOX_STYLE, mapboxLight, venueBounds, type VenueDetail } from "@/lib/event-home";
import { PhotoPin } from "./PhotoPin";

type Props = {
  token: string;
  venues: VenueDetail[];
  active: string;
  picked: string | null;
  dark: boolean;
  onSelect: (name: string) => void;
  /** Called when the map can't load, so the drawn map can take its place. */
  onFail: () => void;
};

type Pin = { name: string; el: HTMLButtonElement; root: Root; marker: Marker };

/** The venue map on Mapbox. Loads only in the browser, and only once a public key is set. */
export function MapboxMap({ token, venues, active, picked, dark, onSelect, onFail }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapboxMapType | null>(null);
  const pins = useRef<Pin[]>([]);
  const select = useRef(onSelect);
  const fail = useRef(onFail);
  select.current = onSelect;
  fail.current = onFail;
  const [ready, setReady] = useState(false);
  const shown = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const [{ default: mapboxgl }] = await Promise.all([import("mapbox-gl"), import("mapbox-gl/dist/mapbox-gl.css")]);
        if (!live || !box.current) return;
        mapboxgl.accessToken = token;
        const bounds = venueBounds(venues);
        const m = new mapboxgl.Map({
          container: box.current,
          style: MAPBOX_STYLE,
          // Shop and cafe labels off so the venues are what stands out.
          config: { basemap: { lightPreset: mapboxLight(dark), showPointOfInterestLabels: false, showTransitLabels: false } },
          ...(bounds ? { bounds, fitBoundsOptions: { padding: 64 } } : { center: [-0.1, 51.51] as [number, number], zoom: 11 }),
          attributionControl: false,
          cooperativeGestures: true,
        });
        m.addControl(new mapboxgl.AttributionControl({ compact: true }));
        m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
        m.on("error", (e) => {
          const status = (e.error as { status?: number } | undefined)?.status;
          if (status === 401 || status === 403) fail.current();
        });
        pins.current = venues.map((v) => {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "eh-pin-button";
          el.addEventListener("click", () => select.current(v.name));
          const root = createRoot(el);
          const marker = new mapboxgl.Marker({ element: el, anchor: "bottom" }).setLngLat([v.lng, v.lat]).addTo(m);
          return { name: v.name, el, root, marker };
        });
        map.current = m;
        setReady(true);
      } catch {
        if (live) fail.current();
      }
    })();
    return () => {
      live = false;
      const old = pins.current;
      pins.current = [];
      old.forEach((p) => p.marker.remove());
      // Unmount after React finishes this render, as React asks.
      queueMicrotask(() => old.forEach((p) => p.root.unmount()));
      map.current?.remove();
      map.current = null;
    };
    // The map is built once per key and shortlist; later changes update it in place below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, venues.map((v) => v.name).join("|")]);

  useEffect(() => {
    if (ready) map.current?.setConfigProperty("basemap", "lightPreset", mapboxLight(dark));
  }, [dark, ready]);

  useEffect(() => {
    if (!ready) return;
    for (const p of pins.current) {
      const v = venues.find((x) => x.name === p.name);
      if (!v) continue;
      const on = v.name === active;
      p.el.setAttribute("aria-label", `${v.area}, ${v.name}`);
      p.el.style.zIndex = on ? "3" : v.name === picked ? "2" : "1";
      p.root.render(<PhotoPin venue={v} on={on} picked={v.name === picked} />);
    }
    // The first view fits every venue; after that, move to the one picked from the list.
    const v = venues.find((x) => x.name === active);
    if (v && shown.current !== null && shown.current !== active) map.current?.easeTo({ center: [v.lng, v.lat], duration: 600 });
    shown.current = active;
  }, [active, picked, ready, venues]);

  return <div ref={box} className="relative aspect-[4/3] min-h-64 overflow-hidden bg-muted sm:aspect-auto" />;
}
