"use client";

/** Light unless the player chooses dark. The choice is applied before paint by the script in the layout. */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement, dark = root.dataset.theme !== "dark";
    root.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("whorunshere.theme", root.dataset.theme); } catch {}
  }
  return <button type="button" className="rw-theme" onClick={toggle} aria-label="Switch between light and dark">
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>
  </button>;
}
