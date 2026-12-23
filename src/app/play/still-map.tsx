import { bridges, creeks, roads, view, water } from "./lagos-shapes";
import { landmarks } from "./places";
import { seatColours } from "./seats";

const x = (lon: number) => (lon - view.west) / (view.east - view.west) * view.width;
const y = (lat: number) => (view.north - lat) / (view.north - view.south) * view.height;
// One drawing unit is about 22 m here; small areas are drawn a little larger so they read at phone size.
const metresPerUnit = (view.east - view.west) * 111_320 * Math.cos(6.47 * Math.PI / 180) / view.width;
const r = (metres: number) => Math.max(26, metres / metresPerUnit);

const place = (label: string) => landmarks.find(l => l.label === label)!;
/** An example league, labelled as one: you, your friend, and a place nobody holds yet. */
const example = [
  { ...place("Freedom Park"), colour: seatColours[0], line: "You hold Freedom Park", end: false },
  { ...place("UNILAG"), colour: seatColours[1], line: "Your friend holds UNILAG", end: false },
  { ...place("Lekki Phase 1"), colour: "var(--unheld)", line: "Lekki Phase 1 is open", end: true },
];

/** The home page picture: central Lagos with three places in their holders' colours. Still, no script. */
export function StillMap() {
  return <figure className="rw-still">
    <div className="rw-map" style={{ aspectRatio: `${view.width} / ${view.height}` }}>
      <svg viewBox={`0 0 ${view.width} ${view.height}`} role="img" aria-label="Example map of central Lagos: you hold Freedom Park, your friend holds UNILAG, and Lekki Phase 1 is open.">
        {water.map((d, i) => <path key={i} d={d} className="rw-water" fillRule="evenodd"/>)}
        {creeks.map(([width, d]) => <path key={width} d={d} className="rw-creek" strokeWidth={width}/>)}
        <path d={roads} className="rw-road"/>
        <path d={bridges} className="rw-bridge"/>
        {example.map(p => <circle key={p.label} cx={x(p.lon)} cy={y(p.lat)} r={r(p.radius)} style={{ fill: p.colour, stroke: p.colour }} className="rw-still-zone"/>)}
      </svg>
      {example.map(p => <span key={p.label} className="rw-still-label" data-end={p.end || undefined} aria-hidden="true"
        style={{ left: `${x(p.lon) / view.width * 100}%`, top: `${y(p.lat) / view.height * 100}%`, ["--club" as string]: p.colour }}>{p.label}</span>)}
      <a className="rw-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    </div>
    <figcaption>
      <ul className="rw-still-legend">{example.map(p => <li key={p.label}><i style={{ background: p.colour }}/>{p.line}</li>)}</ul>
      <span className="rw-note">An example league. Shaded areas are where distance counts.</span>
    </figcaption>
  </figure>;
}
