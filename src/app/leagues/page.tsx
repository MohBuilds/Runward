import type { Metadata } from "next";
import { appName } from "../play/identity";
import MyLeagues from "../play/my-leagues";

export const metadata: Metadata = { title: `My leagues · ${appName}`, robots: { index: false } };

export default function LeaguesPage() {
  return <MyLeagues />;
}
