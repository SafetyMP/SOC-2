#!/usr/bin/env node
// Private CLI only. Not included in the Pages allowlist or served by the local viewer.
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { assessRelease, releaseExample } from "../demo/release.mjs";

const help = `Usage: node scripts/review-release.mjs --example
       node scripts/review-release.mjs INPUT.json NEW_DIRECTORY

Review one sanitized release-v1 JSON file under the two-reviewer policy.
Use absolute paths outside Git checkouts. The output parent must exist.
Keep both drafts private pending human review. No network calls.
Exit 0 supported, 2 incomplete or conflicting, 1 invalid file or paths.`;
const root = fileURLToPath(new URL("../", import.meta.url));
const limit = 65536;

function checkLocation(path) {
  if (!isAbsolute(path) || resolve(path) !== path || path.startsWith(root))
    throw Error("location");
  for (let dir = dirname(path); ; dir = dirname(dir)) {
    if (lstatSync(dir).isSymbolicLink()) throw Error("symlink");
    try {
      lstatSync(join(dir, ".git"));
      throw Error("checkout");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (dir === dirname(dir)) break;
  }
}

function readPacket(path) {
  if (!lstatSync(path).isFile()) throw Error("regular file");
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  const bytes = Buffer.alloc(limit + 1);
  let size = 0;
  try {
    if (!fstatSync(fd).isFile()) throw Error("regular file");
    while (size <= limit) {
      const count = readSync(fd, bytes, size, bytes.length - size, null);
      if (!count) break;
      size += count;
    }
  } finally {
    closeSync(fd);
  }
  if (size > limit) throw Error("size limit");
  const data = bytes.subarray(0, size);
  const raw = new TextDecoder("utf-8", { fatal: true }).decode(data);
  const packet = JSON.parse(raw);
  // The schema has only ASCII tokens without spaces or escapes. Round-trip
  // after removing JSON whitespace to reject repeated keys and escaped aliases.
  if (JSON.stringify(packet) !== raw.replace(/[ \t\r\n]/g, "")) throw Error("noncanonical");
  return { packet, fingerprint: createHash("sha256").update(data).digest("hex") };
}

function run(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(help);
    return 0;
  }
  if (args.length === 1 && args[0] === "--example") {
    console.log(JSON.stringify(releaseExample(), null, 2));
    return 0;
  }
  if (args.length !== 2) {
    console.error(help);
    return 1;
  }
  const [input, output] = args;
  checkLocation(input);
  checkLocation(output);
  const { packet, fingerprint } = readPacket(input);
  const result = assessRelease(packet);
  mkdirSync(output, { mode: 0o700 });
  const mode = { flag: "wx", mode: 0o600 };
  writeFileSync(join(output, "internal.txt"), result.internal + "\nPacket SHA-256 " + fingerprint + "\n", mode);
  writeFileSync(join(output, "customer-draft.txt"), result.customer + "\n", mode);
  console.log(result.supported ? "Supported by the supplied packet." : "Unconfirmed. Review internal.txt.");
  return result.supported ? 0 : 2;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch {
  console.error("Review failed. Check release-v1 fields, input size, permissions and fresh private paths. See --help.");
  process.exitCode = 1;
}
