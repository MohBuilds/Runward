import assert from "node:assert/strict";
import { inside, zoneDistances, parseFixes, metresBetween, type Fix } from "../src/server/league/rules.ts";

// GPS rules on synthetic walks: what counts, and what must not (drift, cars, weak signal, spikes). No database needed.
const park = { lat: 6.4493, lon: 3.3963, radius: 250 };
const dLat = (m: number) => m / 111_320;
// Walk north through the park centre at 1.4 m/s, a reading every 5 s (7 m) for 600 m, starting 300 m south.
const walk = (startM: number, metres: number, speed = 1.4, every = 5, acc = 8, t0 = 0): Fix[] => {
  const out: Fix[] = [];
  for (let t = 0, m = startM; m <= startM + metres; t += every, m += speed * every)
    out.push([Math.round((park.lat + dLat(m)) * 1e5), Math.round(park.lon * 1e5), t0 + t, acc]);
  return out;
};
const r = zoneDistances(walk(-300, 600), [park, null, null]);
assert.ok(r.metres[0] > 430 && r.metres[0] <= 500, String(r.metres[0]));
assert.ok(r.traces[0].length > 10);
assert.ok(r.traces[0].every(([la, lo]) => metresBetween(park.lat, park.lon, la, lo) <= 250), "trace stays inside the area");
// Outside the area: nothing.
assert.equal(zoneDistances(walk(400, 300), [park]).metres[0], 0);
// Standing still with 6 m jitter for 10 minutes: drift earns nothing.
const still: Fix[] = Array.from({ length: 600 }, (_, t) => [Math.round((park.lat + dLat(Math.sin(t) * 6)) * 1e5), Math.round((park.lon + dLat(Math.cos(t * 1.7) * 6)) * 1e5), t, 6]);
assert.equal(zoneDistances(still, [park]).metres[0], 0, "drift");
// Driving through at 15 m/s: nothing.
assert.equal(zoneDistances(walk(-300, 600, 15, 2), [park]).metres[0], 0, "car");
// Weak signal (±80 m): ignored.
assert.equal(zoneDistances(walk(-300, 600, 1.4, 5, 80), [park]).metres[0], 0, "weak gps");
// A single GPS spike in the middle of a walk is skipped, the walk still counts.
const spiky = walk(-200, 400); spiky[30] = [spiky[30][0] + 2000, spiky[30][1], spiky[30][2], 8];
assert.equal(zoneDistances(spiky, [park]).metres[0], zoneDistances(walk(-200, 400), [park]).metres[0], "spike ignored");
assert.equal(parseFixes([[1, 2, 3]]), null); assert.equal(parseFixes([[1, 2, 5, 4], [1, 2, 3, 4]]), null, "time goes back");
// A drawn area counts what is inside its edges, not what is near its pin.
const square = { lat: 6.5, lon: 3.3, radius: 0, polygon: [[6.49, 3.29], [6.51, 3.29], [6.51, 3.31], [6.49, 3.31]] as [number, number][] };
assert.ok(inside(square, 6.505, 3.309) && !inside(square, 6.505, 3.311) && !inside(square, 6.52, 3.3));
console.log("rules ok");
