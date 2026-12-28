export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/play${path}`, { method, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("offline", "You seem to be offline. Your draft is kept; try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.code ?? "service", data?.message ?? "The league service is unavailable. Try again.");
  return data as T;
}

/** randomUUID needs HTTPS, so build request IDs in a way that also works on a same-Wi-Fi test. */
export const requestId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");

export const isLocalOnly = (url: string) => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);

/** Native share sheet where allowed, otherwise WhatsApp. */
export async function share(message: string) {
  if (navigator.share) {
    try { await navigator.share({ text: message }); return; }
    catch (error) { if ((error as Error).name === "AbortError") return; }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
}

export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Count a product moment, such as a tap on Share. Fire and forget: it never blocks or fails the tap. */
export function track(name: "start_clicked" | "gps_started" | "home_walk_started" | "invite_shared" | "invite_copied" | "picture_shared" | "recap_shared" | "nudge_shared", league?: string) {
  api("/events", "POST", { name, league }).catch(() => {});
}

export const km =(metres: number) => (metres / 1000).toLocaleString("en", { maximumFractionDigits: 3 });
