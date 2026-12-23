import { parseTriggerDelivery } from "@neon/functions/triggers";
import { dueNudges } from "../src/server/league/service.ts";
import { sendAlerts } from "../src/server/push.ts";

/** Hourly: "week closes in under 24 h" alerts. Each league week is claimed once, so a repeat run sends nothing new. */
export default async function hourly(request: Request) {
  if (!(await parseTriggerDelivery(request)).ok) return new Response("Not found", { status: 404 });
  const alerts = await dueNudges(new Date());
  await sendAlerts(alerts);
  return Response.json({ ok: true, alerts: alerts.length });
}
