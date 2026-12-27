import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { packages } from "./release-gate.mjs";

const [directory, version] = process.argv.slice(2);
if (!directory || !/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  throw new Error("Usage: publish-packages.mjs <directory> <version>");
}

async function registry(path) {
  const response = await fetch(`https://registry.npmjs.org/${path}`, {
    signal: AbortSignal.timeout(15000),
    headers: { accept: "application/json" },
  });
  if (response.status === 404) return null;
  if (!response.ok)
    throw new Error(`npm registry returned ${response.status} for ${path}.`);
  return response.json();
}

function compare(a, b) {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

async function readVersion(encoded) {
  return registry(`${encoded}/${version}`);
}

const artifacts = [];
for (const suffix of packages) {
  const name = `@noxfabric/${suffix}`;
  const encoded = encodeURIComponent(name);
  const path = join(directory, `noxfabric-${suffix}-${version}.tgz`);
  const integrity =
    "sha512-" +
    createHash("sha512")
      .update(await readFile(path))
      .digest("base64");
  const existing = await readVersion(encoded);
  if (existing && existing.dist?.integrity !== integrity) {
    throw new Error(
      `${name}@${version} already exists with different content.`,
    );
  }
  const tags = await registry(`-/package/${encoded}/dist-tags`);
  const latest = tags?.latest;
  if (
    latest &&
    latest !== version &&
    (!/^\d+\.\d+\.\d+$/.test(latest) || compare(latest, version) > 0)
  ) {
    throw new Error(
      `Publishing ${name}@${version} could replace latest ${latest}.`,
    );
  }
  artifacts.push({ name, encoded, path, integrity, existing });
}

// Publish the SDK before the CLI that depends on it.
for (const item of artifacts) {
  if (!item.existing) {
    execFileSync(
      "npm",
      [
        "publish",
        item.path,
        "--access",
        "public",
        "--ignore-scripts",
        "--registry",
        "https://registry.npmjs.org/",
      ],
      { stdio: "inherit" },
    );
  } else {
    console.log(`${item.name}@${version} already matches the release tarball.`);
  }
}

for (const { name, encoded, integrity } of artifacts) {
  // New versions can take several minutes to become installable.
  let verified = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    if (attempt) await setTimeout(10000);
    const current = await readVersion(encoded);
    if (!current) continue;
    if (current.dist?.integrity !== integrity)
      throw new Error(`${name} integrity differs.`);
    const tags = await registry(`-/package/${encoded}/dist-tags`);
    if (tags?.latest !== version) continue;
    const tarball = new URL(current.dist.tarball);
    if (tarball.origin !== "https://registry.npmjs.org")
      throw new Error("Unexpected npm tarball origin.");
    const response = await fetch(tarball, {
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 404) continue;
    if (!response.ok)
      throw new Error(`npm tarball download returned ${response.status}.`);
    const downloaded =
      "sha512-" +
      createHash("sha512")
        .update(Buffer.from(await response.arrayBuffer()))
        .digest("base64");
    if (downloaded !== integrity)
      throw new Error(`${name} tarball download integrity differs.`);
    verified = true;
    console.log(`Verified npm download for ${name}@${version}.`);
    break;
  }
  if (!verified)
    throw new Error(
      `npm has not made ${name}@${version} available as latest. Re-run after propagation.`,
    );
}
