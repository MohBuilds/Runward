export const flashKey = "whorunshere.flash";

/** Call just before a full page load, so the next page can say what happened. */
export function flash(kind: "in" | "out" | "clear") {
  try {
    if (kind === "clear") sessionStorage.removeItem(flashKey);
    else sessionStorage.setItem(flashKey, kind);
  } catch {}
}
