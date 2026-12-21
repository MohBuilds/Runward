"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { GlobeConfig } from "@/components/ui/globe";

const World = dynamic(() => import("@/components/ui/globe").then(m => m.World), {
  ssr: false,
  loading: () => <span className="rw-globe-wait"/>,
});

const lagos = { lat: 6.52, lng: 3.38, name: "Lagos", color: "#ff8a4d" };
const routes: never[] = [];
const obsidian: GlobeConfig = {
  globeColor: "#0b0c10", emissive: "#0b0c10", emissiveIntensity: 0.1, shininess: 0.9,
  showAtmosphere: true, atmosphereColor: "#8b93a7", atmosphereAltitude: 0.12,
  polygonColor: "rgba(255,255,255,0.65)",
  ambientLight: "#c9d2e3", directionalLeftLight: "#ffffff", directionalTopLight: "#ffffff", pointLight: "#ffffff",
  centre: lagos, city: lagos, autoRotate: false,
};
const still = { ...obsidian, still: true };
const motionQuery = "(prefers-reduced-motion: reduce)";
function watchMotion(onChange: () => void) {
  const query = matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function HeroGlobe() {
  const reduced = useSyncExternalStore(watchMotion, () => matchMedia(motionQuery).matches, () => true);
  return <div className="rw-globe" role="img" aria-label="Obsidian globe centred on Lagos">
    <World key={String(reduced)} data={routes} globeConfig={reduced ? still : obsidian}/>
  </div>;
}
