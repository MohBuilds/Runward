import { bridges, creeks, roads, view, water } from "./lagos-shapes";

const left = (lon: number) => `${(lon - view.west) / (view.east - view.west) * 100}%`;
const top = (lat: number) => `${(view.north - lat) / (view.north - view.south) * 100}%`;
const areas: [string, number, number][] = [["Surulere", 6.5, 3.343], ["Yaba", 6.509, 3.376], ["Apapa", 6.446, 3.355], ["Lagos Island", 6.459, 3.39], ["Ikoyi", 6.452, 3.437], ["Victoria Island", 6.427, 3.425], ["Lekki", 6.437, 3.478], ["Lagos Lagoon", 6.497, 3.435]];

export type Pin = { idx: number; label: string; lat: number | null; lon: number | null; initials: string; colour: string; status: string };

/**
 * Our own drawing of central Lagos: lagoon, main roads and bridges.
 * Places the captain named themselves have no position, so they sit in a strip along the top.
 */
export default function TurfMap({ pins, selected, onSelect }: { pins: Pin[]; selected: number; onSelect: (place: number) => void }) {
  const mapped = pins.filter(p => p.lat !== null && p.lon !== null);
  const own = pins.filter(p => p.lat === null || p.lon === null);
  const marker = (pin: Pin) => <><b>{pin.initials}</b><span>{pin.label}</span></>;
  return <div className="rw-map" style={{ aspectRatio: `${view.width} / ${view.height}` }}>
    <svg viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
      {water.map((d, i) => <path key={i} d={d} className="rw-water" fillRule="evenodd"/>)}
      {creeks.map(([width, d]) => <path key={width} d={d} className="rw-creek" strokeWidth={width}/>)}
      <path d={roads} className="rw-road"/>
      <path d={bridges} className="rw-bridge"/>
    </svg>
    {areas.map(([name, lat, lon]) => <em key={name} style={{ left: left(lon), top: top(lat) }}>{name}</em>)}
    {mapped.map(pin => <button type="button" key={pin.idx} className="rw-pin" aria-pressed={pin.idx === selected} aria-label={`${pin.label}, ${pin.status}`} onClick={() => onSelect(pin.idx)}
      style={{ left: left(pin.lon!), top: top(pin.lat!), ["--club" as string]: pin.colour }}>{marker(pin)}</button>)}
    {own.length > 0 && <div className="rw-ownplaces" role="group" aria-label="Your own places, not on the map">
      {own.map(pin => <button type="button" key={pin.idx} className="rw-ownpin" aria-pressed={pin.idx === selected} aria-label={`${pin.label}, ${pin.status}`} onClick={() => onSelect(pin.idx)}
        style={{ ["--club" as string]: pin.colour }}>{marker(pin)}</button>)}
    </div>}
    <a className="rw-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
  </div>;
}
