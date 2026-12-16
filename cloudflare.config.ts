import { defineConfig } from "cf/config";
import * as entrypoint from "./cloudflare/worker.ts" with {
  type: "cf-worker",
};

/**
 * Isolated homologation Worker.
 *
 * No custom domain, route, DNS record, production database binding or
 * production secret is declared here. Hyperdrive is added only after the
 * existing MySQL provider/network details are confirmed.
 */
export default defineConfig({
  worker: {
    name: "meuddd-homolog",
    entrypoint,
    compatibilityDate: "2026-12-16",
    compatibilityFlags: ["nodejs_compat"],
    workersDev: true,
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
      },
    },
  },
});
