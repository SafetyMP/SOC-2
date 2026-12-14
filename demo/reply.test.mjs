import { test } from "node:test";
import { strict as assert } from "node:assert";
import { customerCase, outcome, replyThread, reportedRoutes, technicalEvidence } from "./reply.mjs";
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

// Existing URLs that include the earlier reply state remain valid bookmarks.
function legacyBookmark(record, priorReply) {
  const query = new URLSearchParams({
    'release-reply': priorReply, 'release-review': 'matched', 'release-compare': 'prior',
    'release-deployment': record === 'revised' ? 'changed' : record,
  });
  if (record === 'revised') query.set('release-rebuilt', 'yes');
  return query;
}

test("earlier technical bookmarks reproduce the case, prior reply, and draft", () => {
  for (const record of ["revised", "same", "missing"]) {
    for (const state of ["sent", "unsent", "unknown"]) {
      const data = customerCase(record, state);
      const query = legacyBookmark(record, data.priorReply);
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

test("technical checks stay in the thread and reflect the exact current result", () => {
  for (const record of ["revised", "same", "missing"]) {
    for (const state of ["sent", "unsent", "unknown"]) {
      const data = customerCase(record, state);
      const markup = technicalEvidence(data);
      assert.match(markup, /<details id="reply-evidence">/);
      assert.doesNotMatch(markup, /href=|location[.]/);
      for (const check of data.result.checks) assert(markup.includes(check.label + " · " + check.status));
      assert(markup.includes(data.result.internal));
      assert(!markup.includes(data.result.customer));
    }
  }
});

test("standing by yesterday’s sent reply confirms the listed file only", () => {
  const thread = replyThread();
  assert.match(thread, /Did two people approve the route file listed in your delivery record[?]/);
  assert.match(thread, /Yes, two people approved the route file listed in our delivery record[.]/);
  assert.doesNotMatch(thread, /route (our drivers|you) received/);

  const html = outcome(customerCase("same", "sent"), "same", "stand");
  assert.match(html, /Your choice fits the records/);
  assert.match(html, /The listed file has two approvals[.]/);
  assert.match(html, /Eastbank still needs to check what its drivers received/);
  assert.match(html, /do not establish which file reached you/);
});

test("neither action nor sent status can turn delivery records into proof of receipt", () => {
  for (const record of ["same", "missing", "revised"]) {
    for (const prior of ["sent", "unsent", "unknown"]) {
      const data = customerCase(record, prior);
      for (const choice of ["stand", "reopen"]) {
        const html = outcome(data, record, choice);
        assert.equal(html.includes("The listed file has two approvals."), record === "same");
        assert.doesNotMatch(html, /The confirmation holds|approved the (file|route) you received/);
        assert.match(data.result.customer, /file listed in the delivery record/);
        assert(html.includes(data.result.customer));
      }
    }
  }
});
