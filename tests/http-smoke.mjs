import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.SMOKE_PORT ?? 3107);
const base = `http://127.0.0.1:${port}`;
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");

let failures = 0;
let child;
let logs = "";

function ok(message) {
  console.log(`ok - ${message}`);
}

async function test(name, fn) {
  try {
    await fn();
    ok(name);
  } catch (error) {
    failures += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}

function readEnvFile(file) {
  const result = {};
  if (!existsSync(file)) return result;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[match[1]] = value;
  }
  return result;
}

function readValue(localEnv, key) {
  return (process.env[key] ?? localEnv[key] ?? "").trim();
}

async function fetchManual(pathname) {
  return fetch(`${base}${pathname}`, { redirect: "manual" });
}

async function waitForServer() {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/login`);
      if (response.ok) return;
    } catch {
      // server belum siap
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Server tidak siap dalam 45 detik.\n${logs.slice(-2000)}`);
}

function collectFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectFiles(full);
    return statSync(full).isFile() ? [full] : [];
  });
}

if (!existsSync(nextBin)) {
  console.error("Next.js tidak ditemukan di node_modules.");
  process.exit(1);
}
if (!existsSync(path.join(root, ".next", "BUILD_ID"))) {
  console.error("Jalankan `npm run build` sebelum `npm run test:http`.");
  process.exit(1);
}

const localEnv = readEnvFile(path.join(root, ".env.local"));
const sensitiveKeys = [
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CRON_SECRET",
  "GEMINI_API_KEY",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_VERIFY_TOKEN",
];
const sensitiveValues = sensitiveKeys
  .map((key) => readValue(localEnv, key))
  .filter((value) => value.length >= 8);

async function main() {
  child = spawn(process.execPath, [nextBin, "start", "-p", String(port)], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.on("data", (chunk) => {
    logs += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    logs += chunk.toString();
  });

  await waitForServer();

  const publicPages = [
    ["/login", "Masuk"],
    ["/register", "Buat akun"],
    ["/forgot-password", "Lupa kata sandi"],
    ["/reset-password", "Tautan tidak valid"],
    ["/auth/error", "Tautan tidak valid"],
    ["/portfolio", "Galang"],
  ];

  for (const [pathname, marker] of publicPages) {
    await test(`public page ${pathname} renders`, async () => {
      const response = await fetch(`${base}${pathname}`);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(html.includes(marker), `marker "${marker}" tidak ditemukan`);
      assert.equal(response.headers.get("x-frame-options"), "DENY");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      const csp = response.headers.get("content-security-policy") ?? "";
      assert.ok(csp.includes("default-src 'self'"));
      assert.ok(csp.includes("frame-ancestors 'none'"));
      assert.ok(
        (response.headers.get("strict-transport-security") ?? "").includes(
          "max-age=",
        ),
      );
      if (pathname === "/reset-password") {
        assert.ok(
          (response.headers.get("cache-control") ?? "").includes("no-store"),
        );
      }
      if (pathname === "/auth/error") {
        assert.ok(
          (response.headers.get("cache-control") ?? "").includes("no-store"),
        );
      }
    });
  }

  await test("root redirects guest to /login", async () => {
    const response = await fetchManual("/");
    if ([302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      assert.ok(location, "location kosong");
      assert.equal(new URL(location, base).pathname, "/login");
      return;
    }
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(
      html.includes('http-equiv="refresh"') && html.includes("url=/login"),
      "redirect streaming ke /login tidak ditemukan",
    );
  });

  const protectedPages = [
    "/overview",
    "/transactions",
    "/accounts",
    "/budgets",
    "/saving-goals",
    "/analytics",
    "/calendar",
    "/reports",
    "/financial-journey",
    "/settings",
    "/ai-companion",
    "/onboarding",
  ];

  for (const pathname of protectedPages) {
    await test(`protected page ${pathname} redirects guest to login`, async () => {
      const response = await fetchManual(pathname);
      assert.ok(
        [302, 303, 307, 308].includes(response.status),
        `status ${response.status}`,
      );
      const location = response.headers.get("location");
      assert.ok(location, "location kosong");
      const target = new URL(location, base);
      assert.equal(target.pathname, "/login");
      if (pathname !== "/overview") {
        assert.equal(target.searchParams.get("next"), pathname);
      }
    });
  }

  await test("auth confirm without token redirects to error page", async () => {
    const response = await fetchManual("/auth/confirm");
    assert.ok([302, 303, 307, 308].includes(response.status));
    const location = response.headers.get("location");
    assert.ok(location);
    assert.equal(new URL(location, base).pathname, "/auth/error");
  });

  await test("cron endpoint rejects missing/wrong secret", async () => {
    const expected = readValue(localEnv, "CRON_SECRET") ? 401 : 503;
    const response = await fetch(`${base}/api/cron/recurring`);
    assert.equal(response.status, expected);
    if (expected === 401) {
      const wrong = await fetch(`${base}/api/cron/recurring`, {
        headers: { authorization: "Bearer definitely-wrong-secret" },
      });
      assert.equal(wrong.status, 401);
    }
  });

  await test("WhatsApp webhook rejects bad/unconfigured requests", async () => {
    const verifyToken = readValue(localEnv, "WHATSAPP_VERIFY_TOKEN");
    const response = await fetch(`${base}/api/whatsapp/webhook`);
    assert.equal(response.status, verifyToken ? 403 : 503);

    if (verifyToken) {
      const wrong = await fetch(
        `${base}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=x`,
      );
      assert.equal(wrong.status, 403);
    }

    const post = await fetch(`${base}/api/whatsapp/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    assert.ok([401, 503].includes(post.status), `status ${post.status}`);
  });

  await test("manifest is valid and orientation is unlocked", async () => {
    const response = await fetch(`${base}/manifest.webmanifest`);
    assert.equal(response.status, 200);
    const manifest = await response.json();
    assert.equal(manifest.short_name, "RUPIA");
    assert.equal(manifest.start_url, "/overview");
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.orientation, "any");
    assert.equal(manifest.lang, "id");
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  });

  await test("sensitive server secrets do not leak into HTML or client bundles", async () => {
    const html = (
      await Promise.all(
        [
          "/login",
          "/register",
          "/forgot-password",
          "/portfolio",
          "/auth/error",
        ].map((pathname) => fetch(`${base}${pathname}`).then((r) => r.text())),
      )
    ).join("\n");
    for (const secret of sensitiveValues) {
      assert.equal(html.includes(secret), false, "secret bocor di HTML publik");
    }

    const staticFiles = collectFiles(path.join(root, ".next", "static"));
    for (const file of staticFiles) {
      const content = readFileSync(file);
      for (const secret of sensitiveValues) {
        assert.equal(
          content.includes(Buffer.from(secret, "utf8")),
          false,
          `secret bocor di bundle statis: ${path.relative(root, file)}`,
        );
      }
    }
  });

  await test("public pages survive repeated requests", async () => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        fetch(`${base}${i % 2 === 0 ? "/login" : "/register"}`),
      ),
    );
    assert.ok(responses.every((response) => response.status === 200));
  });
}

try {
  await main();
} catch (error) {
  failures += 1;
  console.error("HTTP smoke test gagal dijalankan:", error);
  console.error(logs.slice(-3000));
} finally {
  if (child && !child.killed) {
    child.kill();
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (!child.killed) child.kill("SIGKILL");
  }
}

if (failures > 0) {
  console.error(`\n${failures} HTTP smoke test(s) failed`);
  process.exit(1);
}

console.log("\nall HTTP smoke tests passed");
