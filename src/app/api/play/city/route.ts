import { type NextRequest } from "next/server";
import { AppError, rateLimit } from "@/server/league/service";
import { clientKey, handle, reply } from "@/server/league/http";

type Result = { name: string; lat: string; lon: string; type: string; boundingbox: string[] };

// Nominatim allows one request a second for the whole app and asks apps to identify themselves.
// Answers are cached for a day, and each visitor gets a few lookups an hour.
async function search(params: Record<string, string>): Promise<Result[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ format: "jsonv2", "accept-language": "en", ...params }).toString();
  const response = await fetch(url, {
    headers: { "User-Agent": "WhoRunsHere/1.0 (walking league city setup)" },
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("lookup unavailable");
  return response.json();
}

/** Suggested parks for a city: the city's bounding box, then named parks inside it. */
export function GET(request: NextRequest) {
  return handle(async () => {
    const city = request.nextUrl.searchParams.get("city")?.trim();
    if (!city || city.length > 100) throw new AppError(400, "invalid", "Enter a city name, optionally followed by its country.");
    await rateLimit(`city:${clientKey(request)}`, 20, new Date());
    let parks: Result[];
    try {
      const [centre] = await search({ q: city, featureType: "city", limit: "1" });
      if (!centre) throw new AppError(404, "not_found", "City not found. Add the country and try again.");
      const [south, north, west, east] = centre.boundingbox;
      await new Promise(resolve => setTimeout(resolve, 1100));
      parks = await search({ q: "[park]", viewbox: [west, north, east, south].join(","), bounded: "1", limit: "30" });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(503, "lookup", "City search is unavailable. Retry or pin your own places.");
    }
    const seen = new Set<string>();
    const places = parks.filter(p => p.type === "park" && p.name?.trim())
      .map(p => ({ label: p.name.trim().slice(0, 40), lat: Number(p.lat), lon: Number(p.lon), radius: 250 }))
      .filter(p => !seen.has(p.label.toLowerCase()) && !!seen.add(p.label.toLowerCase()))
      .slice(0, 8);
    if (places.length < 3) throw new AppError(404, "not_found", "Fewer than three parks found. Try a nearby city or pin your own places.");
    return reply({ places });
  });
}
