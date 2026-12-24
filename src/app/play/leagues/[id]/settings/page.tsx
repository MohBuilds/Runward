import type { Metadata } from "next";
import { appName, markPath } from "../../../identity";
import LeagueSettings from "../../../league-settings";

export const metadata: Metadata = { title: `League settings · ${appName}`, icons: { icon: markPath }, robots: { index: false } };

export default async function LeagueSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  return <LeagueSettings id={(await params).id} />;
}
