/**
 * A real street map without a map key: picks plain map tiles around the venues and places each pin
 * by its real latitude and longitude, so a New York shortlist shows New York. Pure, so it is tested.
 */
export type TilePoint = { lat: number; lng: number };
export type Tile = { key: string; x: number; y: number; left: number; top: number };
export type TileView = { zoom: number; width: number; height: number; tiles: Tile[]; place: (p: TilePoint) => { left: number; top: number } };

const SIZE = 256;

/** World pixel position of a point at a zoom level (Web Mercator, the projection map tiles use). */
export function worldPixel(p: TilePoint, zoom: number): { x: number; y: number } {
  const scale = SIZE * 2 ** zoom;
  const lat = Math.max(-85.05, Math.min(85.05, p.lat));
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((p.lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
}

/**
 * Tiles covering a width by height box centred on the venues, at the closest zoom that keeps every
 * venue inside the inner `fit` share of the box. Pins come back as pixels inside that box.
 */
export function tileView(points: TilePoint[], width = 1024, height = 768, opts: { fit?: [number, number]; maxZoom?: number; minZoom?: number } = {}): TileView | null {
  const pts = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (!pts.length) return null;
  const [fw, fh] = opts.fit ?? [300, 200];
  const maxZoom = opts.maxZoom ?? 16;
  const minZoom = opts.minZoom ?? 3;
  let zoom = maxZoom;
  for (; zoom > minZoom; zoom--) {
    const px = pts.map((p) => worldPixel(p, zoom));
    const w = Math.max(...px.map((q) => q.x)) - Math.min(...px.map((q) => q.x));
    const h = Math.max(...px.map((q) => q.y)) - Math.min(...px.map((q) => q.y));
    if (w <= fw && h <= fh) break;
  }
  const px = pts.map((p) => worldPixel(p, zoom));
  const cx = (Math.max(...px.map((q) => q.x)) + Math.min(...px.map((q) => q.x))) / 2;
  const cy = (Math.max(...px.map((q) => q.y)) + Math.min(...px.map((q) => q.y))) / 2;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const count = 2 ** zoom;
  const tiles: Tile[] = [];
  for (let ty = Math.floor(y0 / SIZE); ty <= Math.floor((y0 + height) / SIZE); ty++) {
    if (ty < 0 || ty >= count) continue;
    for (let tx = Math.floor(x0 / SIZE); tx <= Math.floor((x0 + width) / SIZE); tx++) {
      const wrapped = ((tx % count) + count) % count;
      tiles.push({ key: `${zoom}/${tx}/${ty}`, x: wrapped, y: ty, left: tx * SIZE - x0, top: ty * SIZE - y0 });
    }
  }
  return {
    zoom, width, height, tiles,
    place: (p) => { const q = worldPixel(p, zoom); return { left: q.x - x0, top: q.y - y0 }; },
  };
}

/** Light or dark plain street tiles (OpenStreetMap data drawn by CARTO), sharp on high density screens. */
export function tileUrl(t: Pick<Tile, "x" | "y">, zoom: number, dark = false): string {
  const sub = "abcd"[(t.x + t.y) % 4];
  return `https://${sub}.basemaps.cartocdn.com/${dark ? "dark_all" : "light_all"}/${zoom}/${t.x}/${t.y}@2x.png`;
}

export const TILE_CREDIT = "© OpenStreetMap contributors © CARTO";
