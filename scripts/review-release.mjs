#!/usr/bin/env node
// Private CLI only. Not included in the Pages allowlist or served by the local viewer.
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { assessRelease, compareRelease, releaseExample } from "../demo/release.mjs";

const help = `Usage: node scripts/review-release.mjs --example | --example-supported
       node scripts/review-release.mjs INPUT.json NEW_DIRECTORY
       node scripts/review-release.mjs --compare [--prior-reply sent|unsent|unknown] PREVIOUS.json CURRENT.json NEW_DIRECTORY

Review one sanitized release-v1 JSON file under the two-reviewer policy.
Comparison requires an earlier supported packet and the same release scope.
Order the packets and verify any earlier reply. The default is unknown.
Use absolute paths outside Git checkouts. The output parent must exist.
Use --example for a stale approval and --example-supported for a baseline.
Read internal.txt and customer-draft.txt privately before sharing. No network calls.
For repository settings instead, use python3 scripts/assess_github.py --help.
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
  if (args.length === 1 && ["--example", "--example-supported"].includes(args[0])) {
    const review = args[0] === "--example-supported" ? "matched" : "stale";
    console.log(JSON.stringify(releaseExample({ review }), null, 2));
    return 0;
  }
  const compare = args[0] === "--compare";
  let priorReply = "unknown";
  if (compare && args[1] === "--prior-reply") {
    if (!["sent", "unsent", "unknown"].includes(args[2])) throw Error("prior reply");
    priorReply = args[2];
    args = [args[0], ...args.slice(3)];
  }
  if (args.length !== (compare ? 4 : 2)) {
    console.error(help);
    return 1;
  }
  const [input, output] = args.slice(-2);
  if (compare) checkLocation(args[1]);
  checkLocation(input);
  checkLocation(output);
  const { packet, fingerprint } = readPacket(input);
  const previous = compare ? readPacket(args[1]) : null;
  const result = previous ? compareRelease(previous.packet, packet, priorReply) : assessRelease(packet);
  const hashes = previous
    ? "Earlier packet SHA-256 " + previous.fingerprint + "\nCurrent packet SHA-256 " + fingerprint
    : "Packet SHA-256 " + fingerprint;
  mkdirSync(output, { mode: 0o700 });
  const mode = { flag: "wx", mode: 0o600 };
  writeFileSync(join(output, "internal.txt"), result.internal + "\n" + hashes + "\n", mode);
  writeFileSync(join(output, "customer-draft.txt"), result.customer + "\n", mode);
  console.log(result.action ?? (result.supported ? "Supported by the supplied packet." : "Unconfirmed. Review internal.txt."));
  return result.supported ? 0 : 2;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch {
  console.error("Review failed. Check release-v1 fields, earlier support and scope, input size, permissions and fresh private paths. See --help.");
  process.exitCode = 1;
}
