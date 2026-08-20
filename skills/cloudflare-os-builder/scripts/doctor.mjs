#!/usr/bin/env node

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import net from "node:net";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "../../..");
const MIN_NODE = [22, 19, 0];
const LOCK_PATH = path.join(REPO_ROOT, "cloudflare-os.lock.json");

function loadLock() {
  const lock = JSON.parse(readFileSync(LOCK_PATH, "utf8"));
  if (lock.repository !== "https://github.com/cloudflare/cloudflare-os.git") {
    throw new Error("cloudflare-os.lock.json must reference the official Cloudflare OS repository.");
  }
  if (!/^[0-9a-f]{40}$/.test(lock.commit ?? "")) {
    throw new Error("cloudflare-os.lock.json must contain a full 40-character commit SHA.");
  }
  return lock;
}

const UPSTREAM = loadLock();

function parseArgs(argv) {
  const options = { json: false, port: null, project: null, selfTest: false, start: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") options.json = true;
    else if (arg === "--self-test") options.selfTest = true;
    else if (arg === "--start") options.start = true;
    else if (arg === "--port" && /^\d+$/.test(argv[i + 1] ?? "")) options.port = Number(argv[++i]);
    else if (arg === "--project" && argv[i + 1]) options.project = argv[++i];
    else throw new Error(`Unknown or incomplete option: ${arg}`);
  }
  if (options.port !== null && (options.port < 1 || options.port > 65535)) throw new Error("--port must be between 1 and 65535.");
  if (options.start && options.json) throw new Error("--start and --json cannot be used together.");
  return options;
}

function versionTuple(value) {
  const match = String(value).match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? match.slice(1).map(Number) : null;
}

function atLeast(actual, minimum) {
  if (!actual) return false;
  for (let i = 0; i < minimum.length; i += 1) {
    if (actual[i] !== minimum[i]) return actual[i] > minimum[i];
  }
  return true;
}

function commandVersion(command) {
  const result = spawnSync(command, ["--version"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

function gitValue(project, args) {
  const result = spawnSync("git", ["-C", project, ...args], { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

function resolveProject(explicitPath) {
  if (explicitPath) return path.resolve(explicitPath);
  const candidates = [
    process.env.CLOUDFLARE_OS_PATH,
    path.join(REPO_ROOT, "workspace", "cloudflare-os"),
    path.resolve(REPO_ROOT, "..", "cloudflare-os"),
  ].filter(Boolean).map(candidate => path.resolve(candidate));
  return candidates.find(candidate => existsSync(candidate)) ?? candidates[0];
}

function inspectProject(project) {
  const required = [
    "package.json",
    "scripts/run-local.ts",
    "packages/workshop-backend",
    "packages/workshop-frontend",
  ];
  const missing = required.filter(relative => !existsSync(path.join(project, relative)));
  let packageManager = null;
  if (!missing.includes("package.json")) {
    try {
      const pkg = JSON.parse(readFileSync(path.join(project, "package.json"), "utf8"));
      packageManager = pkg.packageManager ?? null;
      if (pkg.name !== "cloudflare-os" || !pkg.scripts?.["run-local"]) missing.push("valid cloudflare-os package.json");
    } catch {
      missing.push("valid cloudflare-os package.json");
    }
  }
  return {
    ok: missing.length === 0,
    missing,
    packageManager,
    gitCommit: gitValue(project, ["rev-parse", "HEAD"]),
    gitRemote: gitValue(project, ["config", "--get", "remote.origin.url"]),
  };
}

function portAvailable(port) {
  return new Promise(resolve => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });
}

async function inspectLocalPort(port) {
  if (await portAvailable(port)) return { available: true, cloudflareOs: false, value: "available" };
  try {
    const response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1000) });
    const body = await response.text();
    if (response.ok && body.includes("<title>Cloudflare OS</title>")) {
      return { available: false, cloudflareOs: true, value: "Cloudflare OS running" };
    }
  } catch {
    // The port is occupied by something that is not a reachable Cloudflare OS instance.
  }
  return { available: false, cloudflareOs: false, value: "in use" };
}

async function diagnose(project) {
  const nodeVersion = process.versions.node;
  const gitVersion = commandVersion("git");
  const npxVersion = commandVersion("npx");
  const source = inspectProject(project);
  const localPort = await inspectLocalPort(8787);
  const pinnedCommit = source.gitCommit === UPSTREAM.commit;
  const officialRemote = source.gitRemote === UPSTREAM.repository;
  const checks = [
    { id: "node", ok: atLeast(versionTuple(nodeVersion), MIN_NODE), value: nodeVersion, fix: "Install Node.js 22.19 or newer." },
    { id: "git", ok: Boolean(gitVersion), value: gitVersion, fix: "Install Git." },
    { id: "npx", ok: Boolean(npxVersion), value: npxVersion, fix: "Install npm/npx for the current Node.js installation." },
    { id: "cloudflare-os", ok: source.ok, value: project, fix: `Clone https://github.com/cloudflare/cloudflare-os.git into ${project}.` },
    { id: "cloudflare-os-remote", ok: source.ok && officialRemote, value: source.gitRemote ?? "missing", fix: `Use the official upstream ${UPSTREAM.repository}.` },
    { id: "cloudflare-os-commit", ok: source.ok && pinnedCommit, value: source.gitCommit ?? "missing", fix: `Use the pinned commit ${UPSTREAM.commit}.` },
    { id: "port-8787", ok: localPort.available || localPort.cloudflareOs, value: localPort.value, fix: "Stop the process using port 8787 or start Cloudflare OS on another port." },
  ];
  return {
    status: checks.every(check => check.ok) ? "ready" : "needs_setup",
    platform: { os: process.platform, arch: process.arch },
    project: {
      path: project,
      packageManager: source.packageManager,
      dependenciesInstalled: existsSync(path.join(project, "node_modules")),
      expectedRepository: UPSTREAM.repository,
      actualRepository: source.gitRemote,
      expectedCommit: UPSTREAM.commit,
      actualCommit: source.gitCommit,
    },
    checks,
    next: checks.filter(check => !check.ok).map(check => check.fix),
  };
}

async function firstFreePort(preferred) {
  for (let port = preferred; port < preferred + 10; port += 1) {
    if (await portAvailable(port)) return port;
  }
  throw new Error(`No available port found between ${preferred} and ${preferred + 9}.`);
}

async function waitUntilReady(port, timeoutMs = 180000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if ((await inspectLocalPort(port)).cloudflareOs) return;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`Cloudflare OS did not become ready on port ${port} within ${timeoutMs / 1000} seconds.`);
}

async function startLocal(project, preferredPort) {
  let source = inspectProject(project);
  if (!source.ok) {
    if (existsSync(project)) throw new Error(`${project} exists but is not a valid Cloudflare OS checkout: ${source.missing.join(", ")}`);
    if (!commandVersion("git")) throw new Error("Git is required to clone Cloudflare OS.");
    mkdirSync(path.dirname(project), { recursive: true });
    const clone = spawnSync("git", ["clone", "--no-checkout", UPSTREAM.repository, project], { stdio: "inherit" });
    if (clone.status !== 0) throw new Error("Cloudflare OS clone failed.");
    const checkout = spawnSync("git", ["-C", project, "checkout", "--detach", UPSTREAM.commit], { stdio: "inherit" });
    if (checkout.status !== 0) throw new Error(`Cloudflare OS checkout failed for pinned commit ${UPSTREAM.commit}.`);
    source = inspectProject(project);
  }
  if (!source.ok) throw new Error(`Invalid Cloudflare OS checkout: ${source.missing.join(", ")}`);
  if (source.gitRemote !== UPSTREAM.repository) {
    throw new Error(`Cloudflare OS remote mismatch: expected ${UPSTREAM.repository}, found ${source.gitRemote ?? "missing"}.`);
  }
  if (source.gitCommit !== UPSTREAM.commit) {
    throw new Error(`Cloudflare OS commit mismatch: expected ${UPSTREAM.commit}, found ${source.gitCommit ?? "missing"}. Existing checkouts are not changed automatically.`);
  }
  if (!commandVersion("npx")) throw new Error("npm/npx is required to launch the pinned pnpm version.");

  const match = source.packageManager?.match(/^pnpm@(\d+\.\d+\.\d+)/);
  if (!match) throw new Error("Cloudflare OS does not declare a supported pnpm version in package.json.");
  const requestedPort = preferredPort ?? 8787;
  const existing = await inspectLocalPort(requestedPort);
  if (existing.cloudflareOs) {
    console.log(`Cloudflare OS is already ready at http://localhost:${requestedPort}`);
    return;
  }
  const port = existing.available ? requestedPort : await firstFreePort(requestedPort);
  console.log(`Starting Cloudflare OS at http://localhost:${port}`);

  const child = spawn("npx", ["--yes", `pnpm@${match[1]}`, "run-local", `--port=${port}`], {
    cwd: project,
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  const exit = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", exitCode => resolve(exitCode ?? 1));
  });
  await Promise.race([
    waitUntilReady(port),
    exit.then(code => { throw new Error(`Cloudflare OS exited with code ${code} before becoming ready.`); }),
  ]);
  console.log(`Cloudflare OS is ready at http://localhost:${port}`);
  const code = await exit;
  if (code !== 0) throw new Error(`Cloudflare OS exited with code ${code}.`);
}

function printHuman(report) {
  console.log(`Cloudflare OS environment: ${report.status === "ready" ? "READY" : "NEEDS SETUP"}`);
  for (const check of report.checks) console.log(`${check.ok ? "✓" : "✗"} ${check.id}: ${check.value ?? "missing"}`);
  if (report.next.length) {
    console.log("Next:");
    for (const step of report.next) console.log(`- ${step}`);
  }
}

async function selfTest() {
  assert.deepEqual(versionTuple("v22.19.1"), [22, 19, 1]);
  assert.equal(atLeast([22, 19, 0], MIN_NODE), true);
  assert.equal(atLeast([22, 18, 9], MIN_NODE), false);
  assert.deepEqual(parseArgs(["--json", "--project", "demo"]), { json: true, port: null, project: "demo", selfTest: false, start: false });
  assert.equal(parseArgs(["--start", "--port", "8788"]).port, 8788);
  assert.equal(UPSTREAM.repository, "https://github.com/cloudflare/cloudflare-os.git");
  assert.match(UPSTREAM.commit, /^[0-9a-f]{40}$/);

  const fixture = mkdtempSync(path.join(tmpdir(), "cloudflare-os-doctor-"));
  try {
    mkdirSync(path.join(fixture, "scripts"));
    mkdirSync(path.join(fixture, "packages", "workshop-backend"), { recursive: true });
    mkdirSync(path.join(fixture, "packages", "workshop-frontend"), { recursive: true });
    writeFileSync(path.join(fixture, "scripts", "run-local.ts"), "");
    writeFileSync(path.join(fixture, "package.json"), JSON.stringify({ name: "cloudflare-os", packageManager: "pnpm@1", scripts: { "run-local": "node run.js" } }));
    assert.equal(inspectProject(fixture).ok, true);
  } finally {
    rmSync(fixture, { recursive: true });
  }

  const server = net.createServer(socket => socket.end(
    "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nConnection: close\r\n\r\n<title>Cloudflare OS</title>"));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    assert.equal(typeof address === "object" && (await inspectLocalPort(address.port)).cloudflareOs, true);
  } finally {
    server.close();
    server.closeAllConnections?.();
  }
  console.log("doctor self-test: OK");
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.selfTest) await selfTest();
  else if (options.start) await startLocal(resolveProject(options.project), options.port);
  else {
    const report = await diagnose(resolveProject(options.project));
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else printHuman(report);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
