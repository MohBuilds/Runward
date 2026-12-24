import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Splash } from "./play/splash";

// Bundled at build time, so the wordmark looks the same on every phone.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || "http://localhost:5055"),
  title: "Who Runs Here",
  description: "Walk or run with friends and take over places. Every kilometre counts equally.",
  // Proves to Google Search Console that the site is ours, when set.
  // iPhone: open from the Home Screen full screen, under its own name.
  appleWebApp: { capable: true, title: "Who Runs Here", statusBarStyle: "default" },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Runs before paint: the chosen theme with no white flash, and the app opening only once per launch.
  const theme = `try{var d=document.documentElement.dataset;d.theme=localStorage.getItem("whorunshere.theme")==="dark"?"dark":"light";if(sessionStorage.getItem("whorunshere.opened"))d.splash="seen";else sessionStorage.setItem("whorunshere.opened","1")}catch{}`;
  return <html lang="en" data-theme="light" className={geist.variable} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: theme }}/></head>
    <body><Splash/>{children}</body>
  </html>;
}
