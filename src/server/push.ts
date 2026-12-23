import { sendNotification, setVapidDetails } from "web-push";
import { forgetPushEndpoint, pushTargets, type Alert } from "./league/service.ts";

/** The public half of the VAPID key pair, for the browser. Null when alerts are not set up. */
export const pushPublicKey = () => process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PUBLIC_KEY : null;

let configured = false;
function configure() {
  const key = pushPublicKey();
  if (!key) return false;
  if (!configured) {
    // The contact is the site itself, so no personal address is ever sent to a push service.
    setVapidDetails(process.env.APP_ORIGIN || "https://who-runs-here.vercel.app", key, process.env.VAPID_PRIVATE_KEY!);
    configured = true;
  }
  return true;
}

/** Sends each alert to every browser its players turned alerts on in. Never throws. Gone subscriptions are removed. */
export async function sendAlerts(alerts: Alert[]) {
  if (!alerts.length || !configure()) return;
  for (const alert of alerts) {
    try {
      const payload = JSON.stringify({ title: alert.title, body: alert.body, url: alert.url });
      await Promise.all((await pushTargets(alert.sessions)).map(async t => {
        try { await sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, { TTL: 6 * 3600 }); }
        catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await forgetPushEndpoint(t.endpoint);
          else console.warn("push failed", status ?? "");
        }
      }));
    } catch (error) { console.warn("push alerts unavailable", (error as Error).message?.slice(0, 120)); }
  }
}
