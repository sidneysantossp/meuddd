import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const sourceDir = path.join(root, "shared", "localityTabs");
const publicDir = path.join(root, "client", "public");
const outputDir = path.join(publicDir, "__locality-tabs");
const maxAssetBytes = 24 * 1024 * 1024;
const maxStaticAssetsOnFree = 20_000;
const modules = readdirSync(sourceDir).filter(file => file.length === 5 && file.endsWith(".ts") && /^[a-z]{2}/.test(file));
if (modules.length !== 27) {
  throw new Error("Expected 27 UF source modules, found " + modules.length);
}

function countPublicFiles(directory) {
  let count = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (fullPath === outputDir) continue;
    count += entry.isDirectory() ? countPublicFiles(fullPath) : 1;
  }
  return count;
}

// Replace only the generated asset folder. No source or user content lives here.
rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

let totalAssets = 0;
let totalBytes = 0;
let largestAssetBytes = 0;
for (const file of modules) {
  const uf = file.slice(0, 2);
  const loaded = await import(pathToFileURL(path.join(sourceDir, file)).href);
  const catalog = loaded.catalog ?? loaded.default?.catalog ?? loaded.default;
  if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
    throw new Error("Invalid catalog export in " + file);
  }
  const ufOutputDir = path.join(outputDir, uf);
  mkdirSync(ufOutputDir, { recursive: true });
  let ufCount = 0;
  for (const [slug, tabs] of Object.entries(catalog)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error("Unsafe municipality slug in " + file + ": " + slug);
    }
    const json = JSON.stringify(tabs);
    const bytes = Buffer.byteLength(json, "utf8");
    if (bytes > maxAssetBytes) {
      throw new Error("Municipality asset exceeds 24 MiB: " + uf + "/" + slug);
    }
    writeFileSync(path.join(ufOutputDir, slug + ".json"), json);
    totalAssets += 1;
    ufCount += 1;
    totalBytes += bytes;
    largestAssetBytes = Math.max(largestAssetBytes, bytes);
  }
  console.log("UF " + uf.toUpperCase() + ": " + ufCount + " municipalities");
}

const existingPublicAssets = countPublicFiles(publicDir);
const plannedAssetCount = existingPublicAssets + totalAssets;
if (plannedAssetCount > maxStaticAssetsOnFree) {
  throw new Error("Static Asset count would exceed the 20,000-file Free plan limit: " + plannedAssetCount);
}
console.log(
  JSON.stringify(
    {
      generatedMunicipalityAssets: totalAssets,
      generatedDataMiB: Number((totalBytes / 1024 / 1024).toFixed(2)),
      largestMunicipalityAssetKiB: Number((largestAssetBytes / 1024).toFixed(1)),
      existingPublicAssets,
      plannedStaticAssetCount: plannedAssetCount,
      freePlanStaticAssetLimit: maxStaticAssetsOnFree,
    },
    null,
    2
  )
);
