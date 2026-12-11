import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";
const npxCmd = isWindows ? "npx.cmd" : "npx";
const e2ePort = process.env.PLAYWRIGHT_PORT || String(3100 + (process.pid % 1000));
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://localhost:${e2ePort}`;
const localDatabasePath = fileURLToPath(new URL(`../payload.e2e-${process.pid}.db`, import.meta.url));
const isLocalRun = !process.env.PLAYWRIGHT_BASE_URL;
// Against a remote base URL we never invent credentials: login specs skip when unset.
const genPassword = () => (isLocalRun ? randomBytes(18).toString("base64url") : "");
const localEmail = (value) => (isLocalRun ? value : "");
const e2eEnv = {
  ...process.env,
  // Disposable local fixtures: use provided values (e.g. CI secrets) or generate per run.
  E2E_STAFF_EMAIL: process.env.E2E_STAFF_EMAIL || process.env.DEMO_SEED_STAFF_EMAIL || localEmail("staff.e2e@example.com"),
  E2E_STAFF_PASSWORD: process.env.E2E_STAFF_PASSWORD || process.env.DEMO_SEED_STAFF_PASSWORD || genPassword(),
  E2E_MEMBER_EMAIL: process.env.E2E_MEMBER_EMAIL || process.env.DEMO_SEED_MEMBER_EMAIL || localEmail("member.e2e@example.com"),
  E2E_MEMBER_PASSWORD: process.env.E2E_MEMBER_PASSWORD || process.env.DEMO_SEED_MEMBER_PASSWORD || genPassword(),
  DEMO_SEED_MENTOR_EMAIL: process.env.DEMO_SEED_MENTOR_EMAIL || localEmail("mentor.e2e@example.com"),
  CRON_SECRET: process.env.CRON_SECRET || "e2e-cron-secret",
  DATABASE_URL: process.env.PLAYWRIGHT_DATABASE_URL || `file:./payload.e2e-${process.pid}.db`,
  SITE_URL: baseURL,
  NEXT_PUBLIC_SITE_URL: baseURL,
  NEXT_PUBLIC_WHATSAPP_INVITE: process.env.NEXT_PUBLIC_WHATSAPP_INVITE || "https://chat.whatsapp.com/example",
  OPS_EMAIL: process.env.OPS_EMAIL || "ops@example.com",
  PAYLOAD_SECRET: process.env.PAYLOAD_SECRET || "e2e-payload-secret",
  PAYLOAD_DB_PUSH: "true",
  AI_PROVIDER: "mock",
  AI_TUTOR_ENABLED: "true",
  AI_CONTENT_STUDIO_ENABLED: "true",
  AI_CAREER_COACH_ENABLED: "true",
  PLAYWRIGHT_BASE_URL: baseURL,
  USE_SEED_CONTENT: "true",
};

function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: "inherit", shell: isWindows, ...options });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function waitForServer(url, server, timeoutMs = 120_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (server.exitCode !== null) {
      throw new Error(`E2E server exited before it was ready (code ${server.exitCode}).`);
    }
    try {
      const response = await fetch(url);
      if (response.ok || response.status < 500) return;
    } catch {
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function assertPortAvailable(url) {
  try {
    await fetch(url);
  } catch {
    return;
  }
  throw new Error(`Refusing to run E2E against occupied address ${url}. Set PLAYWRIGHT_PORT to another port.`);
}

let server;
let cmsServer;
let exitCode = 1;
const cmsPort = String(Number(e2ePort) + 1);
const cmsBaseURL = `http://localhost:${cmsPort}`;

try {
  if (!process.env.PLAYWRIGHT_BASE_URL) {
    await assertPortAvailable(baseURL);
    // The disposable E2E DB is SQLite by default (file:) and Postgres only when
    // PLAYWRIGHT_DATABASE_URL points at one. Pick the matching schema-push script:
    // db:push is Postgres-only, db:ensure-sqlite handles the SQLite file.
    // db:push is Postgres-only; the disposable E2E DB is SQLite by default.
    // Both push scripts self-retry the fragile config-bundle import (see
    // scripts/with-retry.mjs), so a single invocation here is sufficient.
    const isPostgresDb = /^postgres(ql)?:\/\//.test(e2eEnv.DATABASE_URL || "");
    const pushScript = isPostgresDb ? "db:push" : "db:ensure-sqlite";
    const pushCode = await run(npmCmd, ["run", pushScript], { env: e2eEnv });
    if (pushCode !== 0) throw new Error("Unable to push schema to the disposable E2E database.");
    // Only this disposable-DB branch opts in to demo seeding; never production flags.
    const seedEnv = {
      ...e2eEnv,
      ALLOW_DEMO_SEED: "1",
      // next build may leave NODE_ENV=production in the parent; the guard refuses that.
      NODE_ENV: "test",
      DEMO_SEED_STAFF_EMAIL: e2eEnv.E2E_STAFF_EMAIL,
      DEMO_SEED_STAFF_PASSWORD: e2eEnv.E2E_STAFF_PASSWORD,
      DEMO_SEED_MEMBER_EMAIL: e2eEnv.E2E_MEMBER_EMAIL,
      DEMO_SEED_MEMBER_PASSWORD: e2eEnv.E2E_MEMBER_PASSWORD,
    };
    const seedCode = await run(npmCmd, ["run", "seed:demo"], { env: seedEnv });
    if (seedCode !== 0) throw new Error("Unable to seed the disposable E2E database.");
    server = spawn(npmCmd, ["run", "start", "--", "--hostname", "localhost", "--port", e2ePort], {
      env: e2eEnv,
      stdio: "inherit",
      shell: isWindows,
    });
    await waitForServer(baseURL, server);

    // A second server over the same disposable DB reads the CMS (USE_SEED_CONTENT unset), with the code
    // pages imported and published, so specs can check that CMS-rendered home and about match the code pages.
    const importCode = await run(npmCmd, ["run", "import:pages:local"], { env: seedEnv });
    if (importCode !== 0) throw new Error("Unable to import pages into the disposable E2E database.");
    await assertPortAvailable(cmsBaseURL);
    const { USE_SEED_CONTENT: _seedContent, ...cmsEnv } = e2eEnv;
    void _seedContent;
    cmsServer = spawn(npmCmd, ["run", "start", "--", "--hostname", "localhost", "--port", cmsPort], {
      env: { ...cmsEnv, SITE_URL: cmsBaseURL, NEXT_PUBLIC_SITE_URL: cmsBaseURL },
      stdio: "inherit",
      shell: isWindows,
    });
    await waitForServer(cmsBaseURL, cmsServer);
    e2eEnv.PLAYWRIGHT_CMS_BASE_URL = cmsBaseURL;
  }

  exitCode = await run(npxCmd, ["playwright", "test", "--reporter=list", ...process.argv.slice(2)], {
    env: e2eEnv,
  });
} finally {
  for (const child of [server, cmsServer]) {
    if (child && !child.killed) {
      if (isWindows) spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
      else child.kill("SIGTERM");
    }
  }
  // Housekeeping only, and it runs in `finally`: Windows can still hold the
  // SQLite handle (EPERM, which `force` does not suppress), and throwing here
  // would discard the Playwright exit code we are about to report.
  if (!process.env.PLAYWRIGHT_DATABASE_URL) {
    for (const suffix of ["", "-shm", "-wal"]) {
      try {
        rmSync(`${localDatabasePath}${suffix}`, { force: true });
      } catch {}
    }
  }
}

process.exit(exitCode);
