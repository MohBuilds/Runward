import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { api } from "./client";

type Live = { url: string | null; sealed: SealedLiveQuery<{ id: string }> };

/** Calls onChange when anything in the league changes. Returns a function that stops watching. */
export function watchLeague(id: string, onChange: () => void) {
  let stopped = false, stop = () => {};
  const load = () => api<Live>(`/leagues/${id}/live`);
  load().then(({ url, sealed }) => {
    if (stopped || !url) return;
    const client = createRealtimeClient({ url });
    // Sealed queries expire, so fetch a fresh one shortly before they do.
    const subscription = client.subscribe(sealed, { sealer: { seal: async () => (await load()).sealed } });
    subscription.autoRenew();
    subscription.onChange(onChange);
    stop = () => { subscription.unsubscribe(); client.close(); };
  }).catch(() => {}); // Live updates are a bonus; the Refresh button and tab focus still work.
  return () => { stopped = true; stop(); };
}
