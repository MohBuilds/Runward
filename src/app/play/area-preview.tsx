"use client";

import { useState } from "react";
import { lagosAreas } from "./areas";
import RealMap from "./real-map";

const tints = ["#f45d1e", "#2f86ea", "#9b5de5"];
const zones = lagosAreas.map((a, i) => ({ idx: i, label: a.label, lat: a.lat, lon: a.lon, radius: null, polygon: a.polygon, colour: tints[i], initials: a.label[0], status: a.covers }));

/** The three Lagos areas, as cards and on a map. Tap either to see where one is. */
export function AreaPreview() {
  const [selected, setSelected] = useState(0);
  return <div className="rw-areas">
    <ul>{lagosAreas.map((a, i) => <li key={a.key}>
      <button type="button" aria-pressed={i === selected} style={{ ["--club" as string]: tints[i] }} onClick={() => setSelected(i)}><strong>{a.label}</strong><small>{a.covers}</small></button>
    </li>)}</ul>
    <RealMap zones={zones} selected={selected} onSelect={setSelected} label="Map of the three Lagos areas"/>
  </div>;
}
