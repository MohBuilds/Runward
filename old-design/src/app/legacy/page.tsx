import type { Metadata, Viewport } from "next";
import { PrototypeApp } from "@/components/prototype-app";

export const metadata: Metadata = {
  title: "Runward — legacy demo",
  description: "The earlier Runward concept: simulated GPS and sample clubs.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#FF6B1A" };

export default function LegacyPage() {
  return <PrototypeApp />;
}
