"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
export function TabBar() {
  const path = usePathname();
  if (path !== "/" && !/^\/(leagues|play|settings|account)/.test(path)) return null;
  const tabs = [
    { label: "Home", href: "/", on: path === "/", icon: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z" },
    { label: "Leagues", href: "/leagues", on: path === "/leagues" || path.startsWith("/play/"), icon: "M4 6h16M4 12h16M4 18h16" },
    { label: "Me", href: "/account", on: path === "/account" || path === "/settings", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4 4-6 8-6s8 2 8 6" },
  ];
  return <nav className="rw-tabs" aria-label="App">{tabs.map(t => <Link key={t.label} href={t.href} aria-current={t.on ? "page" : undefined}>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon}/></svg>
    {t.label}
  </Link>)}</nav>;
}
