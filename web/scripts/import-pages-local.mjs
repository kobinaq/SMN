/**
 * Imports the code pages and chrome into a disposable local SQLite database (file: URL),
 * published, so e2e and screenshot runs render home and about from CMS data.
 * Refuses any DATABASE_URL that is not a file: URL. Remote databases use import-pages.mjs and its guards.
 *
 *   ALLOW_DEMO_SEED=1 DATABASE_URL=file:./payload.local.db npm run import:pages:local
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadEnv } from "./load-env.mjs";
import { assertNonProdOrExit } from "./lib/assert-non-prod.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv(root);
assertNonProdOrExit("import-pages-local");

if (!/^file:/i.test((process.env.DATABASE_URL ?? "").trim())) {
  console.error("[import-pages-local] Refused. DATABASE_URL must be a local file: SQLite URL.");
  process.exit(1);
}
process.env.PAYLOAD_DB_PUSH = "false";

const { default: config } = await import(pathToFileURL(path.join(root, "scripts", ".payload.config.bundle.mjs")).href);
const { runImport } = await import(pathToFileURL(path.join(root, "scripts", ".import-pages.bundle.mjs")).href);
const { getPayload } = await import("payload");

const payload = await getPayload({ config });
try {
  await runImport(payload, { flags: { dryRun: false, publish: true, overwrite: true }, log: (line) => console.log(`[import-pages-local] ${line}`) });
} catch (error) {
  console.error(`[import-pages-local] Failed: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
}
process.exit(process.exitCode ?? 0);
