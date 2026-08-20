#!/usr/bin/env node

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = path.resolve(SKILL_DIR, "../..");
const required = [
  "AGENTS.md",
  "CLAUDE.md",
  "LICENSE",
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  "cloudflare-os.lock.json",
  "skills/cloudflare-os-builder/SKILL.md",
  "skills/cloudflare-os-builder/agents/openai.yaml",
  "skills/cloudflare-os-builder/assets/PROJECT.md",
];

for (const relative of required) assert.ok(existsSync(path.join(REPO_ROOT, relative)), `Missing ${relative}`);

const skillPath = path.join(SKILL_DIR, "SKILL.md");
const skill = readFileSync(skillPath, "utf8");
const frontmatter = skill.match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n/);
assert.ok(frontmatter, "SKILL.md needs YAML frontmatter");
assert.match(frontmatter[1], /^name:\s*cloudflare-os-builder\s*$/m);
assert.match(frontmatter[1], /^description:\s*\S.+$/m);

for (const match of skill.matchAll(/\]\(([^)]+)\)/g)) {
  const target = match[1].split("#")[0];
  if (!target || /^[a-z]+:/i.test(target)) continue;
  assert.ok(existsSync(path.resolve(SKILL_DIR, target)), `Broken SKILL.md link: ${target}`);
}

const plugin = JSON.parse(readFileSync(path.join(REPO_ROOT, ".claude-plugin/plugin.json"), "utf8"));
const marketplace = JSON.parse(readFileSync(path.join(REPO_ROOT, ".claude-plugin/marketplace.json"), "utf8"));
const upstream = JSON.parse(readFileSync(path.join(REPO_ROOT, "cloudflare-os.lock.json"), "utf8"));
assert.equal(plugin.name, "cloudflare-os-builder");
assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
assert.ok(marketplace.plugins?.some(entry => entry.name === plugin.name && entry.source === "./"));
assert.equal(upstream.repository, "https://github.com/cloudflare/cloudflare-os.git");
assert.match(upstream.commit ?? "", /^[0-9a-f]{40}$/);
assert.match(upstream.verified_at ?? "", /^\d{4}-\d{2}-\d{2}$/);
assert.ok(Array.isArray(upstream.verified_platforms) && upstream.verified_platforms.length > 0);

assert.match(readFileSync(path.join(REPO_ROOT, "AGENTS.md"), "utf8"), /skills\/cloudflare-os-builder\/SKILL\.md/);
assert.match(readFileSync(path.join(REPO_ROOT, "CLAUDE.md"), "utf8"), /AGENTS\.md/);
assert.match(readFileSync(path.join(SKILL_DIR, "agents/openai.yaml"), "utf8"), /display_name:\s*"Cloudflare OS Builder"/);

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if ([".git", "workspace", ".cloudflare-os-builder"].includes(entry.name)) return [];
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

for (const file of walk(REPO_ROOT)) {
  assert.ok(!/^\.(?:env|dev\.vars)(?:\..+)?$/.test(path.basename(file)), `Secret file must not be distributed: ${file}`);
}

for (const script of ["doctor.mjs", "set-local-secret.mjs"]) {
  const result = spawnSync(process.execPath, [path.join(SKILL_DIR, "scripts", script), "--self-test"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
}

console.log("cloudflare-os-builder validation: OK");
