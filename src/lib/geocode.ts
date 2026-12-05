import type { Locale, Place } from "./types";

/**
 * City search by the Open-Meteo geocoding service, which draws on GeoNames.
 * It is free, needs no key, and answers in the language asked for.
 */
const ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";

type Result = {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
};

export async function searchCities(
  query: string,
  locale: Locale,
  signal?: AbortSignal,
): Promise<Place[]> {
  const url = `${ENDPOINT}?name=${encodeURIComponent(query)}&count=8&language=${locale}&format=json`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`City search failed: ${response.status}`);
  const body = (await response.json()) as { results?: Result[] };
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const r of body.results ?? []) {
    // The region tells apart towns that share a name within one country.
    const parts = [
      r.name,
      r.admin1 !== r.name ? r.admin1 : undefined,
      r.country,
    ];
    const name = parts.filter(Boolean).join(", ");
    if (seen.has(name)) continue;
    seen.add(name);
    places.push({ name, lat: r.latitude, lng: r.longitude });
  }
  return places;
}
