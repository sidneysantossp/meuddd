import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import express from "express";
import { render } from "../client/src/entry-server";
import { createSsrPrefetch } from "../server/ssrPrefetch";
import { createApp } from "../server/_core/app";
import { composeSsrHtml } from "../server/_core/ssrHtml";
import { setMunicipalityTabsAssetLoader } from "../shared/localityTabs/lookup";
import type { MunicipalityTabs } from "../shared/localityTabs/types";

type StaticAssets = { fetch(input: Request | URL | string): Promise<Response> };
const assets = (env as unknown as { ASSETS: StaticAssets }).ASSETS;

setMunicipalityTabsAssetLoader(async (uf: string, slug: string) => {
  const key = "/__locality-tabs/" + uf + "/" + slug + ".json";
  const response = await assets.fetch(new URL(key, "https://assets.local"));
  if (response.status === 404) return undefined;
  if (!response.ok) {
    throw new Error("Municipality asset unavailable for " + uf + "/" + slug + ": " + response.status);
  }
  return (await response.json()) as MunicipalityTabs;
});

const app = createApp({ readOnly: true });
app.disable("x-powered-by");

app.get("/__migration/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "meuddd",
    runtime: "cloudflare-workers",
    stage: "ssr-assets-adapter",
    database: "not-connected-static-fallback",
    storage: "forge-not-connected",
  });
});

app.use(async (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  try {
    const templateResponse = await assets.fetch(new URL("/index.html", "https://assets.local"));
    if (!templateResponse.ok) {
      throw new Error("SSR HTML template unavailable: " + templateResponse.status);
    }
    const template = await templateResponse.text();
    const rendered = await render(req.originalUrl, createSsrPrefetch());
    const host = req.get("host") || "localhost";
    const protocol = req.get("x-forwarded-proto") || req.protocol;
    const origin = protocol + "://" + host;
    const html = composeSsrHtml(
      template,
      rendered.html,
      rendered.dehydratedState,
      rendered.head,
      origin
    );
    res.status(rendered.head.notFound ? 404 : 200);
    res.set("Content-Type", "text/html; charset=utf-8");
    return res.send(html);
  } catch (error) {
    return next(error);
  }
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[meuddd-cloudflare] request failed", error);
  res.status(500).type("text/plain").send("Internal Server Error");
});

app.listen(8787);
export default httpServerHandler({ port: 8787 });
