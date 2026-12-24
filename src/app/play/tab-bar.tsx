"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

/** The league opened last, so "Map" takes you straight back to it. */
export const lastLeagueKey = "whorunshere.last";
const lastLeague = () => localStorage.getItem(lastLeagueKey);
const never = () => () => {};

/** Phone navigation inside the app, within thumb reach. The introduction and legal pages have none. */
export function TabBar() {
  const path = usePathname();
  const last = useSyncExternalStore(never, lastLeague, () => null);
  if (!/^\/(leagues|play|settings|account)/.test(path)) return null;
  const tabs = [
    { label: "Leagues", href: "/leagues", on: path === "/leagues", icon: "M4 6h16M4 12h16M4 18h16" },
    { label: "Map", href: last ? `/play/leagues/${last}` : "/leagues", on: path.startsWith("/play/"), icon: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14" },
    { label: "Me", href: "/account", on: path === "/account" || path === "/settings", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4 4-6 8-6s8 2 8 6" },
  ];
  return <nav className="rw-tabs" aria-label="App">{tabs.map(t => <Link key={t.label} href={t.href} aria-current={t.on ? "page" : undefined}>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon}/></svg>
    {t.label}
  </Link>)}</nav>;
}
