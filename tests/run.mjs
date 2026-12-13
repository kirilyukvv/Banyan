// Runs every tests/*.test.mjs file, each in its own process.
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
let failed = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith(".test.mjs")).sort()) {
  const run = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--no-warnings", dir + file],
    { stdio: "inherit" },
  );
  if (run.status !== 0) {
    console.error(`FAILED: tests/${file}`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
