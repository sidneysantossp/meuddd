import { httpServerHandler } from "cloudflare:node";
import express from "express";

/**
 * Meu DDD — Cloudflare migration bootstrap.
 *
 * This is intentionally an isolated scaffold. The current production app is
 * still served by Vercel. Do not point custom domains or production traffic
 * at this Worker until the SSR, database and storage adapters are complete.
 */
const app = express();

app.disable("x-powered-by");

app.get("/__migration/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "meuddd",
    runtime: "cloudflare-workers",
    stage: "homologation-bootstrap",
    database: "not-connected",
    storage: "forge-not-connected",
  });
});

/**
 * Fail closed while the existing Express routes, SSR renderer and static
 * assets are being adapted. This prevents the scaffold from pretending to
 * serve the real Meu DDD application before those pieces are wired in.
 */
app.use((_req, res) => {
  res.status(503).json({
    error: "HOMOLOGATION_ADAPTER_PENDING",
    message:
      "The Cloudflare Worker bootstrap is active, but application routes and SSR are not connected yet.",
  });
});

app.listen(8787);

export default httpServerHandler({ port: 8787 });
