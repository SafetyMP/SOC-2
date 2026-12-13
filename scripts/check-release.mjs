import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { assessRelease, releaseExample } from "../demo/release.mjs";

const seen = new Set();
for (const line of readFileSync(0, "utf8").trim().split("\n")) {
  const [review, build, deployment, expected] = line.split(" ");
  const result = assessRelease(releaseExample({ review, build, deployment }));
  assert.equal(String(result.supported), expected, line);
  seen.add([review, build, deployment].join("/"));
}
assert.equal(seen.size, 36);
console.log("Release evidence model matched all 36 browser examples.");
