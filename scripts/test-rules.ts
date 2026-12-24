import assert from "node:assert/strict";
import { stepCounter } from "../src/app/play/steps.ts";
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
assert.ok(zoneDistances(walk(400, 300), [park]).total > 200, "walking elsewhere is still measured");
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

// Step check: ground covered without steps was ridden.
const stepped = (fixes: Fix[], perSecond: number): Fix[] => fixes.map(f => [f[0], f[1], f[2], f[3], Math.round(f[2] * perSecond)]);
assert.equal(zoneDistances(stepped(walk(-300, 600), 1.8), [park]).metres[0], r.metres[0], "walking with steps counts in full");
assert.equal(zoneDistances(stepped(walk(-300, 600, 2.8, 5), 2.7), [park]).ridden, 0, "running");
// Crawling in traffic at 11 km/h, slower than the speed limit: no steps, so nothing.
const danfo = zoneDistances(stepped(walk(-300, 600, 3, 3), 0), [park]);
assert.ok(danfo.metres[0] === 0 && danfo.ridden > 400, "sitting in traffic");
assert.equal(zoneDistances(stepped(walk(-300, 600, 3, 3), 0.1), [park]).metres[0], 0, "a few jolts counted as steps");
// Walk 300 m, then ride 300 m: the walk counts, the ride barely does.
const half = stepped(walk(-240, 280, 1.4), 1.8), rode = walk(47, 190, 4, 3, 8, half.at(-1)![2] + 3);
const mixed = zoneDistances([...half, ...rode.map(f => [f[0], f[1], f[2], f[3], half.at(-1)![4]!] as Fix)], [park]).metres[0];
assert.ok(mixed > 180 && mixed < 380, `walk then ride: ${mixed}`);
assert.ok(parseFixes([[1, 2, 3, 4, 0], [1, 2, 5, 4, 2]]));
assert.equal(parseFixes([[1, 2, 3, 4, 0], [1, 2, 5, 4]]), null, "steps on some readings only");

// The web step detector, fed made-up accelerometer readings at 50 Hz for 20 seconds.
const count = (size: (seconds: number) => number) => {
  const step = stepCounter();
  let total = 0;
  for (let i = 1; i <= 1000; i++) total = step(0, 0, 9.81 + size(i / 50), i * 20);
  return total;
};
const walking = count(t => 2.5 * Math.sin(2 * Math.PI * 1.8 * t));
assert.ok(walking >= 30 && walking <= 37, `walking: ${walking}`);
assert.ok(count(t => 6 * Math.sin(2 * Math.PI * 2.8 * t)) >= 50, "running");
assert.equal(count(() => 0), 0, "still");
assert.equal(count(t => 1.5 * Math.sin(2 * Math.PI * 17 * t)), 0, "engine");
// Potholes: sharp jolts at uneven moments.
const holes = [1.1, 1.5, 3.9, 4.3, 6.8, 9.9, 10.3, 12.9, 16, 16.45, 19.2];
assert.equal(count(t => holes.some(h => t >= h && t < h + 0.1) ? 6 : 0), 0, "potholes");
console.log("rules ok");
