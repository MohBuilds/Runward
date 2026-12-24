/** The three Lagos areas every Lagos league plays for. Distance anywhere inside a shape counts. */
export type Area = { key: string; label: string; covers: string; lat: number; lon: number; polygon: [lat: number, lon: number][] };

export const lagosAreas: Area[] = [
  {
    key: "west", label: "West", covers: "Ikotun, Ojo and the LASU area", lat: 6.505, lon: 3.232,
    polygon: [[6.575, 3.285], [6.545, 3.3], [6.5, 3.285], [6.45, 3.26], [6.437, 3.18], [6.465, 3.155], [6.51, 3.175], [6.57, 3.235]],
  },
  {
    key: "mainland", label: "Mainland", covers: "Ketu, Yaba, Akoka, UNILAG, National Stadium", lat: 6.545, lon: 3.378,
    polygon: [[6.612, 3.372], [6.612, 3.408], [6.575, 3.402], [6.53, 3.408], [6.508, 3.402], [6.483, 3.385], [6.483, 3.35], [6.512, 3.345], [6.565, 3.362]],
  },
  {
    key: "island", label: "Island", covers: "Lekki Phase 1 to Chevron", lat: 6.444, lon: 3.503,
    polygon: [[6.465, 3.455], [6.468, 3.552], [6.42, 3.552], [6.418, 3.455]],
  },
];

export const areaByKey = (key: string | null | undefined) => lagosAreas.find(a => a.key === key);
