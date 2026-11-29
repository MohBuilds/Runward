// Proposed pilot rules. No GPS or map claims are computed by the UI yet.
export function scoreZone(contributions) {
  const totals = new Map();
  for (const { clubId, distanceMeters, verified } of contributions) {
    if (!verified || !clubId || !Number.isFinite(distanceMeters) || distanceMeters <= 0) continue;
    totals.set(clubId, (totals.get(clubId) || 0) + distanceMeters);
  }
  const ranking = [...totals].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]));
  return { owner: ranking.length && (ranking.length === 1 || ranking[0][1] > ranking[1][1]) ? ranking[0][0] : null, ranking };
}
