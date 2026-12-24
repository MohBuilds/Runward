import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  preview: {
    // Browser origins allowed to subscribe. Add your site's address before deploying it.
    realtime: { allowedOrigins: ["http://localhost:5055", "https://who-runs-here.vercel.app"] },
  },
  auth: true,
  aiGateway: true,
  functions: {
    daily: {
      name: "Daily cleanup and report",
      source: "./functions/daily.ts",
    },
    hourly: {
      name: "Week closing alerts",
      source: "./functions/hourly.ts",
    },
  },
  triggers: {
    nightly: { type: "schedule", function: "daily", cron: "0 2 * * *" },
    hourly: { type: "schedule", function: "hourly", cron: "5 * * * *" },
  },
  buckets: {
    // "private" is the default; use "public_read" for anonymous reads
    uploads: { access: "private" },
    // Player photos.
    whorunhere: { access: "private" },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
