import type {
  SakenowaBrand,
  SakenowaBrewery,
  SakeSuggestion,
} from "@/lib/sakenowa/types";

const SAKENOWA_API_BASE = "https://muro.sakenowa.com/sakenowa-data/api";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5_000;

type SakenowaCache = {
  brands: SakenowaBrand[];
  breweryNameById: Map<number, string>;
  fetchedAt: number;
};

let cache: SakenowaCache | null = null;
let inFlightPromise: Promise<SakenowaCache> | null = null;

async function fetchSakenowaDataUncached(): Promise<SakenowaCache> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  const [brandsResponse, breweriesResponse] = await Promise.all([
    fetch(`${SAKENOWA_API_BASE}/brands`, {
      next: { revalidate: 86400 },
      signal,
    }),
    fetch(`${SAKENOWA_API_BASE}/breweries`, {
      next: { revalidate: 86400 },
      signal,
    }),
  ]);

  if (!brandsResponse.ok || !breweriesResponse.ok) {
    throw new Error("さけのわAPIからのデータ取得に失敗しました。");
  }

  const brandsPayload = (await brandsResponse.json()) as {
    brands: SakenowaBrand[];
  };
  const breweriesPayload = (await breweriesResponse.json()) as {
    breweries: SakenowaBrewery[];
  };

  const breweryNameById = new Map(
    breweriesPayload.breweries.map((brewery) => [brewery.id, brewery.name]),
  );

  const nextCache: SakenowaCache = {
    brands: brandsPayload.brands,
    breweryNameById,
    fetchedAt: Date.now(),
  };
  cache = nextCache;
  return nextCache;
}

async function fetchSakenowaData(): Promise<SakenowaCache> {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return cache;
  }

  if (!inFlightPromise) {
    inFlightPromise = fetchSakenowaDataUncached().finally(() => {
      inFlightPromise = null;
    });
  }

  return inFlightPromise;
}

export async function searchSakeBrands(
  query: string,
  limit = 10,
): Promise<SakeSuggestion[]> {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  const { brands, breweryNameById } = await fetchSakenowaData();

  const matches: SakeSuggestion[] = [];

  for (const brand of brands) {
    const breweryName = breweryNameById.get(brand.breweryId) ?? "";
    const matchesBrand = brand.name.toLowerCase().includes(normalizedQuery);
    const matchesBrewery = breweryName.toLowerCase().includes(normalizedQuery);

    if (!matchesBrand && !matchesBrewery) {
      continue;
    }

    matches.push({
      brandId: brand.id,
      brandName: brand.name,
      breweryName,
    });

    if (matches.length >= limit) {
      break;
    }
  }

  return matches;
}

export function resetSakenowaCacheForTest(): void {
  cache = null;
  inFlightPromise = null;
}
