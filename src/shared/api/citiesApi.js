const GEOCODING_API_URL = "https://geocoding-api.open-meteo.com/v1/search";
const citySearchCache = new Map();

export async function searchIndianCities(query, { signal } = {}) {
  const searchTerm = String(query || "").trim();
  if (searchTerm.length < 2) return [];

  const cacheKey = searchTerm.toLowerCase();
  if (citySearchCache.has(cacheKey)) return citySearchCache.get(cacheKey);

  const params = new URLSearchParams({
    name: searchTerm,
    count: "20",
    language: "en",
    format: "json",
    countryCode: "IN",
  });
  const response = await fetch(`${GEOCODING_API_URL}?${params}`, { signal });
  if (!response.ok) {
    throw new Error(`City search failed (${response.status}).`);
  }

  const payload = await response.json();
  const seen = new Set();
  const cities = (Array.isArray(payload.results) ? payload.results : [])
    .filter((result) => result.country_code === "IN" && result.name)
    .map((result) => ({
      id: result.id,
      name: result.name,
      region: result.admin1 || "",
    }))
    .filter((city) => {
      const key = `${city.name.toLowerCase()}|${city.region.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  citySearchCache.set(cacheKey, cities);
  return cities;
}
