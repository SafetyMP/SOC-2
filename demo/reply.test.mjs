import { test } from "node:test";
import { strict as assert } from "node:assert";
import { customerCase, evidenceQuery, reportedRoutes } from "./reply.mjs";
import { replyState } from "./release-panel.mjs";
import { compareRelease, releaseExample } from "./release.mjs";

test("two individually supported accounts can require a customer correction", () => {
  const revised = customerCase("revised", "sent");
  assert.equal(revised.latest.supported, true);
  assert.equal(revised.result.disposition, "correct");
  assert.equal(customerCase("same", "sent").result.disposition, "retain");
  const missing = customerCase("missing", "unsent");
  assert.equal(missing.latest.supported, false);
  assert.equal(missing.result.disposition, "hold");
  assert.throws(() => customerCase("other", "sent"));
});

test("opening the evidence lab preserves the case, prior reply, and draft", () => {
  for (const record of ["revised", "same", "missing"]) {
    for (const state of ["sent", "unsent", "unknown"]) {
      const data = customerCase(record, state);
      const query = evidenceQuery(record, data.priorReply);
      const packet = releaseExample({
        review: query.get("release-review"), deployment: query.get("release-deployment"),
      });
      if (query.get("release-rebuilt") === "yes") packet.build.sha256 = packet.deployment.sha256;
      assert.equal(query.get("release-compare"), "prior");
      assert.equal(replyState(query), state);
      assert.deepEqual(compareRelease(data.earlier, packet, replyState(query)), data.result);
    }
  }
  for (const input of ["", "release-reply=garbage", "release-reply=sent&release-reply=unsent"]) {
    assert.equal(replyState(new URLSearchParams(input)), "unknown");
  }
});

test("business view names only known routes and distinguishes approval from delivery", () => {
  const { earlier, current } = customerCase("revised", "sent");
  assert.deepEqual(reportedRoutes(earlier), { approved: "Route 2", delivered: "Route 2" });
  assert.deepEqual(reportedRoutes(current), { approved: "Route 3", delivered: "Route 3" });
  assert.deepEqual(reportedRoutes(customerCase("missing", "sent").current),
    { approved: "Route 2", delivered: "Unknown" });
  assert.equal(reportedRoutes(releaseExample()).approved, "Unknown");
  current.deployment.sha256 = "a".repeat(64);
  assert.equal(reportedRoutes(current).delivered, "Unknown");
});
