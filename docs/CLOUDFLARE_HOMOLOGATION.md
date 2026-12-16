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
- The 38 existing public files plus 5,571 generated municipality assets result in 5,609 planned Static Assets, below the 20,000-file Free plan cap.
- Browser-side catalogue loading remains in `shared/localityTabs/index.ts`; the server lookup module is isolated from browser dynamic imports.

## Local build and runtime verification

Commands:

```bash
pnpm run check
pnpm run build:cloudflare
pnpm run dev:cloudflare
```

`dev:cloudflare` builds the Worker and starts a local Wrangler/workerd preview on `127.0.0.1:8787` using `wrangler.local.jsonc`. That config sets `workers_dev: false` and contains no account ID, custom domain, production route or remote resource.

Validated locally against the built Worker:

- `GET /__migration/health` → HTTP 200; explicitly reports MySQL and Forge as not connected.
- `GET /` → HTTP 200; server-rendered title, description, canonical URL and JSON-LD.
- `GET /ddd/11` → HTTP 200; DDD-specific title, canonical, 64-city copy and structured data.
- `GET /cidade/sp/sao-paulo` → HTTP 200; municipal title, canonical, FAQ and editorial metadata.
- `GET /robots.txt` and `GET /sitemap.xml` → HTTP 200.
- Unknown page route → HTTP 404.
- `GET /__locality-tabs/sp/sao-paulo.json` and the main CSS asset → HTTP 200.
- TypeScript check → exit code 0.
- Cloudflare production build → exit code 0; 5,571 municipality assets generated with per-file and total-file-count guards.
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

## Remaining work before remote homologation

1. Adapt the MySQL/Drizzle connection lifecycle to a Hyperdrive binding and verify it against the existing database without schema changes.
2. Configure `OAUTH_SERVER_URL` and the required OAuth variables as Worker secrets/vars, then test authentication routes.
3. Configure the Forge URL/key as secrets and verify the existing presigned-URL redirect flow.
4. Add automated smoke tests for representative state, municipality and DDD routes; tRPC; redirects; canonical; sitemap index/children; robots; and JSON-LD.
5. Measure actual Worker CPU on Cloudflare. The Free plan currently lists 100,000 requests/day and 10 ms CPU per request; local Wrangler tests do not enforce the account's remote CPU quota.
6. Only after review and these checks, deploy to an isolated `workers.dev` homologation endpoint. Production domains, DNS and cutover remain out of scope.

## Change boundary

The integration is isolated to `migration/cloudflare-workers`. It is not merged into `main` and has not been deployed to Cloudflare. No production, Vercel project, DNS or Cloudflare remote resource has been changed.
