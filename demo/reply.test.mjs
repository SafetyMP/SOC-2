import { test } from "node:test";
import { strict as assert } from "node:assert";
import { releaseTrace, compareCall, reviewQueue, customerCase, expansionDecision, followUps, nextDecision, outcome, replyThread, reportedRoutes, technicalEvidence } from "./reply.mjs";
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
      const trace = releaseTrace(data);
      assert(markup.includes(trace));
      assert.doesNotMatch(markup.replace(trace, ""), /href=|location[.]/);
      assert.doesNotMatch(trace, /location[.]|data-save|download|onclick/);
      assert(trace.includes("→ supported: " + data.result.supported + " · disposition: " + data.result.disposition));
      assert(trace.includes("assessRelease(current).supported = " + data.latest.supported));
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


test("Eastbank compares a paper trial with changing both depots, separately from approval", () => {
  const ready = customerCase('same','sent');
  const decision = (plan, north, south) => expansionDecision(ready, 'retain', {device:'2', north, south}, plan);
  assert.equal(decision('south','trial','unknown').verdict, 'wait');
  assert.equal(decision('north','trial','unknown').verdict, 'north');
  assert.match(decision('north','trial','unknown').note, /Paper still directs drivers/);
  assert.match(decision('both','tested','trial').note, /South still needs/);
  assert.match(decision('wait','tested','tested').note, /copying stops/);
  assert.equal(decision('both','tested','tested').verdict, 'both');
  assert.throws(() => decision('undefined','tested','tested'), /Unknown expansion plan/);
});

test("no dispatch proposal can override unresolved supplier evidence or missing site checks", () => {
  for (const record of ['same','revised','missing'])
  for (const prior of ['sent','unsent','unknown'])
  for (const action of ['retain','correct','verify','hold',undefined])
  for (const device of ['unknown','2','3'])
  for (const north of ['unknown','trial','tested'])
  for (const south of ['unknown','trial','tested']) {
    const data = customerCase(record,prior);
    const reports = {device,north,south};
    const confirmed = record === 'same' && action === 'retain' && device === '2';
    for (const plan of ['wait','north','south','both']) {
      const ready = plan === 'both' ? north === 'tested' && south === 'tested' : ['tested','trial'].includes(reports[plan]);
      assert.equal(expansionDecision(data,action,reports,plan).verdict, confirmed && ready ? plan : 'wait');
    }
  }
  const changed = customerCase('same','sent',{review:'duplicate'});
  const reports = { device:'2',north:'tested',south:'tested' };
  assert.equal(expansionDecision(changed,'retain',reports,'both').verdict,'wait');
  assert.match(outcome(changed,'same','stand'), /SafetyMP\/SafetyMP\/blob\/main\/docs\/lessons\/soc[.]md" target="_blank" rel="noopener noreferrer"/);
});

test("the review plan finds missed replies and unnecessary effort independently", () => {
  const selected = customerCase('revised', 'sent');
  const reuse = reviewQueue(selected, 'reuse', 3);
  assert.deepEqual(reuse.rows.map(row => row.disposition), ['correct', 'retain', 'hold']);
  assert.deepEqual([reuse.full, reuse.missed, reuse.extra, reuse.total], [0,2,0,0]);
  const repeat = reviewQueue(selected, 'all', 8);
  assert.deepEqual([repeat.full, repeat.missed, repeat.extra, repeat.total], [3,0,1,45]);
  for (const [minutes, expected] of [[3,39],[5,45],[8,54]]) {
    const compare = reviewQueue(selected, 'compare', minutes);
    assert.deepEqual([compare.full, compare.missed, compare.extra, compare.total], [2,0,0,expected]);
    assert.equal(compare.manual, 45);
  }
  assert.throws(() => reviewQueue(selected, 'all', -1));
  assert.throws(() => reviewQueue(selected, 'other', 3));
});

test("record repairs change the review list without masking a second customer's issue", () => {
  const repaired = customerCase('same','sent');
  const compared = reviewQueue(repaired, 'compare', 8);
  assert.equal(compared.total, 39);
  assert.deepEqual(compared.rows.map(r=>r.reopen), [false,false,true]);
  assert.equal(reviewQueue(repaired,'reuse',8).missed, 1);
  assert.equal(reviewQueue(repaired,'all',8).extra, 2);
  for (const history of ['sent','unsent','unknown']) {
    const disputed = customerCase('same',history,{review:'duplicate'});
    const plan = reviewQueue(disputed,'compare',8);
    assert.equal(plan.total,54);
    assert.equal(plan.rows[0].disposition,{sent:'correct',unsent:'hold',unknown:'verify'}[history]);
    assert.match(compareCall(disputed,'reuse','reopen'),/caught an issue/);
    assert.match(compareCall(disputed,'compare','stand'),/skip a necessary check/);
  }
  assert.match(compareCall(repaired,'all','stand'),/avoided repeating/);
  assert.match(compareCall(repaired,'compare','reopen'),/added a review/);
  assert.match(compareCall(repaired,'compare','stand'),/follows that plan/);
});


test("the developer trace links only to fixed GitHub sources, independent of packet contents", () => {
  const expected = [
    "", "demo/reply.mjs", "demo/release.mjs", "scripts/review-release.mjs",
    "demo/release.test.mjs", "demo/reply.test.mjs", "lean/ReleaseEvidence.lean", "scripts/assess_github.py",
  ].map(path => "https://github.com/SafetyMP/SOC-2" + (path ? "/blob/main/" + path : ""));
  for (const prior of ["sent", "unsent", "unknown"]) {
    const data = customerCase("revised", prior);
    const trace = releaseTrace(data);
    const links = [...trace.matchAll(/<a href="([^"]+)" target="_blank" rel="noopener noreferrer" aria-label="[^"]+opens GitHub in a new tab[^"]*">/g)];
    assert.deepEqual(links.map(match => match[1]), expected);
    assert.equal(trace.match(/href=/g).length, links.length);
    assert(trace.includes('compareRelease(earlier, current, "' + prior + '")'));
    assert(trace.includes("assessRelease(current).supported = true"));
    assert(trace.includes("→ supported: false"));
    assert(!trace.includes(data.current.build.sha256));
    assert(!trace.includes(data.result.customer));
  }
});
