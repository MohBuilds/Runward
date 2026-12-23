/** Public landmarks a captain can pick, each with the area (metres around its pin) where GPS distance counts. */
export const landmarks = [
  { label: "National Stadium", lat: 6.4969, lon: 3.3647, radius: 500 },
  { label: "UNILAG", lat: 6.5158, lon: 3.3898, radius: 1000 },
  { label: "Freedom Park", lat: 6.4493, lon: 3.3963, radius: 250 },
  { label: "Muri Okunola Park", lat: 6.4355, lon: 3.4217, radius: 250 },
  { label: "Lekki Phase 1", lat: 6.4478, lon: 3.4723, radius: 1000 },
];

/** Area sizes a captain can choose for a place they pin themselves. */
export const radii = [{ metres: 250, label: "Small (250 m around the pin)" }, { metres: 500, label: "Medium (500 m)" }, { metres: 1000, label: "Large (1 km)" }];

/** A place as the setup form sends it. A pin is required for GPS; without one only typed distance counts. */
export type PlaceInput = { label: string; lat: number | null; lon: number | null; radius: number };
