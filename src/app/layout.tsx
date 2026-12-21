import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

// Bundled at build time, so the wordmark looks the same on every phone.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || "http://localhost:5055"),
  title: "Who Runs Here",
  description: "Walk or run with friends and take over places. Every kilometre counts equally.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Runs before paint so a player who chose dark never sees a white flash.
  const theme = `try{document.documentElement.dataset.theme=localStorage.getItem("whorunshere.theme")==="dark"?"dark":"light"}catch{}`;
  return <html lang="en" data-theme="light" className={geist.variable} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: theme }}/></head>
    <body>{children}</body>
  </html>;
}
