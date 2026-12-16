/* Server-only lookup for municipality editorial tabs.
   Node/Vercel loads the compiled CommonJS catalogue for a UF on demand.
   Cloudflare Workers resolve one municipality at a time through a JSON
   Static Asset, avoiding a multi-megabyte state catalogue parse per page.
   Browser-side catalogue loading remains in shared/localityTabs/index.ts.
*/
import { createRequire } from "node:module";
import path from "node:path";
import type { LocalityTabsCatalog, MunicipalityTabs } from "./types";

const ufRequire = createRequire(import.meta.url);

const UF_LIST = [
  "ac",
  "al",
  "am",
  "ap",
  "ba",
  "ce",
  "df",
  "es",
  "go",
  "ma",
  "mg",
  "ms",
  "mt",
  "pa",
  "pb",
  "pe",
  "pi",
  "pr",
  "rj",
  "rn",
  "ro",
  "rr",
  "rs",
  "sc",
  "se",
  "sp",
  "to",
] as const;

type UfKey = (typeof UF_LIST)[number];

const ufs: Record<string, LocalityTabsCatalog | undefined> = {};
type ExternalMunicipalityLoader = (
  uf: string,
  slug: string
) => Promise<MunicipalityTabs | undefined>;
let externalMunicipalityLoader: ExternalMunicipalityLoader | null = null;
const pendingMunicipalities = new Map<
  string,
  Promise<MunicipalityTabs | undefined>
>();

/** Inject a per-municipality Static Asset loader in Cloudflare Workers. */
export function setMunicipalityTabsAssetLoader(
  loader: ExternalMunicipalityLoader | null
): void {
  externalMunicipalityLoader = loader;
  for (const uf of UF_LIST) delete ufs[uf];
  pendingMunicipalities.clear();
}

/** Carrega em node os módulos UF compilados (CommonJS) via createRequire. */
function loadNodeCatalog(uf: UfKey): LocalityTabsCatalog | undefined {
  const tabsDir = path.resolve(process.cwd(), "dist", "server", "tabs");
  const candidates = [
    path.join(tabsDir, `${uf}.cjs`),
    path.join(tabsDir, `${uf}.js`),
    path.resolve(import.meta.dirname, `${uf}.ts`),
  ];
  for (const candidate of candidates) {
    try {
      const maybe = ufRequire(candidate) as {
        catalog?: LocalityTabsCatalog;
        default?: { catalog?: LocalityTabsCatalog } | LocalityTabsCatalog;
      };
      const catalog = maybe?.catalog ?? maybe?.default;
      const resolved =
        catalog &&
        typeof catalog === "object" &&
        !(catalog as { catalog?: unknown }).catalog
          ? (catalog as LocalityTabsCatalog)
          : ((catalog as { catalog?: LocalityTabsCatalog })?.catalog ??
            undefined);
      if (resolved) return resolved;
    } catch {
      continue;
    }
  }
  throw new Error(`Catálogo editorial indisponível: ${uf}`);
}


/** Obter as tabs editoriais de um município (síncrono no servidor, undefined no browser sem load prévio). */
export function getMunicipalityTabsByUf(
  uf: string,
  slug: string
): MunicipalityTabs | undefined {
  const key = uf.toLowerCase();
  if (!(UF_LIST as readonly string[]).includes(key)) return undefined;
  if (!ufs[key] && typeof process !== "undefined" && process.versions?.node) {
    ufs[key] = loadNodeCatalog(key as UfKey);
  }
  return ufs[key]?.[slug.toLowerCase()];
}

/** Node/Vercel fallback: loads the full state catalogue; Workers use per-municipality assets. */
export async function loadMunicipalityTabsCatalog(
  uf: string
): Promise<LocalityTabsCatalog> {
  const key = uf.toLowerCase();
  if (!(UF_LIST as readonly string[]).includes(key)) return {};
  if (ufs[key]) return ufs[key]!;
  if (!(typeof process !== "undefined" && process.versions?.node)) {
    throw new Error(
      "Full locality catalogs are Node-only; use the per-municipality asset loader in Workers."
    );
  }
  ufs[key] = loadNodeCatalog(key as UfKey);
  return ufs[key] ?? {};
}

export async function getMunicipalityTabsByUfAsync(
  uf: string,
  slug: string
): Promise<MunicipalityTabs | undefined> {
  const key = uf.toLowerCase();
  const municipalitySlug = slug.toLowerCase();
  if (!(UF_LIST as readonly string[]).includes(key)) return undefined;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(municipalitySlug)) return undefined;

  if (!externalMunicipalityLoader) {
    const catalog = await loadMunicipalityTabsCatalog(key);
    return catalog[municipalitySlug];
  }

  const cacheKey = `${key}/${municipalitySlug}`;
  let pending = pendingMunicipalities.get(cacheKey);
  if (!pending) {
    pending = externalMunicipalityLoader(key, municipalitySlug).finally(() => {
      pendingMunicipalities.delete(cacheKey);
    });
    pendingMunicipalities.set(cacheKey, pending);
  }
  return pending;
}

export function getMunicipalityTabsUfCatalog(uf: string): LocalityTabsCatalog {
  const key = uf.toLowerCase();
  if (!ufs[key] && typeof process !== "undefined" && process.versions?.node) {
    ufs[key] = loadNodeCatalog(key as UfKey);
  }
  return ufs[key] ?? {};
}
