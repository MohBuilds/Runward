import type { MetadataRoute } from "next";

/** Lets players add the app to their home screen, which iPhones require for push alerts. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Who Runs Here",
    short_name: "Who Runs Here",
    description: "Walk or run with friends and take over places.",
    start_url: "/leagues",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
