# Meu DDD — Cloudflare homologation

## Scope and safety

This work is isolated to the `migration/cloudflare-workers` branch and the local clone at `D:\AI-Work\meuddd-cloudflare`.

- Production remains on Vercel.
- No production DNS record, custom domain, Worker or route has been configured.
- No Cloudflare remote deploy has been performed.
- No Hyperdrive resource, database secret or Forge secret has been created.
- The existing MySQL database has not been migrated or modified.
- Forge remains the intended storage provider for the first migration phase.

## Implemented SSR and Static Assets adapter

- Cloudflare build is opt-in through `cloudflare.config.ts` and the Cloudflare Vite plugin/CLI.
- The existing Vercel build scripts and Vercel-specific Node SSR entry remain unchanged.
- `cloudflare/worker.ts` mounts the existing Express application, React SSR renderer and SEO HTML composer.
- The Worker reads the built `index.html` template through the Workers Static Assets binding.
- Built JavaScript, CSS, images and other public files remain Static Assets rather than being embedded in the Worker.
- The 5,571 municipality editorial records are generated as individual JSON assets under `__locality-tabs/{uf}/{slug}.json`.
- Each municipality asset is loaded lazily by SSR prefetch and the tRPC `localityTabs.byMunicipality` resolver; the Worker does not download/parse an entire state catalogue for one page.
- The largest municipality JSON asset generated locally is 13.1 KiB; total municipality JSON data is 44.53 MiB.
- The asset generator counts 38 existing public files plus 5,571 municipality JSON assets (5,609). The Cloudflare Build Output contained 5,669 files after adding generated frontend chunks and build assets; the deploy dry-run accepted the full output.
- Browser-side catalogue loading remains in `shared/localityTabs/index.ts`; the server lookup module is isolated from browser dynamic imports.
- Requests served on `*.workers.dev` receive `X-Robots-Tag: noindex, nofollow, noarchive`, and that host's `robots.txt` returns `Disallow: /`; production hosts retain the existing crawl policy.

## Local build and runtime verification

Commands:

```bash
pnpm run check
pnpm run build:cloudflare
pnpm exec cf deploy --prebuilt --dry-run
```

The runtime checks below were performed with a temporary local Wrangler/workerd preview configuration that was removed after testing. The project's `cf dev` currently fails on this Windows host inside `@cloudflare/vite-plugin` while resolving `node:process` (plugin fallback assertion); no broken dev script or Wrangler config is retained in the repository.

Validated locally against the built Worker:

- `GET /__migration/health` → HTTP 200; explicitly reports MySQL and Forge as not connected.
- `GET /` → HTTP 200; server-rendered title, description, canonical URL and JSON-LD.
- `GET /ddd/11` → HTTP 200; DDD-specific title, canonical, 64-city copy and structured data.
- `GET /cidade/sp/sao-paulo` → HTTP 200; municipal title, canonical, FAQ and editorial metadata.
- `GET /robots.txt` and `GET /sitemap.xml` → HTTP 200.
- Unknown page route → HTTP 404.
- `GET /__locality-tabs/sp/sao-paulo.json` and the main CSS asset → HTTP 200.
- TypeScript check → exit code 0.
- Cloudflare production build → exit code 0; 5,571 municipality assets generated with per-file and total-file-count guards; `cf deploy --prebuilt --dry-run` → exit code 0, 5,669 Build Output files read, `ASSETS` is the only binding, total Worker upload 6,790.94 KiB / 1,331.63 KiB gzip.
- Existing Vercel/frontend build steps were also exercised locally: frontend build passed; SSR bundle, 27 compiled UF modules, 28 wrappers and server bundle completed successfully. The repository's original `build` script uses Unix shell syntax (`NODE_ENV=production`), so its Windows `cmd.exe` invocation requires a shell-compatible wrapper; the script itself was not changed.

Local OAuth startup logs that `OAUTH_SERVER_URL` is unset. OAuth flows were not tested. The health response correctly reports that MySQL and Forge are not connected; public SSR checks used the application's existing static fallback data.

## Hyperdrive prerequisites

Before creating Hyperdrive, confirm these non-secret details with the database provider:

1. Database provider/service name.
2. MySQL hostname and port.
3. Database region/location.
4. MySQL major/minor version.
5. Whether the database accepts Cloudflare Hyperdrive egress or requires a private-network/VPC connection.
6. A dedicated least-privilege homologation database user, if available.
7. Confirmation that a recent backup exists.

Do not send passwords or full connection strings in chat. Credentials must be entered directly through Cloudflare's dashboard/CLI secret flow.

## Remaining work before production cutover

1. Identify the existing MySQL provider/host/region and confirm a backup. Then adapt the MySQL/Drizzle connection lifecycle to a Hyperdrive binding and verify it against the existing database without schema changes. No `DATABASE_URL` or provider details were found in the clone, and no Hyperdrive exists in the Cloudflare account.
2. Configure `OAUTH_SERVER_URL` and the required OAuth variables as Worker secrets/vars, then test authentication routes.
3. Configure the Forge URL/key as secrets and verify the existing presigned-URL redirect flow.
4. Add automated smoke tests for representative state, municipality and DDD routes; tRPC; redirects; canonical; sitemap index/children; robots; and JSON-LD.
5. Measure actual Worker CPU on Cloudflare. The Free plan currently lists 100,000 requests/day and 10 ms CPU per request; local Wrangler tests do not enforce the account's remote CPU quota.
6. Review public-preview content quality and confirm the database, OAuth and Forge requirements before considering production parity. Production domains, DNS and cutover remain out of scope.

## Change boundary

The integration is isolated to `migration/cloudflare-workers` and is not merged into `main`. The public read-only preview is deployed at `https://meuddd-homolog.sid-websp.workers.dev` (Worker version `427b9e40-f847-441b-94e4-9a9165b1ca1b`). It uses only the `ASSETS` binding and static territorial fallback. No production, Vercel project, DNS, custom domain, database, Hyperdrive, OAuth secret or Forge secret has been changed.
