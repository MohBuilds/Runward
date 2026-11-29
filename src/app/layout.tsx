import type { Metadata, Viewport } from "next";
import "@/styles/app.css";

export const metadata: Metadata = {
  title: "Runward — Run together. Move your club forward.",
  description: "A club-first running concept for Lagos. Simulated demo, not a GPS tracker.",
};
export const viewport: Viewport = { themeColor: "#FF6B1A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
