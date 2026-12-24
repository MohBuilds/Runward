import { api } from "./client";

/** The full invite address for a token, on the app's public origin. */
export async function inviteLink(token: string) {
  const cached = sessionStorage.getItem("whorunshere.origin");
  if (cached) return new URL("/#join=" + token, cached).href;
  const session = await api<{ origin: string | null }>("/session", "POST", {});
  return `${session.origin || location.origin}/#join=${token}`;
}
