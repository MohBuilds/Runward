import type { Metadata } from "next";
import Home from "./home";
import { appName, markPath } from "./identity";
import "./league.css";

export const metadata: Metadata = {
  title: appName,
  description: "Walk or run with friends and take over places. Every kilometre counts equally.",
  icons: { icon: markPath },
  openGraph: { title: appName, description: "Three places. Four weeks. Walk or run to hold them." },
};

export default function PlayPage() {
  return <Home />;
}
