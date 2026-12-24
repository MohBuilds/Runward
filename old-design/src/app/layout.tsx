import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "@/styles/app.css";

// Bundled at build time, so the wordmark looks the same on every phone.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || "http://localhost:5055"),
  title: "Who Runs Here",
  description: "Walk or run with friends and take over places. Every kilometre counts equally.",
};
export const viewport: Viewport = { themeColor: "#07080a" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={geist.variable}><body>{children}</body></html>;
}
