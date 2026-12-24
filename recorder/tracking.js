import * as Location from "expo-location";
import * as SQLite from "expo-sqlite";
import * as TaskManager from "expo-task-manager";
import StepCounter from "./modules/step-counter";

export const task = "league-walk";
let connection;
export function database() {
  return connection ??= (async () => {
    const db = await SQLite.openDatabaseAsync("outing.db");
    await db.execAsync("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS outing (id INTEGER PRIMARY KEY CHECK(id=1), state TEXT, started INTEGER, submission TEXT, season INTEGER, week INTEGER, name TEXT); CREATE TABLE IF NOT EXISTS fixes (stamp INTEGER PRIMARY KEY, lat INTEGER, lon INTEGER, accuracy INTEGER)");
    // Added with the step check: phones upgrading from the first recorder get the columns here.
    for (const column of ["fixes ADD COLUMN steps INTEGER", "outing ADD COLUMN stepcheck INTEGER"])
      await db.execAsync("ALTER TABLE " + column).catch(() => {});
    return db;
  })();
}

TaskManager.defineTask(task, async ({ data, error }) => {
  if (error || !data?.locations) return;
  const db = await database();
  // Listening again matters if Android restarted the app mid-walk.
  const steps = StepCounter?.start() ? StepCounter.read() : null;
  await db.withExclusiveTransactionAsync(async tx => {
    const outing = await tx.getFirstAsync("SELECT started FROM outing WHERE state='recording'");
    if (!outing) return;
    let { n } = await tx.getFirstAsync("SELECT count(*) AS n FROM fixes");
    for (const { coords, timestamp } of data.locations) {
      if (timestamp < outing.started || timestamp - outing.started > 21600000 || n >= 8000) continue;
      if (coords.accuracy == null || coords.accuracy < 0) continue;
      const result = await tx.runAsync("INSERT OR IGNORE INTO fixes (stamp, lat, lon, accuracy, steps) VALUES(?,?,?,?,?)",
        Math.round(timestamp), Math.round(coords.latitude * 100000), Math.round(coords.longitude * 100000), Math.round(coords.accuracy), steps);
      n += result.changes;
    }
  });
});

export async function startTracking() {
  await Location.startLocationUpdatesAsync(task, {
    accuracy: Location.Accuracy.High,
    activityType: Location.ActivityType.Fitness,
    distanceInterval: 5,
    timeInterval: 3000,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: "Who Runs Here · Recording",
      notificationBody: "Your walk is being recorded. Open the recorder to finish.",
      notificationColor: "#FF7137",
      killServiceOnDestroy: true
    }
  });
}

/** The counter is a total since the phone restarted; send steps since the outing began. */
export function sinceStart(rows) {
  let base = rows.find(r => r.steps != null)?.steps ?? 0, steps = 0;
  return rows.map(r => (steps = Math.max(steps, Math.round((r.steps ?? base) - base))));
}

export async function clearOuting(db) {
  StepCounter?.stop();
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.runAsync("DELETE FROM fixes");
    await tx.runAsync("DELETE FROM outing");
  });
}
