import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(root, "client", "index.html");
const tempPath = path.join(root, "index.html");
const source = readFileSync(sourcePath, "utf8");
const marker = '<script type="module" src="/src/entry-client.tsx"></script>';
const count = source.split(marker).length - 1;

if (existsSync(tempPath)) {
  throw new Error("Temporary root index.html already exists; refusing to overwrite it.");
}
if (count !== 1) {
  throw new Error("Expected exactly one client entry script, found " + count);
}

const html = source.replace(
  marker,
  '<script type="module" src="/client/src/entry-client.tsx"></script>'
);
writeFileSync(tempPath, html, "utf8");

const command = process.argv[2] === "dev" ? "dev" : "build";
const child = spawn("pnpm exec cf " + command + " --mode cloudflare", {
  cwd: root,
  shell: true,
  stdio: "inherit",
  windowsHide: true,
});

let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  try {
    unlinkSync(tempPath);
  } catch {
    // A missing temporary file is already clean.
  }
}

child.on("error", error => {
  cleanup();
  console.error("Unable to start Cloudflare CLI:", error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  cleanup();
  process.exitCode = code ?? (signal ? 1 : 0);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
