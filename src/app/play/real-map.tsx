"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { ErrorEvent, GeoJSONSource, Map as MapLibre, MapMouseEvent, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

/** A place drawn on the map: its pin, and its area as a circle in the holder's colour. */
export type MapZone = { idx: number; label: string; lat: number | null; lon: number | null; radius: number | null; polygon?: Point[]; colour: string; initials: string; status: string; faces?: Face[] };
/** Who is at a place: the holder first, then the friends chasing them. */
export type Face = { src: string | null; initial: string; colour: string; holder: boolean; title?: string };
type Point = [lat: number, lon: number];

const lagos: [number, number] = [3.39, 6.47];
// OpenFreeMap: free OpenStreetMap tiles, no key. Attribution is added by MapLibre from the style.
const styleFor = (theme: string | undefined) => `https://tiles.openfreemap.org/styles/${theme === "dark" ? "dark" : "positron"}`;
const empty = { type: "FeatureCollection" as const, features: [] };

function circle(lat: number, lon: number, metres: number): [number, number][] {
  const ring: [number, number][] = [];
  const dLat = metres / 111_320, dLon = metres / (111_320 * Math.cos(lat * Math.PI / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return ring;
}
const line = (points: Point[]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: points.map(([lat, lon]) => [lon, lat]) } });
/** A place's outline: its drawn shape, or a circle around its pin. */
const outline = (z: MapZone): [number, number][] => z.polygon ? [...z.polygon, z.polygon[0]].map(([lat, lon]) => [lon, lat]) : circle(z.lat!, z.lon!, z.radius || 300);
/** A round photo for a pin, falling back to the initial. Built with DOM calls, so names are never read as HTML. */
function face(f: Face, into: HTMLElement) {
  into.textContent = f.initial;
  if (!f.src) return into;
  const img = document.createElement("img");
  img.alt = "";
  img.addEventListener("load", () => into.replaceChildren(img));
  img.src = f.src;
  return into;
}
const resolve = (colour: string, el: Element) => colour.startsWith("var(") ? getComputedStyle(el).getPropertyValue(colour.slice(4, -1)).trim() || "#c3c8d0" : colour;

/**
 * The real map (MapLibre, OpenStreetMap tiles). Shows each place's area in its holder's colour.
 * During an outing it also shows your own position and route; after one, your trace. Only ever yours.
 * With onPick, a tap on the map drops a pin (used to place a league's own places).
 */
export default function RealMap({ zones, selected, onSelect, me, route, trace, traceColour, onPick, focus, locate, panel, label = "Map of the places" }: {
  zones: MapZone[]; selected: number; onSelect: (idx: number) => void;
  me?: { lat: number; lon: number; accuracy: number } | null; route?: Point[]; trace?: Point[] | null; traceColour?: string;
  onPick?: (lat: number, lon: number) => void; focus?: { lat: number; lon: number; zoom?: number } | null; label?: string;
  /** Offers a button that shows your own position, to you only. */
  locate?: boolean;
  /** When given, the map can fill the screen, with this under it. */
  panel?: (close: () => void) => React.ReactNode;
}) {
  const [full, setFull] = useState(false);
  const shown = useRef(selected);
  const popup = useRef<{ remove: () => void } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const markers = useRef<Marker[]>([]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);
  const latest = useRef({ zones, selected, onSelect, me, route, trace, traceColour, onPick, locate });
  const fitted = useRef("");
  const drawnPins = useRef("");
  // During an outing the map keeps you in the middle until you move it yourself.
  const [following, setFollowing] = useState(true);
  const framed = useRef(false);
  // The map's own listeners read the newest props through this. Declared first, so it runs before the drawing below.
  useEffect(() => { latest.current = { zones, selected, onSelect, me, route, trace, traceColour, onPick, locate }; });

  // Create the map once; rebuild its layers whenever the style (light or dark) loads.
  useEffect(() => {
    let gone = false;
    let observer: MutationObserver | undefined;
    import("maplibre-gl").then(maplibre => {
      if (gone || !box.current) return;
      // Served from public/ (see scripts/copy-map-worker.mjs); the version busts old caches after an upgrade.
      maplibre.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${maplibre.getVersion()}`);
      try {
        const m = new maplibre.Map({ container: box.current, style: styleFor(document.documentElement.dataset.theme), center: lagos, zoom: 11, attributionControl: { compact: true }, cooperativeGestures: !latest.current.onPick });
        map.current = m;
        m.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right");
        if (latest.current.locate) m.addControl(new maplibre.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), "bottom-right");
        // Tapping anywhere inside an area picks it, not only its pin.
        m.on("click", "zones-fill", e => { if (!latest.current.onPick) latest.current.onSelect(Number(e.features?.[0]?.properties.idx)); });
        m.on("dragstart", e => { if (e.originalEvent) setFollowing(false); });
        m.on("style.load", () => {
          m.addSource("zones", { type: "geojson", data: empty });
          m.addSource("route", { type: "geojson", data: empty });
          m.addSource("trace", { type: "geojson", data: empty });
          m.addSource("me", { type: "geojson", data: empty });
          m.addLayer({ id: "zones-fill", type: "fill", source: "zones", paint: { "fill-color": ["get", "colour"], "fill-opacity": ["case", ["get", "selected"], 0.32, 0.18] } });
          m.addLayer({ id: "zones-line", type: "line", source: "zones", paint: { "line-color": ["get", "colour"], "line-width": ["case", ["get", "selected"], 3, 1.5] } });
          m.addLayer({ id: "trace", type: "line", source: "trace", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "colour"], "line-width": 5 } });
          m.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#1d6fe0", "line-width": 4, "line-opacity": 0.85 } });
          m.addLayer({ id: "me-accuracy", type: "fill", source: "me", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#1d6fe0", "fill-opacity": 0.12 } });
          m.addLayer({ id: "me", type: "circle", source: "me", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 8, "circle-color": "#1d6fe0", "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 } });
          setReady(n => n + 1);
        });
        m.on("click", (e: MapMouseEvent) => latest.current.onPick?.(e.lngLat.lat, e.lngLat.lng));
        m.on("error", (e: ErrorEvent) => { if (!m.isStyleLoaded() && /style|webgl/i.test(String(e.error?.message))) setFailed(true); });
        // Follow the page's light or dark choice.
        observer = new MutationObserver(() => m.setStyle(styleFor(document.documentElement.dataset.theme)));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      } catch { setFailed(true); }
    }, () => setFailed(true));
    return () => { gone = true; observer?.disconnect(); markers.current.forEach(mk => mk.remove()); map.current?.remove(); map.current = null; };
  }, []);

  // Draw the places, the route and your position.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !box.current) return;
    const { zones, selected, me, route, trace, traceColour } = latest.current;
    const placed = zones.filter(z => z.lat !== null && z.lon !== null);
    (m.getSource("zones") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: placed.map(z => ({
      type: "Feature", properties: { idx: z.idx, colour: resolve(z.colour, box.current!), selected: z.idx === selected },
      geometry: { type: "Polygon", coordinates: [outline(z)] },
    })) });
    (m.getSource("route") as GeoJSONSource | undefined)?.setData(route && route.length > 1 ? line(route) : empty);
    (m.getSource("trace") as GeoJSONSource | undefined)?.setData(trace && trace.length > 1 ? { ...line(trace), properties: { colour: resolve(traceColour ?? "#f45d1e", box.current) } } : empty);
    (m.getSource("me") as GeoJSONSource | undefined)?.setData(me ? { type: "FeatureCollection", features: [
      { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circle(me.lat, me.lon, me.accuracy)] } },
      { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [me.lon, me.lat] } },
    ] } : empty);

    // Pins are rebuilt only when something on them changes, so photos do not flicker while you move.
    const pinKey = JSON.stringify([selected, placed, ready]);
    if (pinKey !== drawnPins.current) import("maplibre-gl").then(maplibre => {
      drawnPins.current = pinKey;
      markers.current.forEach(mk => mk.remove());
      // Who a face is and how far they have gone, in a bubble over the area.
      const tell = (z: MapZone, f?: Face) => {
        popup.current?.remove();
        if (f?.title) popup.current = new maplibre.Popup({ closeButton: false, offset: 34 }).setLngLat([z.lon!, z.lat!]).setText(f.title).addTo(m);
      };
      markers.current = placed.map(z => {
        const pin = document.createElement("button");
        pin.type = "button";
        pin.className = "rw-pin";
        pin.setAttribute("aria-pressed", String(z.idx === selected));
        pin.setAttribute("aria-label", `${z.label}, ${z.status}`);
        pin.style.setProperty("--club", z.colour);
        pin.innerHTML = "<b></b><span></span>";
        const lead = z.faces?.find(f => f.holder), chasing = z.faces?.filter(f => !f.holder) ?? [];
        if (lead) face(lead, pin.querySelector("b")!);
        else pin.querySelector("b")!.textContent = z.initials;
        if (chasing.length) {
          const stack = document.createElement("em");
          // A crowded place shows the first three chasers and how many more there are.
          for (const f of chasing.slice(0, 3)) {
            const small = face(f, document.createElement("i"));
            small.style.setProperty("--ring", f.colour);
            small.addEventListener("click", e => { e.stopPropagation(); latest.current.onSelect(z.idx); tell(z, f); });
            stack.append(small);
          }
          if (chasing.length > 3) {
            const more = document.createElement("i");
            more.textContent = `+${chasing.length - 3}`;
            more.style.setProperty("--ring", "var(--line)");
            stack.append(more);
          }
          pin.append(stack);
        }
        pin.querySelector("span")!.textContent = z.label;
        pin.addEventListener("click", e => { e.stopPropagation(); latest.current.onSelect(z.idx); tell(z, lead); });
        // MapLibre positions the marker element with a transform, so the pin sits inside a plain wrapper.
        const holder = document.createElement("div");
        holder.className = "rw-marker";
        holder.append(pin);
        return new maplibre.Marker({ element: holder }).setLngLat([z.lon!, z.lat!]).addTo(m);
      });
    });

    // Frame all the places once, and again whenever they move.
    const key = placed.map(z => `${z.lat},${z.lon},${z.radius},${z.polygon?.length ?? 0}`).join("|");
    if (placed.length && key !== fitted.current) {
      fitted.current = key;
      import("maplibre-gl").then(maplibre => {
        // Already showing where you are.
        if (framed.current) return;
        const bounds = new maplibre.LngLatBounds();
        for (const z of placed) for (const p of outline(z)) bounds.extend(p);
        m.fitBounds(bounds, { padding: box.current && box.current.clientWidth < 500 ? 20 : 48, maxZoom: 15, duration: 0 });
      });
    }
  }, [ready, zones, selected, me, route, trace, traceColour]);

  // Picking a place moves the map to it. The first view still shows them all.
  useEffect(() => {
    const m = map.current, z = latest.current.zones.find(z => z.idx === selected);
    if (!m || !ready || shown.current === selected) return;
    shown.current = selected;
    if (latest.current.onPick || latest.current.me || !z || z.lat === null || z.lon === null) return;
    import("maplibre-gl").then(maplibre => {
      const bounds = new maplibre.LngLatBounds();
      for (const p of outline(z)) bounds.extend(p);
      m.fitBounds(bounds, { padding: 40, maxZoom: 14, duration: 500 });
    });
  }, [ready, selected]);

  // Full screen: one finger moves the map, and the page behind stays put.
  useEffect(() => {
    const gestures = map.current?.cooperativeGestures;
    if (!full) return;
    gestures?.disable();
    document.body.style.overflow = "hidden";
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", escape);
    return () => { gestures?.enable(); document.body.style.overflow = ""; document.removeEventListener("keydown", escape); };
  }, [full]);

  function showAll() {
    const placed = latest.current.zones.filter(z => z.lat !== null && z.lon !== null);
    popup.current?.remove();
    import("maplibre-gl").then(maplibre => {
      const bounds = new maplibre.LngLatBounds();
      for (const z of placed) for (const p of outline(z)) bounds.extend(p);
      map.current?.fitBounds(bounds, { padding: 32, maxZoom: 15, duration: 500 });
    });
  }

  // Keep you in view during an outing, close enough to see streets. While GPS is away, stay at the end of the route.
  useEffect(() => {
    const m = map.current, end = route?.at(-1), at = me ? [me.lat, me.lon] : end;
    // Never pull the map from under a finger.
    if (!m || !ready || !at || !following || m.isZooming()) return;
    m.jumpTo({ center: [at[1], at[0]], ...(framed.current ? {} : { zoom: 16 }) });
    framed.current = true;
  }, [ready, me, route, following]);
  // Move to a searched place.
  useEffect(() => { if (map.current && focus) map.current.jumpTo({ center: [focus.lon, focus.lat], zoom: focus.zoom ?? 15 }); }, [focus]);

  const unpinned = zones.filter(z => z.lat === null || z.lon === null);
  return <div className={full ? "rw-realmap-wrap rw-full" : "rw-realmap-wrap"}>
    {failed
      ? <p className="rw-realmap rw-map-failed" role="status">The map could not load on this device. The places are listed below.</p>
      : <div ref={box} className="rw-realmap" role="region" aria-label={label}/>}
    {(me || route?.length) && !following && !failed && <div className="rw-maptools">
      <button type="button" onClick={() => setFollowing(true)}>Re-centre</button>
    </div>}
    {panel && !failed && <div className="rw-maptools">
      <button type="button" onClick={showAll}>Show all</button>
      <button type="button" aria-pressed={full} onClick={() => setFull(!full)}>{full ? "Close map" : "Full screen"}</button>
    </div>}
    {panel && full && <div className="rw-mappanel">
      <div className="rw-selector" role="group" aria-label="Areas on the map">{zones.map(z => <button type="button" key={z.idx} aria-pressed={z.idx === selected} onClick={() => onSelect(z.idx)}><span><i style={{ background: z.colour }}/>{z.label}</span></button>)}</div>
      {panel(() => setFull(false))}
    </div>}
    {(failed ? zones : unpinned).length > 0 && <div className="rw-ownplaces" role="group" aria-label={failed ? "Places" : "Places without a map pin"}>
      {(failed ? zones : unpinned).map(z => <button type="button" key={z.idx} className="rw-ownpin" aria-pressed={z.idx === selected} aria-label={`${z.label}, ${z.status}`} onClick={() => onSelect(z.idx)}
        style={{ ["--club" as string]: z.colour }}><b>{z.initials}</b><span>{z.label}</span></button>)}
    </div>}
  </div>;
}
