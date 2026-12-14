import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { assessRelease, compareRelease, releaseExample } from "../demo/release.mjs";

const seen = new Set();
for (const line of readFileSync(0, "utf8").trim().split("\n")) {
  const [review, build, deployment, expected, retain, sent, unsent, unknown] = line.split(" ");
  const revised = deployment === "revised";
  const packet = releaseExample({ review, build, deployment: revised ? "changed" : deployment });
  if (revised) packet.build.sha256 = packet.deployment.sha256;
  assert.equal(String(assessRelease(packet).supported), expected, line);
  for (const origin of ["direct", "squash"]) {
    const previous = releaseExample({ review: "matched", build: origin });
    const comparison = compareRelease(previous, packet);
    assert.equal(String(comparison.supported), retain, line);
    assert.equal(comparison.followUp, retain === "false", line);
    for (const [state, disposition] of Object.entries({ sent, unsent, unknown })) {
      const routed = compareRelease(previous, packet, state);
      assert.equal(routed.supported, comparison.supported, line);
      assert.equal(routed.disposition, disposition, line);
    }
  }
  seen.add([review, build, deployment].join("/"));
}
assert.equal(seen.size, 48);
console.log("Release evidence model matched 48 examples and 96 same-release comparisons across three reply states.");
