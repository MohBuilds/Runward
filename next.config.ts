import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: process.env.DEV_LAN_HOST ? [process.env.DEV_LAN_HOST] : [],
  turbopack: { root: import.meta.dirname },
  // Invite links used to open /play#join=...; browsers keep the #join part through the redirect.
  redirects: async () => [{ source: "/play", destination: "/", permanent: false }],
};

export default config;
