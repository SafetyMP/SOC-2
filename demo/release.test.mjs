import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { releaseExample, assessRelease, compareRelease } from "./release.mjs";
import { releasePackets, reviewWorkpaper } from "./model.mjs";

const good = () => releaseExample({ review: "matched" });

test("same June timeline, one changed byte, different artifact claim", () => {
  const { events } = releasePackets.matched;
  const deploy = events.find(e => e.kind === "deploy");
  const hash = bytes => createHash("sha256").update(bytes).digest("hex");
  const original = Buffer.from("route=2");
  const changed = Buffer.from(original);
  changed[6]++;
  for (const [deployment, bytes] of [["same", original], ["changed", changed]]) {
    const packet = releaseExample({ review: "matched", deployment });
    assert.equal(packet.release, deploy.release);
    assert.equal(packet.build.sha256, hash(original));
    assert.equal(packet.deployment.sha256, hash(bytes));
    // Existing workpaper answers a narrower question. Neither byte string enters its timeline.
    assert.equal(reviewWorkpaper("release", "matched", "supported").accepted, true);
    assert.equal(assessRelease(packet).supported, deployment === "same");
  }
});

test("all 36 public cases separate a PR-only claim from the deployment claim", () => {
  let confirmed = 0, reviewsOnly = 0;
  for (const review of ["stale", "matched", "self", "missing"]) {
    for (const build of ["direct", "squash", "unmapped"]) {
      for (const deployment of ["same", "changed", "missing"]) {
        const packet = releaseExample({ review, build, deployment });
        const result = assessRelease(packet);
        const approved = review === "matched";
        const supported = approved && build !== "unmapped" && deployment === "same";
        assert.equal(result.supported, supported);
        assert.equal(result.checks[0].status === "matched", approved);
        assert.equal(result.customer.includes("cannot yet confirm"), !supported);
        assert.doesNotMatch(result.customer, /REL-204|cedarline|Alice|Bob|Dana|[a-f0-9]{40}/);
        for (const gap of result.checks.filter(check => check.status !== "matched")) {
          assert(result.internal.includes(gap.owner));
          assert(result.internal.includes(gap.detail));
        }
        confirmed += Number(result.supported);
        reviewsOnly += Number(approved);
      }
    }
  }
  assert.deepEqual([confirmed, reviewsOnly], [2, 9]);
});

test("ambiguous identity, time, scope and artifact evidence cannot support the claim", () => {
  const changes = [
    p => p.reviews = [], p => p.authority = null,
    p => p.authority.eligible.shift(),
    p => p.authority.eligible.push("ALICE"),
    p => p.authority.candidate = "f".repeat(40),
    p => p.reviews[0].pr = "PR-9", p => p.reviews[0].repository = "other",
    p => p.reviews[0].state = "dismissed", p => p.reviews[0].state = "changes-requested",
    p => p.reviews[1].reviewer = "Alice", p => p.reviews[1].reference = "R-1",
    p => p.author = "ALICE", p => p.reviews[0].at = p.build.at,
    p => p.build = null, p => p.build.environment = "qa", p => p.deployment.release = "other",
    p => p.deployment.at = p.build.at, p => p.deployment.repository = "other",
  ];
  for (const change of changes) {
    const packet = good();
    change(packet);
    assert.equal(assessRelease(packet).supported, false, String(change));
  }
  assert.match(assessRelease({ ...good(), reviews: [] }).internal, /Obtain two independent/);
});

test("a squash requires exact qualified mapping and approvals strictly before merge", () => {
  for (const change of [
    p => p.build.mapping.equivalent = false, p => p.build.mapping.pr = "PR-9",
    p => p.build.mapping.result = p.candidate, p => p.build.mapping.candidate = p.build.commit,
    p => p.build.mapping.at = p.build.at, p => p.reviews[1].at = p.build.mapping.at,
    p => p.build.commit = p.candidate,
  ]) {
    const packet = releaseExample({ review: "matched", build: "squash" });
    change(packet);
    assert.equal(assessRelease(packet).supported, false, String(change));
  }
});

test("strict inputs exclude raw reports, extra fields and placeholders", () => {
  for (const change of [
    p => p.mode = "fixture", p => p.waiver = true, p => delete p.deployment,
    p => p.reviews[0].body = "private", p => p.candidate = "0".repeat(40),
    p => p.build.sha256 = "short", p => p.author = "UNKNOWN",
    p => p.reviews[0].reviewer = p.authority.eligible[0] = "redacted",
    p => p.build.at = "2026-02-29T03:05:00Z", p => p.author = "name\n",
    p => p.reviews = Array(51).fill(p.reviews[0]),
  ]) {
    const packet = good();
    change(packet);
    assert.throws(() => assessRelease(packet), /release-v1/);
  }
  assert.throws(() => releaseExample({ build: "guess" }));
});

test("the local CLI isolates exports and rejects malformed, duplicate and oversized input", t => {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), "release-check-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL("../scripts/review-release.mjs", import.meta.url));
  const input = join(dir, "case.json"), dest = join(dir, "work");
  const packet = good();
  packet.author = "SENSITIVE-TOKEN";
  const run = (...args) => {
    const r = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
    assert.doesNotMatch(r.stdout + r.stderr, /SENSITIVE-TOKEN/);
    return r;
  };
  const raw = JSON.stringify(packet, null, 2);
  for (const invalid of [raw.slice(0, -1), raw.replace("{", '{"schema":"other",'), raw + " ".repeat(65536)]) {
    writeFileSync(input, invalid);
    assert.equal(run(input, dest).status, 1);
  }
  writeFileSync(input, raw);
  const link = join(dir, "link");
  symlinkSync(input, link);
  assert.equal(run(link, dest).status, 1);
  assert.equal(run(input, dest).status, 0);
  assert.equal(run(input, dest).status, 1);
  const draft = join(dest, "customer-draft.txt");
  const confirmation = readFileSync(draft, "utf8").trim();
  assert.equal(confirmation, assessRelease(packet).customer);
  assert.match(confirmation, /file listed in the delivery record/);
  assert.match(confirmation, /do not establish which file reached you/);
  assert.doesNotMatch(confirmation, /file you received/);
  assert(readFileSync(join(dest, "internal.txt"), "utf8").includes("PR-42"));
  assert.equal(statSync(dest).mode & 0o077, 0);
  assert.equal(statSync(draft).mode & 0o077, 0);
  writeFileSync(input, run("--example").stdout);
  assert.equal(run(input, join(dir, "incomplete")).status, 2);
});

test("a later matching build and deployment can conflict with the earlier confirmation", () => {
  const earlier = good();
  const revised = releaseExample({ review: "matched", deployment: "changed" });
  revised.build.sha256 = revised.deployment.sha256;
  assert.equal(assessRelease(revised).supported, true);
  const result = compareRelease(earlier, revised);
  assert.equal(result.supported, false);
  assert.equal(result.followUp, true);
  assert.deepEqual(result.checks.map(c => c.status), ["matched", "matched", "matched", "conflict"]);
  assert.match(result.customer, /^If you received confirmation/);
  assert.match(result.internal, /Artifact continuity · conflict/);
  for (const packet of [earlier, revised]) {
    assert(result.internal.includes(packet.deployment.sha256));
    assert(!result.customer.includes(packet.deployment.sha256));
  }
});

test("the comparison preserves missing and conflicting findings and rejects unrelated packets", () => {
  for (const build of ["direct", "squash"]) {
    const earlier = releaseExample({ review: "matched", build });
    assert.equal(compareRelease(earlier, good()).followUp, false);
    for (const deployment of ["missing", "changed"]) {
      const current = releaseExample({ review: "matched", deployment });
      const result = compareRelease(earlier, current);
      assert.equal(result.followUp, true);
      assert.equal(result.checks[3].status, deployment === "missing" ? "missing" : "conflict");
      assert.match(result.action, /If a confirmation went out/);
      assert.doesNotMatch(result.customer, /R-1|REL-204|cedarline|PR-42|Alice|Bob|Dana|[a-f0-9]{40}/);
    }
    const gaps = compareRelease(earlier, releaseExample({ build: "unmapped", deployment: "missing" }));
    assert.deepEqual(gaps.checks.map(c => c.status), ["conflict", "missing", "missing", "missing"]);
  }
  assert.throws(() => compareRelease(releaseExample(), good()), /earlier/);
  for (const field of ["repository", "release", "environment", "pr", "candidate", "author"]) {
    const revised = { ...good(), [field]: field === "candidate" ? "a".repeat(40) : "other" };
    assert.throws(() => compareRelease(good(), revised), /scope/);
  }
});

test("offline comparisons check both private inputs before writing any draft", t => {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), "comparison-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL("../scripts/review-release.mjs", import.meta.url));
  const run = (...args) => {
    const r = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
    assert.doesNotMatch(r.stdout + r.stderr, /PRIVATE-ID/);
    return r;
  };
  const a = join(dir, "a.json"), b = join(dir, "b.json"), output = join(dir, "drafts");
  const packet = JSON.parse(run("--example-supported").stdout);
  packet.author = "PRIVATE-ID";
  const raw = JSON.stringify(packet);
  writeFileSync(b, raw);
  const alias = join(dir, "alias");
  symlinkSync(b, alias);
  assert.equal(run("--compare", alias, b, output).status, 1);
  for (const bad of [raw.replace("{", '{"author":"private",'), raw + " ".repeat(65536),
    JSON.stringify(releaseExample()), JSON.stringify({ ...good(), author: "other" })]) {
    writeFileSync(a, bad);
    assert.equal(run("--compare", a, b, output).status, 1);
    assert(!existsSync(output));
  }
  writeFileSync(a, raw);
  assert.equal(run("--compare", a, b, join(dir, "control")).status, 0);
  const retained = readFileSync(join(dir, "control", "customer-draft.txt"), "utf8");
  assert.match(retained, /do not establish which file reached you/);
  assert.doesNotMatch(retained, /file you received/);
  writeFileSync(b, JSON.stringify({ ...packet, deployment: null }));
  assert.equal(run("--compare", a, b, output).status, 2);
  for (const prior of ["sent", "unsent", "unknown", "invalid"]) {
    const dest = join(dir, prior);
    const review = run("--compare", "--prior-reply", prior, a, b, dest);
    if (prior === "invalid") {
      assert.equal(review.status, 1);
      assert(!existsSync(dest));
      continue;
    }
    assert.equal(review.status, 2);
    const expected = compareRelease(packet, { ...packet, deployment: null }, prior);
    assert.equal(readFileSync(join(dest, "customer-draft.txt"), "utf8").trim(), expected.customer);
    assert.equal(review.stdout.trim(), expected.action);
  }
  const work = readFileSync(join(output, "internal.txt"), "utf8");
  for (const path of [a, b]) assert(work.includes(createHash("sha256").update(readFileSync(path)).digest("hex")));
  const reply = readFileSync(join(output, "customer-draft.txt"), "utf8");
  assert.match(reply, /^If you received confirmation/);
  assert.doesNotMatch(reply, /PRIVATE-ID|[a-f0-9]{40}/);
  assert.equal(run("--compare", a, b, output).status, 1);
});

test("reply history changes the draft and handoff without clearing a missing record", () => {
  const latest = releaseExample({review: "matched", deployment: "missing"});
  for (const [prior, disposition, wording] of [
    ["sent", "correct", /^Please set aside/],
    ["unsent", "hold", /^We are still checking/],
    ["unknown", "verify", /^If you received/],
  ]) {
    const reply = compareRelease(good(), latest, prior);
    assert.equal(reply.disposition, disposition);
    assert.equal(reply.supported, false);
    assert.match(reply.customer, wording);
    assert.doesNotMatch(reply.customer, /REL-204|cedarline|PR-42|Alice|Bob|Dana|[a-f0-9]{40}/);
    assert(reply.internal.includes("Earlier reply (operator supplied) · " + prior));
    const retained = compareRelease(good(), good(), prior);
    assert.equal(retained.disposition, "retain");
    assert.equal(retained.customer, assessRelease(good()).customer);
  }
  for (const invalid of [null, "", "SENT", "toString"]) {
    assert.throws(() => compareRelease(good(), latest, invalid), /Invalid prior/);
  }
});
