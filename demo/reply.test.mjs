import { test } from "node:test";
import { strict as assert } from "node:assert";
import { customerCase, followUps, nextDecision, outcome, replyThread, reportedRoutes, technicalEvidence } from "./reply.mjs";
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
      assert.doesNotMatch(markup, /<pre>|download|data-save/);
      assert(markup.includes('Earlier reply ' + state));
      for (const packet of [data.earlier, data.current]) {
        for (const entry of packet.reviews) assert(markup.includes(entry.reference));
        assert(markup.includes(packet.build.sha256));
        if (packet.deployment) assert(markup.includes(packet.deployment.sha256));
      }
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
  assert.match(html, /You can confirm the recorded approvals/);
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

test("one changed fact can overturn the draft without changing other evidence", () => {
  const edits = { review:'duplicate', build:'squash', made:'2', listed:'2' };
  const read = () => customerCase("same", "sent", edits);
  assert.match(followUps(read())[0].reason, /Alice appears twice/);
  edits.review = 'stale';
  assert.match(technicalEvidence(read()), /Bob .R-2, revision aaaaaaaaaa/);
  edits.review = 'matched';
  assert.equal(read().result.supported, true);
  edits.build = 'unmapped';
  assert.equal(read().result.checks[1].status, 'missing');
  edits.build = 'squash';
  assert.equal(read().result.supported, true);
  edits.listed = '3';
  assert.deepEqual(read().result.checks.map(c=>c.status), ['matched','matched','conflict','conflict']);
  edits.made = '3';
  assert.equal(read().latest.supported, true);
  assert.equal(read().result.disposition, 'correct');
  assert.match(nextDecision(read().result,'hold'), /uncorrected/);
  assert.equal(customerCase("same", "unsent", edits).result.disposition, 'hold');
  assert.equal(customerCase("same", "unknown", edits).result.disposition, 'verify');
});

test("all 270 proof and correspondence states route the unresolved issues and protect the draft", () => {
  let count = 0;
  for (const review of ['matched','duplicate','stale','self','missing'])
  for (const build of ['direct','squash','unmapped'])
  for (const made of ['2','3'])
  for (const listed of ['2','3','none'])
  for (const prior of ['sent','unsent','unknown']) {
    const data = customerCase('same', prior, {review, build, made, listed});
    const supported = review === 'matched' && build !== 'unmapped' && made === '2' && listed === '2';
    assert.equal(data.result.supported, supported);
    assert.equal(data.result.disposition, supported ? 'retain' : {sent:'correct',unsent:'hold',unknown:'verify'}[prior]);
    assert.doesNotMatch(data.result.customer, /Alice|Bob|Dana|R-1|REL-204|SHA-256|file you received/);
    const issues = followUps(data);
    assert.equal(issues.length === 0, supported);
    for (const issue of issues) {
      const after = customerCase('same', prior, {...data.fields,...issue.update});
      assert(!followUps(after).some(next=>next.label === issue.label));
      assert.equal(after.priorReply, prior);
    }
    count++;
  }
  assert.equal(count, 270);
});
