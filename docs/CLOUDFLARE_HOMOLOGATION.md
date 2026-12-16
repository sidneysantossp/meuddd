# Meu DDD — Cloudflare homologation

## Scope and safety

This work is isolated to the `migration/cloudflare-workers` branch and the local clone at `D:\AI-Work\meuddd-cloudflare`.

- Production remains on Vercel.
- The only remote Worker published is `meuddd-homolog` at `https://meuddd-homolog.sid-websp.workers.dev`.
- No production DNS record, custom domain, route, Vercel project or `main` branch has been changed.
- No Hyperdrive resource, database secret or Forge secret has been created.
- The existing MySQL database has not been migrated or modified.
- The preview has no database binding and uses the existing static territorial fallback.
- Forge remains the intended storage provider for the first migration phase, but is not connected in this preview.

## Implemented SSR and Static Assets adapter

- Cloudflare build is opt-in through `cloudflare.config.ts` and the Cloudflare Vite plugin/CLI.
- The existing Vercel build scripts and Vercel-specific Node SSR entry remain unchanged.
- `cloudflare/worker.ts` mounts the existing Express application, React SSR renderer and SEO HTML composer.
- The Worker reads the built `index.html` template through the Workers Static Assets binding.
- Built JavaScript, CSS, images and other public files remain Static Assets rather than being embedded in the Worker.
- The 5,571 municipality editorial records are generated as individual JSON assets under `__locality-tabs/{uf}/{slug}.json`.
- Each municipality asset is loaded lazily by SSR prefetch and the tRPC `localityTabs.byMunicipality` resolver; the Worker does not download/parse an entire state catalogue for one page.
- The largest municipality JSON asset generated locally is 13.1 KiB; total municipality JSON data is 44.53 MiB.
- The asset generator counts 38 existing public files plus 5,571 municipality JSON assets (5,609). The Cloudflare Build Output contained 5,669 files after adding generated frontend chunks and build assets; Cloudflare accepted the complete output.
- Browser-side catalogue loading remains in `shared/localityTabs/index.ts`; the server lookup module is isolated from browser dynamic imports.
- The Cloudflare preview calls `createApp({ readOnly: true })`: only GET, HEAD and OPTIONS are allowed; write methods return HTTP 405 before application routes.
- Requests on `*.workers.dev` receive `X-Robots-Tag: noindex, nofollow, noarchive`. The preview `robots.txt` allows crawling so bots can read that noindex header; production hosts retain the existing crawl policy.

## Build and runtime verification

Commands exercised:

```bash
pnpm run check
pnpm run build:cloudflare
pnpm exec cf deploy --prebuilt --dry-run
pnpm exec cf deploy --prebuilt
```

- TypeScript check → exit code 0.
- Cloudflare production build → exit code 0; 5,571 municipality assets generated with per-file and total-file-count guards.
- Cloudflare dry-run → exit code 0; 5,669 Build Output files read, `ASSETS` is the only binding, total Worker upload 6,790.94 KiB / 1,331.63 KiB gzip.
- Remote deploy → exit code 0; 5,639 files uploaded on first publish; subsequent code-only version reused existing assets.
- Latest remote Worker version: `cfe2690f-da96-4244-a60f-75699f68897e`.
- Worker Startup Time reported by Cloudflare: 156 ms on the latest deployment.

Remote HTTP checks against `https://meuddd-homolog.sid-websp.workers.dev`:

- `GET /__migration/health` → HTTP 200; reports MySQL static fallback and Forge disconnected.
- `GET /` → HTTP 200; server-rendered title, description, canonical URL and JSON-LD.
- `GET /ddd/11` → HTTP 200.
- `GET /cidade/sp/sao-paulo` → HTTP 200; canonical, FAQ and structured data.
- `GET /__locality-tabs/sp/sao-paulo.json` → HTTP 200; 9,448 bytes.
- `GET /api/trpc/localityTabs.byMunicipality?...` → HTTP 200 with the municipality editorial data.
- `GET /sitemap.xml` → HTTP 200.
- `GET /robots.txt` → HTTP 200 with `Allow: /` and `X-Robots-Tag: noindex, nofollow, noarchive`.
- `GET` page responses include `X-Robots-Tag: noindex, nofollow, noarchive`.
- `POST /api/trpc/...` → HTTP 405 with `{ error: "HOMOLOGATION_READ_ONLY" }`.
- Unknown page route → HTTP 404.

Local runtime checks were performed with a temporary Wrangler/workerd preview configuration that was removed after testing. The project's integrated `cf dev` currently fails on this Windows host inside `@cloudflare/vite-plugin` while resolving `node:process` (plugin fallback assertion); no broken dev script or Wrangler config is retained in the repository.

The existing Vercel/frontend build steps were also exercised locally: frontend build passed; SSR bundle, 27 compiled UF modules, 28 wrappers and server bundle completed successfully. The repository's original `build` script uses Unix shell syntax (`NODE_ENV=production`), so its Windows `cmd.exe` invocation requires a shell-compatible wrapper; the script itself was not changed.

OAuth startup logs that `OAUTH_SERVER_URL` is unset. OAuth flows were not tested. Health and public SSR use the application's existing static fallback data; DB-backed mutations are blocked by the read-only preview middleware.

## Remaining prerequisites before production parity

1. Identify the existing MySQL provider/host/region and confirm a recent backup. No `DATABASE_URL` or provider details were found in the clone, and no Hyperdrive exists in the Cloudflare account. Then adapt MySQL/Drizzle to Hyperdrive and verify without schema changes.
2. Configure `OAUTH_SERVER_URL` and the required OAuth variables as Worker secrets/vars, then test authentication routes.
3. Configure the Forge URL/key as secrets and verify the existing presigned-URL redirect flow.
4. Add automated smoke tests for representative state, municipality and DDD routes; redirects; canonical; sitemap index/children; robots; and JSON-LD.
5. Measure actual Worker CPU on Cloudflare. Local workerd tests do not enforce remote account CPU quotas.
6. Review content quality and complete the above dependencies before considering production cutover. Production domains, DNS and cutover remain out of scope.

Do not send passwords or full connection strings in chat. Database and Forge credentials must be entered directly through Cloudflare's secure secret flow after the corresponding origins are identified.

## Git and deployment boundary

All source changes are on `migration/cloudflare-workers` and are not merged into `main`. The public preview is deployed at `https://meuddd-homolog.sid-websp.workers.dev` (Worker version `cfe2690f-da96-4244-a60f-75699f68897e`). It uses only the `ASSETS` binding and static territorial fallback. No production, Vercel project, DNS, custom domain, database, Hyperdrive, OAuth secret or Forge secret has been changed.
