/**
 * Counts steps from raw accelerometer readings (m/s², gravity included). A step is a bump in the
 * size of the acceleration, and only a run of evenly spaced bumps counts: walking has a rhythm,
 * while potholes and a shaking engine do not. Returns a function that takes each reading and
 * gives back the steps counted so far.
 */
export function stepCounter() {
  let steps = 0, run = 0, gravity = 0, smooth = 0, last = 0, peak = 0, gap = 0, low = true;
  return (x: number, y: number, z: number, ms: number) => {
    const size = Math.hypot(x, y, z), dt = Math.min(0.1, Math.max(0.001, (ms - last) / 1000));
    if (!last) gravity = smooth = size;
    last = ms;
    gravity += (size - gravity) * dt / (1 + dt);
    smooth += (size - smooth) * dt / (0.06 + dt);
    const swing = smooth - gravity;
    if (swing < 0) low = true;
    if (!low || swing < 1) return steps;
    const since = ms - peak;
    // Too soon after the last bump to be another step.
    if (since < 270) return steps;
    low = false; peak = ms;
    const even = since <= 1100 && (run === 1 || Math.abs(since - gap) <= gap * 0.3);
    run = even ? run + 1 : 1;
    gap = since;
    // Five in a row is walking; count those five, then each one after.
    if (run === 5) steps += 5; else if (run > 5) steps += 1;
    return steps;
  };
}
