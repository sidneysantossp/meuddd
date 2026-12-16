# Meu DDD — Cloudflare homologation

## Scope and safety

This work is isolated to the `migration/cloudflare-workers` branch.

- Production remains on Vercel.
- No production DNS record or custom domain is configured.
- No Worker has been deployed by this change.
- No production database credentials or Forge secrets are stored in Git.
- The existing MySQL database is not migrated or modified.
- Forge remains the storage provider for the first migration phase.

## Current bootstrap

- Worker name: `meuddd-homolog`
- Entry point: `cloudflare/worker.ts`
- Configuration: `cloudflare.config.ts`
- Compatibility: `nodejs_compat`
- Health endpoint: `GET /__migration/health`
- Health response explicitly reports that MySQL and Forge are not connected.
- Unimplemented application routes return HTTP 503 with
  `HOMOLOGATION_ADAPTER_PENDING`; the bootstrap must not be mistaken for
  the real application.

## Why the application is not wired in yet

The current application entry point in `server/_core/app.ts` imports the
existing tRPC, OAuth, SEO redirect, storage proxy and database modules.
Its static/SSR layer in `server/_core/ssrStatic.ts` reads files from disk
with Node's `fs` API and dynamically imports the generated SSR bundle using
a filesystem path. That implementation cannot simply be reused unchanged
inside the Workers request lifecycle.

The next implementation step is to adapt SSR and static asset delivery to
Workers Static Assets, then adapt the database layer to receive a Hyperdrive
binding rather than reading `process.env.DATABASE_URL` and maintaining a
module-global MySQL client.

## Hyperdrive prerequisites

Before creating the Hyperdrive resource, confirm these non-secret details
with the database provider:

1. Database provider/service name.
2. MySQL hostname and port.
3. Database region/location.
4. MySQL major/minor version.
5. Whether the database accepts connections from Cloudflare Hyperdrive
   egress, or requires a private-network/VPC connection.
6. A dedicated least-privilege database user for homologation, if available.
7. Confirmation that a recent backup exists.

Do not send passwords or full connection strings in chat. Credentials must
be entered directly into the Cloudflare dashboard/CLI secret flow.

## Local validation

Once the Cloudflare CLI and project dependencies are available:

- Run `cf dev` and request `/__migration/health`.
- Verify the response contains `ok: true`, `database: not-connected` and
  `storage: forge-not-connected`.
- Verify an unimplemented application route returns HTTP 503 rather than a
  false success response.
- Do not run `cf deploy` until the application adapter and isolated
  resources have been reviewed.

## Remaining work

1. Add the Cloudflare Vite/Static Assets build integration without changing
   the existing Vercel build path.
2. Adapt Express routing and SSR so HTML routes render with the existing
   canonical, metadata, JSON-LD, status codes and redirects.
3. Adapt MySQL access to the Hyperdrive binding and request-scoped connection
   lifecycle.
4. Preserve the Forge presigned-URL proxy with secrets stored outside Git.
5. Add automated smoke tests for SSR, robots.txt, sitemap index/children,
   canonical URLs, redirects, tRPC and representative municipality/DDD pages.
6. Deploy only to an isolated `workers.dev` homologation endpoint after
   those checks pass. Production domains and DNS remain out of scope.
