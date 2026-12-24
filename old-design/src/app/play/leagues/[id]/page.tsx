import type { Metadata } from "next";
import LeagueBoard from "../../board";
import { appName, markPath } from "../../identity";
import "../../league.css";

export const metadata: Metadata = { title: appName, icons: { icon: markPath }, robots: { index: false } };

export default async function LeaguePage({ params }: { params: Promise<{ id: string }> }) {
  return <LeagueBoard id={(await params).id} />;
}
