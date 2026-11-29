const KEY = 'runward.demo-runs.v1';
export function readRuns(storage) {
  try {
    storage ??= globalThis.localStorage;
    const data = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(data) ? data.filter(r => r && typeof r.id === 'string' && Number.isFinite(r.distanceKm) && r.distanceKm >= 0 && Number.isFinite(r.durationSeconds) && r.durationSeconds >= 0).slice(0,100) : [];
  } catch { return []; }
}
export function saveRun(run, storage) {
  try { storage ??= globalThis.localStorage; storage.setItem(KEY, JSON.stringify([run, ...readRuns(storage)].slice(0,100))); return true; }
  catch { return false; }
}
