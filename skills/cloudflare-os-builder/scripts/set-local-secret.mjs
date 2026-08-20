#!/usr/bin/env node

import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

function parseArgs(argv) {
  const options = { file: ".dev.vars", key: null, project: null, selfTest: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--self-test") options.selfTest = true;
    else if (arg === "--project" && argv[i + 1]) options.project = argv[++i];
    else if (arg === "--file" && argv[i + 1]) options.file = argv[++i];
    else if (!arg.startsWith("--") && options.key === null) options.key = arg;
    else throw new Error(`Unknown or incomplete option: ${arg}`);
  }
  if (!options.selfTest && !/^[A-Z][A-Z0-9_]*$/.test(options.key ?? "")) throw new Error("KEY must use uppercase letters, digits, and underscores.");
  return options;
}

function resolveProject(explicitPath) {
  if (explicitPath) return path.resolve(explicitPath);
  const candidates = [
    process.env.CLOUDFLARE_OS_PATH,
    path.join(REPO_ROOT, "workspace", "cloudflare-os"),
    path.resolve(REPO_ROOT, "..", "cloudflare-os"),
  ].filter(Boolean).map(candidate => path.resolve(candidate));
  return candidates.find(candidate => existsSync(path.join(candidate, "package.json"))) ?? candidates[0];
}

function targetFile(project, requested) {
  const target = path.resolve(project, requested);
  const relative = path.relative(project, target);
  const basename = path.basename(target);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Secret file must be inside the Cloudflare OS checkout.");
  if (!/^\.(?:env|dev\.vars)(?:\..+)?$/.test(basename)) throw new Error("Secret file must be named .env, .dev.vars, or a suffixed variant.");
  return target;
}

function upsert(content, key, value) {
  if (/\r|\n/.test(value)) throw new Error("Secret values cannot contain newlines.");
  const replacement = `${key}="${value}"`;
  const pattern = new RegExp(`^\\s*${key}\\s*=`);
  let found = false;
  const lines = content.split(/\r?\n/).filter((line, index, all) => index < all.length - 1 || line !== "").filter(line => {
    if (!pattern.test(line)) return true;
    if (found) return false;
    found = true;
    return true;
  }).map(line => pattern.test(line) ? replacement : line);
  if (!found) lines.push(replacement);
  return `${lines.join("\n")}\n`;
}

function readHidden(prompt) {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw new Error("An interactive terminal is required for hidden Secret input.");
  process.stderr.write(prompt);
  return new Promise((resolve, reject) => {
    let value = "";
    const wasRaw = process.stdin.isRaw;
    const finish = (error) => {
      process.stdin.off("data", onData);
      process.stdin.setRawMode(Boolean(wasRaw));
      process.stdin.pause();
      process.stderr.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = chunk => {
      for (const character of String(chunk)) {
        if (character === "\u0003") return finish(new Error("Secret input cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") value = Array.from(value).slice(0, -1).join("");
        else value += character;
      }
    };
    process.stdin.setEncoding("utf8");
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("data", onData);
  });
}

function selfTest() {
  assert.deepEqual(parseArgs(["CLIENT_SECRET", "--file", "packages/demo/.env"]), {
    file: "packages/demo/.env", key: "CLIENT_SECRET", project: null, selfTest: false,
  });
  const first = upsert("A=1\n", "CLIENT_SECRET", "dummy secret");
  const second = upsert(`${first}CLIENT_SECRET=duplicate\n`, "CLIENT_SECRET", "new value");
  assert.equal((second.match(/^CLIENT_SECRET=/gm) ?? []).length, 1);
  assert.match(second, /CLIENT_SECRET="new value"/);
  const special = ' spaces "and" \\slashes\\ ';
  const encoded = upsert("", "SPECIAL", special).trim().split("=")[1];
  assert.equal(encoded.slice(1, -1), special);
  assert.throws(() => upsert("", "BAD", "two\nlines"));

  const fixture = mkdtempSync(path.join(tmpdir(), "cloudflare-os-secret-"));
  try {
    assert.equal(targetFile(fixture, ".dev.vars"), path.join(fixture, ".dev.vars"));
    assert.throws(() => targetFile(fixture, "../outside.env"));
  } finally {
    rmSync(fixture, { recursive: true });
  }
  console.log("set-local-secret self-test: OK");
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.selfTest) selfTest();
  else {
    const project = resolveProject(options.project);
    const pkg = JSON.parse(readFileSync(path.join(project, "package.json"), "utf8"));
    if (pkg.name !== "cloudflare-os") throw new Error(`${project} is not a Cloudflare OS checkout.`);
    const target = targetFile(project, options.file);
    const value = await readHidden(`${options.key}: `);
    if (!value) throw new Error("Secret value cannot be empty.");
    const current = existsSync(target) ? readFileSync(target, "utf8") : "";
    writeFileSync(target, upsert(current, options.key, value), { mode: 0o600 });
    chmodSync(target, 0o600);
    console.log(`Saved ${options.key} in ${path.relative(project, target)} (value hidden).`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
