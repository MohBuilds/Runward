import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: process.env.DEV_LAN_HOST ? [process.env.DEV_LAN_HOST] : [],
  turbopack: { root: import.meta.dirname },
  // Invite links used to open /play#join=...; browsers keep the #join part through the redirect.
  redirects: async () => [{ source: "/play", destination: "/", permanent: false }],
  // The service worker only shows push alerts; never cache it, so a fix reaches every phone at once.
  headers: async () => [{
    source: "/sw.js",
    headers: [
      { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
    ],
  }],
};

export default config;
