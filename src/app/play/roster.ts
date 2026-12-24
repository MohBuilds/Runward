import { km } from "./client";

/** What a player has been up to, in a few words. Active means distance logged this week. */
export function activity(m: { weekMetres: number; lastAt: string | null }) {
  if (m.weekMetres > 0) return `Active · ${km(m.weekMetres)} km this week`;
  return m.lastAt ? `Last out ${new Date(m.lastAt).toLocaleDateString([], { day: "numeric", month: "short" })}` : "Not active yet";
}
