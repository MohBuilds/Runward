/* eslint-disable @next/next/no-img-element -- map tiles are fixed-size remote images */
// A fixed view of central Lagos from OpenStreetMap tiles. Fine for a small pilot;
// a public launch needs a tile provider that permits production traffic.
const zoom = 13;
const tile = (lat: number, lon: number) => ({
  x: (lon + 180) / 360 * 2 ** zoom,
  y: (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** zoom,
});
const topLeft = tile(6.535, 3.325);
const bottomRight = tile(6.415, 3.495);
const width = bottomRight.x - topLeft.x;
const height = bottomRight.y - topLeft.y;
const range = (from: number, to: number) => Array.from({ length: Math.floor(to) - Math.floor(from) + 1 }, (_, i) => Math.floor(from) + i);
const percent = (value: number) => `${value * 100}%`;

export type Pin = { idx: number; label: string; lat: number; lon: number; initials: string; colour: string; status: string };

export default function TurfMap({ pins, selected, onSelect }: { pins: Pin[]; selected: number; onSelect: (place: number) => void }) {
  return <div className="rw-map" style={{ aspectRatio: `${width} / ${height}` }}>
    {range(topLeft.x, bottomRight.x).flatMap(x => range(topLeft.y, bottomRight.y).map(y =>
      <img key={`${x}-${y}`} alt="" referrerPolicy="strict-origin" src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`}
        style={{ left: percent((x - topLeft.x) / width), top: percent((y - topLeft.y) / height), width: percent(1 / width), height: percent(1 / height) }}/>))}
    {pins.map(pin => {
      const at = tile(pin.lat, pin.lon);
      return <button type="button" key={pin.idx} className="rw-pin" aria-pressed={pin.idx === selected} aria-label={`${pin.label}, ${pin.status}`} onClick={() => onSelect(pin.idx)}
        style={{ left: percent((at.x - topLeft.x) / width), top: percent((at.y - topLeft.y) / height), ["--club" as string]: pin.colour }}>
        <b>{pin.initials}</b><span>{pin.label}</span>
      </button>;
    })}
    <a className="rw-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
  </div>;
}
