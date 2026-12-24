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
export type PlaceInput = { label: string; lat: number | null; lon: number | null; radius: number; area?: string };

export const cityPlaces: Record<string, typeof landmarks> = {
  Lagos: landmarks,
  London: [
    { label: "Regent’s Park", lat: 51.5313, lon: -0.1569, radius: 500 },
    { label: "Hyde Park", lat: 51.5073, lon: -0.1657, radius: 500 },
    { label: "St James’s Park", lat: 51.5025, lon: -0.1322, radius: 250 },
    { label: "Green Park", lat: 51.5044, lon: -0.1435, radius: 250 },
  ],
};

export async function suggestPlaces(city: string): Promise<typeof landmarks> {
  const preset = Object.keys(cityPlaces).find(name => name.toLowerCase() === city.toLowerCase());
  if (preset) return cityPlaces[preset];

  const response = await fetch("/api/play/city?" + new URLSearchParams({ city }));
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "City search is unavailable. Try again.");
  return result.places;
}