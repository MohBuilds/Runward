"use client";

import { useEffect, useRef } from "react";

// A rough outline of Africa as [longitude, latitude]; enough to read as the continent in dots.
const africa: [number, number][] = [[-6,36],[10,37],[20,32],[32,31],[35,24],[39,16],[43,12],[51,12],[48,4],[40,-4],[40,-15],[35,-22],[30,-31],[20,-35],[17,-29],[12,-18],[13,-7],[9,-1],[9,4],[3,6],[-8,4],[-15,10],[-17,15],[-17,21],[-10,30]];
const lagos: [number, number] = [3.38, 6.52];

function inside([x, y]: [number, number]) {
  let hit = false;
  for (let i = 0, j = africa.length - 1; i < africa.length; j = i++) {
    const [ax, ay] = africa[i], [bx, by] = africa[j];
    if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

const dots: { lon: number; lat: number; land: boolean }[] = [];
for (let lat = -78; lat <= 78; lat += 3) {
  const step = 3 / Math.max(0.25, Math.cos(lat * Math.PI / 180));
  for (let lon = -180; lon < 180; lon += step) dots.push({ lon, lat, land: inside([lon, lat]) });
}

/** Unit vector for a point on a globe turned to face `centre` longitude, tilted slightly north. */
function project(lon: number, lat: number, centre: number) {
  const a = (lon - centre) * Math.PI / 180, b = lat * Math.PI / 180, tilt = 0.2;
  const x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a);
  return { x, y: y * Math.cos(tilt) - z * Math.sin(tilt), z: y * Math.sin(tilt) + z * Math.cos(tilt) };
}

const orbits = [
  { radius: 1.16, tilt: -0.34, speed: 0.00033, phase: 0, colour: "#ff6a2b" },
  { radius: 1.28, tilt: 0.22, speed: -0.00024, phase: 2.2, colour: "#5aa9ff" },
  { radius: 1.4, tilt: -0.08, speed: 0.00018, phase: 4.1, colour: "#c58cff" },
];

export function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, visible = true;

    function draw(time: number) {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const size = canvas!.clientWidth;
      if (canvas!.width !== Math.round(size * ratio)) canvas!.width = canvas!.height = Math.round(size * ratio);
      const c = context!;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, size, size);
      const mid = size / 2, r = size * 0.34;
      // A slow sway around Lagos, so the city never turns out of sight.
      const centre = 14 + Math.sin(time * 0.00012) * 28;

      const glow = c.createRadialGradient(mid - r * 0.3, mid - r * 0.4, r * 0.1, mid, mid, r);
      glow.addColorStop(0, "#1a1d22");
      glow.addColorStop(1, "#0a0b0e");
      c.fillStyle = glow;
      c.beginPath(); c.arc(mid, mid, r, 0, 7); c.fill();

      for (const dot of dots) {
        const p = project(dot.lon, dot.lat, centre);
        if (p.z <= 0) continue;
        c.fillStyle = dot.land ? `rgba(244,245,246,${0.25 + p.z * 0.6})` : `rgba(244,245,246,${0.04 + p.z * 0.09})`;
        c.beginPath(); c.arc(mid + p.x * r, mid - p.y * r, dot.land ? size * 0.0036 : size * 0.0022, 0, 7); c.fill();
      }

      const home = project(...lagos, centre);
      const hx = mid + home.x * r, hy = mid - home.y * r, pulse = (time % 2200) / 2200;
      c.strokeStyle = `rgba(255,106,43,${1 - pulse})`;
      c.lineWidth = 1.5;
      c.beginPath(); c.arc(hx, hy, size * (0.012 + pulse * 0.05), 0, 7); c.stroke();
      c.fillStyle = "#ff6a2b";
      c.beginPath(); c.arc(hx, hy, size * 0.012, 0, 7); c.fill();
      c.fillStyle = "#f4f5f6";
      c.font = `600 ${Math.max(11, size * 0.028)}px system-ui, sans-serif`;
      c.fillText("Lagos", hx + size * 0.02, hy - size * 0.015);

      for (const orbit of orbits) {
        const rx = r * orbit.radius, ry = rx * 0.3;
        c.save();
        c.translate(mid, mid);
        c.rotate(orbit.tilt);
        c.strokeStyle = "rgba(244,245,246,.12)";
        c.lineWidth = 1;
        c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.stroke();
        const at = orbit.phase + time * orbit.speed;
        for (let tail = 14; tail >= 0; tail--) {
          const a = at - tail * 0.035 * Math.sign(orbit.speed);
          const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
          // Hide the runner while it passes behind the globe.
          if (Math.sin(a) < 0 && Math.hypot(x, y) < r) continue;
          c.globalAlpha = 1 - tail / 15;
          c.fillStyle = orbit.colour;
          c.beginPath(); c.arc(x, y, size * 0.011 * (1 - tail / 24), 0, 7); c.fill();
        }
        c.restore();
      }
      if (!still && visible) frame = requestAnimationFrame(draw);
    }

    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) frame = requestAnimationFrame(draw);
    });
    watch.observe(canvas);
    return () => { watch.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  return <canvas ref={ref} className="rw-globe" role="img" aria-label="A globe turned to Lagos, with three runners circling it"/>;
}
