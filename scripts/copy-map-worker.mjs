import { copyFile, readFile } from "node:fs/promises";

// MapLibre runs its tile work in a separate worker file, which the bundler does not emit.
// Copy it next to the site's other static files; real-map.tsx points MapLibre at it.
const from = new URL("../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url);
await copyFile(from, new URL("../public/maplibre-gl-worker.mjs", import.meta.url));
const { version } = JSON.parse(await readFile(new URL("../node_modules/maplibre-gl/package.json", import.meta.url), "utf8"));
console.log(`MapLibre ${version} worker copied to public/`);
