import { assessRelease, compareRelease, releaseExample } from './release.mjs';
import { escapeHTML as h, projectLink } from './model.mjs';

// These are alternative accounts of a single delivery, not successive deployments.
const presets = {
  revised: { made: '3', listed: '3' },
  same: { made: '2', listed: '2' },
  missing: { made: '2', listed: 'none' },
};

export function customerCase(record, priorReply, edits = {}) {
  if (!Object.hasOwn(presets, record)) throw Error('Unknown case.');
  const fields = { review:'matched', build:'direct', ...presets[record], ...edits };
  const { review, build, made, listed } = fields;
  if (!['2', '3'].includes(made) || !['2', '3', 'none'].includes(listed)) throw Error('Unknown route.');
  const earlier = releaseExample({ review: 'matched' });
  const current = releaseExample({
    review: review === 'duplicate' ? 'matched' : review, build,
    deployment: listed === 'none' ? 'missing' : listed === '3' ? 'changed' : 'same',
  });
  if (review === 'duplicate') current.reviews[1].reviewer = current.reviews[0].reviewer;
  if (made === '3') current.build.sha256 = releaseExample({ deployment:'changed' }).deployment.sha256;
  return {
    earlier, current, priorReply, fields, latest: assessRelease(current),
    result: compareRelease(earlier, current, priorReply),
  };
}

// Two fixed examples alongside the editable Eastbank thread. Compare each
// delivery with its own record. A customer cannot borrow another's approvals.
function companion(release, deployment, priorReply) {
  const earlier = releaseExample({ review:'matched' });
  const current = releaseExample({ review:'matched', deployment });
  for (const packet of [earlier, current]) {
    packet.release = packet.build.release = release;
    if (packet.deployment) packet.deployment.release = release;
  }
  return compareRelease(earlier, current, priorReply);
}

const brook = companion('REL-205', 'same', 'sent');
const field = companion('REL-206', 'missing', 'unsent');
const methods = { reuse:'Reuse every answer', all:'Reopen all three', compare:'Compare records first' };

function wouldReopen(method, result) {
  return method === 'all' || (method === 'compare' && result.followUp);
}

export function reviewQueue(eastbank, method, minutes) {
  if (!Object.hasOwn(methods, method) || ![3,5,8].includes(minutes)) throw Error('Unknown review plan.');
  const rows = [
    ['Eastbank', eastbank.result],
    ['Brook Foods', brook],
    ['Field Market', field],
  ].map(([customer, result]) => ({
    customer, disposition:result.disposition,
    reopen: wouldReopen(method, result),
  }));
  const full = rows.filter(r => r.reopen).length;
  const missed = rows.filter(r => !r.reopen && r.disposition !== 'retain').length;
  const extra = rows.filter(r => r.reopen && r.disposition === 'retain').length;
  const prep = method === 'compare' ? minutes * rows.length : 0;
  return { rows, full, missed, extra, prep, total:prep + 15 * full, manual:15 * rows.length };
}

function reviewDesk() {
  return `<section class="review-desk" aria-labelledby="queue-title">
    <p class="mail-folder">Cedarline · Thursday, 8:30 AM</p>
    <h1 id="queue-title">Which customers need a new answer?</h1>
    <p>You’re Priya at Cedarline, a routing software company. Your team prepared replies confirming two people approved each customer’s route file. Now you have newer records for three deliveries.</p>
    <p>A customer could rely on the wrong file. Starting every review over could keep other customers waiting.</p>
    <h2 tabindex="-1" id="queue-choice">How will you review the inbox?</h2>
    <div class="method-choices" role="group" aria-label="Review method">
      ${Object.entries(methods).map(([key,label]) => `<button data-method="${key}" aria-pressed="false">${label}</button>`).join('')}
    </div>
    <p class="queue-role">SOC-2 compares each promise with the latest records. Priya decides who needs a correction.</p>
    <div id="queue-summary" aria-live="polite"></div>
    <label id="prep-time" hidden>Minutes to gather and compare each pair
      <select id="prep-minutes">
        <option value="3">3 · Filed together</option>
        <option value="5">5 · Two folders</option>
        <option value="8">8 · Chase by email</option>
      </select>
    </label>
    <button type="button" id="mail-jump" aria-controls="thread-title">Open Eastbank’s email →</button>
  </section>`;
}

export function compareCall(selected, method, choice) {
  const reopen = wouldReopen(method, selected.result);
  const heading = reopen ? 'Your plan reopens Eastbank’s reply.' : 'Your plan leaves Eastbank’s reply alone.';
  const extra = reopen && selected.result.supported;
  const missed = !reopen && !selected.result.supported;
  if (choice === 'reopen' && missed) return heading + ' You caught an issue the plan missed.';
  if (choice === 'stand' && extra) return heading + ' You avoided repeating a review.';
  if (choice === 'stand' && reopen) return heading + ' Your override would skip a necessary check.';
  if (choice === 'reopen' && !reopen) return heading + ' You added a review the evidence did not require.';
  return heading + ' Your decision follows that plan.';
}

function mountQueue(main) {
  const summary = main.querySelector('#queue-summary');
  const prep = main.querySelector('#prep-minutes');
  const choices = main.querySelectorAll('[data-method]');
  let selected, method;
  function render() {
    for (const b of choices) b.setAttribute('aria-pressed', b.dataset.method === method);
    main.querySelector('#prep-time').hidden = method !== 'compare';
    const call = main.querySelector('#plan-impact');
    if (call) {
      call.textContent = method
        ? compareCall(selected, method, call.dataset.choice)
        : 'Try the same decision across all three customer replies. Which other customers would wait?';
    }
    if (!method) {
      summary.replaceChildren();
      return;
    }
    const { rows, full, missed, extra, total, manual, prep:cost } = reviewQueue(selected, method, Number(prep.value));
    const effects = {
      retain:['Answer still supported.', 'Repeat review of a supported reply.'],
      correct:['Missed correction to a sent reply.', 'Review a correction to the sent reply.'],
      hold:['Unsupported draft could go out.', 'Hold the draft and check the evidence.'],
      verify:['Possible correction missed.', 'Check whether the reply went out.'],
    };
    const advice = total > manual ? 'File the records together before trying this approach.'
      : total === manual ? 'Can your team spend less time finding records?'
      : prep.value === '8' ? 'Only one reply needs a full review, even with a long search for records.'
      : 'Would it still help if you had to chase records by email?';
    const delta = Math.abs(manual - total);
    const balance = total === manual ? 'Same time as reopening all three.' :
      `${delta} min ${total < manual ? 'less' : 'more'} than reopening all three.`;
    summary.innerHTML = `
      <p class="queue-replay">If you followed this plan on all three</p>
      <dl>
        <div><dt>Missed issues</dt><dd>${missed}</dd></div>
        <div><dt>Needless reviews</dt><dd>${extra}</dd></div>
      </dl>
      <ul>${rows.map(row => `<li><strong>${row.customer}</strong> · ${effects[row.disposition][Number(row.reopen)]}</li>`).join('')}</ul>
      <p><strong>${total} min estimated</strong> · ${full} full ${full === 1 ? 'review' : 'reviews'} at 15 min each${method === 'compare' ? ' + ' + cost + ' min for three comparisons' : ''}.</p>
      <p>${method === 'compare' ? balance + ' ' + advice :
        method === 'reuse' ? 'No review time, but Field Market’s draft lacks a delivery record.' : 'Priya spends another 15 minutes on Brook Foods even though its records agree.'}</p>
      <details class="queue-math">
        <summary>Why these replies and times?</summary>
        <p>Assume 15 minutes to repeat a full review. SOC-2 compares the old and new records for each customer. Priya then reopens only the replies the records no longer support.</p>
        <p>Brook Foods has two matching records. Field Market’s latest record names no file. Change Eastbank’s details to test your plan again.</p>
        <p>These times are fictional. Add the cost of writing replies and resolving issues before budgeting.</p>
      </details>`;
  }
  for (const b of choices) b.onclick = () => { method = b.dataset.method; render(); };
  prep.onchange = render;
  return data => { selected = data; render(); };
}

const depots = `<svg class="depot-stamp" aria-hidden="true" viewBox="0 0 390 114">
  <g stroke="currentColor" opacity=".27">
    <path d="M0 92H40L108 24H175L190 39H264L300 3H390M0 7H50L100 57V114M0 67H230L277 114M207 0V114M333 0V114M245 0L296 51H390"/>
  </g>
  <path d="M34 55H91L126 90H197L258 29H328" stroke="#ffcc60" stroke-dasharray="6 6" stroke-width="3"/>
  <circle cx="34" cy="55" r="6" fill="#ffcc60"/>
  <g stroke="#ffcc60" stroke-width="2" fill="#16334c">
    <path d="M176 91V68L196 54L216 68V91ZM184 91V74H208V91M184 81H208"/>
    <path d="M308 65V42L328 28L348 42V65ZM316 65V48H340V65M316 55H340"/>
  </g>
</svg>`;

// Only the two known exercise files have a route name. A record describes
// what its author claims, not which file the customer actually received.
const routes = new Map([
  [releaseExample().build.sha256, 'Route 2'],
  [releaseExample({ deployment: 'changed' }).deployment.sha256, 'Route 3'],
]);

export function reportedRoutes(packet) {
  const approved = assessRelease(packet).checks.slice(0, 2).every(check => check.status === 'matched');
  return {
    approved: (approved && routes.get(packet.build?.sha256)) || 'Unknown',
    delivered: routes.get(packet.deployment?.sha256) || 'Unknown',
  };
}

function recordRow(label, packet) {
  const { approved, delivered } = reportedRoutes(packet);
  return `<tr><th scope="row">${label}</th><td>${approved}</td><td><b>${delivered}</b></td></tr>`;
}

// One new fact at a time. Every hypothetical response goes through compareRelease.
export function followUps({ fields, result }) {
  const issues = [];
  const { review, made, listed } = fields;
  if (result.checks[0].status !== 'matched') {
    const reason = {
      duplicate: 'Alice appears twice. That still counts as one person.',
      self: 'Dana wrote this update and cannot review her own work.',
      missing: 'Only Alice’s review is on file.',
      stale: 'Bob approved an earlier version.',
    }[review];
    issues.push({ owner:'Review lead', reason, label:'Find Bob’s independent approval',
      update:{ review:'matched' }, reply:'The review lead found Bob’s approval for this exact version before the file was made.' });
  }
  if (result.checks[1].status !== 'matched') {
    issues.push({ owner:'Software team', reason:'The team combined changes without showing how the final version relates to the one reviewed.',
      label:'Recover the link to the reviewed version', update:{ build:'squash' },
      reply:'The software team supplied a verified link from the reviewed changes to the combined version.' });
  }
  if (result.checks[2].status !== 'matched') {
    issues.push({ owner:'Delivery manager', reason:listed === 'none'
      ? 'Today’s record does not list a file for delivery.'
      : `Only one character differs. The team made Route ${made}, but the delivery record lists Route ${listed}.`,
      label:'Check the original delivery log', update:{ listed:made },
      reply:`The manager found a log listing Route ${made}. Check it against yesterday’s record too.` });
  }
  if (result.checks[3].status === 'conflict' && made === listed) {
    issues.push({ owner:'Delivery manager', reason:'Yesterday’s record lists Route 2. Today’s lists Route 3. Each file matches its own record, but the two accounts disagree.',
      label:'Trace the conflicting files', update:{ made:'2', listed:'2' },
      reply:'The manager traced Route 3 to a different order. The corrected records for this order both identify Route 2.' });
  }
  return issues;
}

// Reuse the active result. Loading source never requires exporting either packet.
export function releaseTrace({ priorReply, latest, result }) {
  return `<section class="release-trace" aria-label="Release implementation">
    <div class="trace-head"><strong>Trace this call</strong>${projectLink()}</div>
    <p class="trace-readout"><code>assessRelease(current).supported = ${latest.supported}</code>
      <code>compareRelease(earlier, current, "${h(priorReply)}")</code>
      <code>→ supported: ${result.supported} · disposition: ${h(result.disposition)}</code></p>
    <p>${projectLink('demo/reply.mjs', 'demo/reply.mjs · customerCase')} builds two synthetic packets.
      ${projectLink('demo/release.mjs', 'demo/release.mjs · compareRelease')} checks approvals, build lineage and deployed bytes. Even a valid packet fails comparison if the deployment digest changed. Reply history routes follow-up only.</p>
    <p>${projectLink('scripts/review-release.mjs', 'scripts/review-release.mjs · --compare')} runs the same code offline. Authenticate inputs separately. Neither path proves receipt.</p>
    <div class="trace-links">${projectLink('demo/release.test.mjs', 'release.test.mjs · digest conflict')}
      ${projectLink('demo/reply.test.mjs', 'reply.test.mjs · 270 input states')}
      ${projectLink('lean/ReleaseEvidence.lean', 'ReleaseEvidence.lean · finite model')}</div>
    <p>Separate workflow · ${projectLink('scripts/assess_github.py', 'scripts/assess_github.py')} checks three live repository settings. This exercise never calls GitHub.</p>
  </section>`;
}

function proofControls() {
  return `<details id="inspect-proof">
    <summary>Technical · Inspect and change the evidence</summary>
    <p>Alice reviewed this update. Change one detail below to see which part of the answer depends on it.</p>
    <div class="proof-fields">
      <label>Second approval
        <select id="proof-review">
          <option value="matched">Bob · independent review</option>
          <option value="duplicate">Alice listed twice</option>
          <option value="stale">Bob · earlier version</option>
          <option value="self">Dana · wrote the update</option>
          <option value="missing">No second approval</option>
        </select>
      </label>
      <label>Version used to make the file
        <select id="proof-build">
          <option value="direct">Reviewed version</option>
          <option value="unmapped">Combined · link missing</option>
          <option value="squash">Combined · link verified</option>
        </select>
      </label>
      <label>Instructions in the file
        <select id="proof-made"><option value="2">Route 2</option><option value="3">Route 3</option></select>
      </label>
      <label>File listed for delivery
        <select id="proof-listed"><option value="2">Route 2</option><option value="3">Route 3</option><option value="none">No listing</option></select>
      </label>
    </div>
    <div id="proof-summary" role="status"></div>
    <button type="button" id="proof-restore">Restore starting evidence</button>
    <button type="button" id="proof-back">Return to Priya’s decision</button>
    <div id="proof-code"></div>
    <nav aria-label="Technical documentation">
      <a href="https://github.com/SafetyMP/SOC-2/blob/main/docs/guides/release-evidence.md" target="_blank" rel="noopener noreferrer">Technical guide to private reviews ↗</a>
    </nav>
  </details>`;
}

function issueRows(issues) {
  return issues.map(issue => `<p><strong>${issue.owner}</strong> · ${issue.reason}</p>`).join('');
}

const titles = {
  retain: 'The listed file has two approvals.',
  correct: 'Prepare a correction.',
  hold: 'Hold the unsent draft.',
  verify: 'Check the sent folder.',
};

// Keep the engineering check attached to the same decision and communication
// history. There is no second evaluation, query string or navigation step.
export function technicalEvidence(selected) {
  const { earlier, current, result, priorReply } = selected;
  return `<details id="reply-evidence">
    <summary>Technical evidence for this reply</summary>
    <p>${h(current.release)} · ${h(current.environment)} · ${h(current.pr)} · Earlier reply ${h(priorReply)}</p>
    <p>Matching file identifiers cannot establish what reached the customer.</p>
    <dl>${result.checks.map(check => `<div>
      <dt>${h(check.label)} · ${h(check.status)}</dt><dd>${h(check.detail)}</dd>
    </div>`).join('')}</dl>
    <button type="button" id="review-inputs">Edit these technical inputs</button>
    ${releaseTrace(selected)}
    <details><summary>Compare source records</summary>
      ${[earlier, current].map((packet,i) => `<section class="proof-source">
        <h4>${i ? 'Today' : 'Yesterday'} · ${h(packet.repository)} · ${h(packet.author)} wrote the change</h4>
        <p>Candidate <code>${h(packet.candidate.slice(0,10))}</code></p>
        <p>Roster ${h(packet.authority.reference)} · ${packet.reviews.map(r => h(r.reviewer) + ' (' + h(r.reference) + ', revision ' + h(r.commit.slice(0,10)) + ', ' + h(r.at.slice(11,16)) + ' UTC)').join(' · ')}</p>
        <p>Combined version link · ${h(packet.build.mapping?.reference ?? (packet.build.commit === packet.candidate ? 'Direct build' : 'Missing'))}</p>
        <p>Build ${h(packet.build.reference)} · SHA-256 <code>${h(packet.build.sha256)}</code></p>
        <p>Delivery ${h(packet.deployment?.reference ?? 'missing')} · SHA-256 <code>${h(packet.deployment?.sha256 ?? 'Unknown')}</code></p>
      </section>`).join('')}
    </details>
  </details>`;
}

const ownerActions = {
  retain: ['Ask Eastbank to check its devices', 'Ask Alex to check which route appears on the drivers’ devices.'],
  hold: ['Hold the draft', 'Priya keeps the unsupported claim out of the customer thread. The team can investigate without withdrawing an unsent draft.'],
  correct: ['Prepare a correction', 'Priya prepares a correction for Alex before Friday’s decision. The internal records stay with Cedarline.'],
  verify: ['Check the sent folder', 'Priya needs the message history before deciding whether Alex needs a correction.'],
};

// Eastbank's fictional operating rules are separate from Cedarline's release checks.
// Each depot reports on Route 2. A displayed route name cannot authenticate a file.
const plans = {
  wait: 'Keep paper at both',
  north: 'Trial North',
  south: 'Trial South',
  both: 'Switch both depots',
};

export function expansionDecision({ result, fields }, action, { device, north, south }, plan) {
  if (!Object.hasOwn(plans, plan)) throw Error('Unknown expansion plan.');
  const waiting = plan === 'wait';
  const blocked = reason => ({
    verdict: 'wait',
    title: waiting ? 'Keep both depots on paper.' : 'Postpone this plan.',
    note: reason + ' Dispatchers still have to copy each stop by hand.',
  });
  if (!result.supported) {
    return blocked({
      correct:'Priya needs to correct the earlier answer and resolve the disputed approval before Alex can rely on it.',
      hold:'Priya needs to hold the unsent draft and resolve the gap in the records before confirming the route.',
      verify:'Priya needs to check her sent folder and resolve the approval question.',
    }[result.disposition]);
  }
  if (action !== 'retain') return blocked('Choose the device check in Priya’s reply above. Alex needs to know which listed route to compare with the one on screen.');
  if (!['2','3'].includes(device)) return blocked('Alex still needs a report from the drivers at the existing depot.');
  if (device !== fields.listed) return blocked('The delivery manager must explain why the drivers see a different route.');
  const ready = state => state === 'trial' || state === 'tested';
  const both = north === 'tested' && south === 'tested';
  const first = ready(north) ? 'North' : ready(south) ? 'South' : '';
  if (!first) return blocked('Neither depot manager has checked Route 2 against the store list.');
  if (waiting) return { verdict:'wait', title:'Paper stays in use.',
    note: both ? 'Both depots have rehearsed the switch. Waiting leaves both teams copying stops. Alex should name the remaining concern before delaying.'
      : first + ' could test Route 2 alongside paper dispatch this week. Waiting delays that comparison.' };
  if (plan === 'both') {
    if (both) return { verdict:'both', title:'Both depots can switch in this exercise.',
      note:'North and South can retire hand-copied dispatch sheets. Each manager checks the first dispatch against the store list and returns to paper if any stop differs.' };
    const missing = north === 'tested' ? 'South still needs' : south === 'tested' ? 'North still needs' : 'Both depots still need';
    return { verdict:'wait', title:'Keep paper in charge.',
      note: missing + ' a successful rehearsal and a paper backup. Try a parallel run at ' + first + ' while the managers finish their checks.' };
  }
  const site = plan === 'north' ? 'North' : 'South';
  const other = plan === 'north' ? 'South' : 'North';
  if (!ready({north,south}[plan])) return blocked(site + ' has no store check. Try ' + other + ' instead.');
  return { verdict:plan, title:'Run a parallel trial at ' + site + '.',
    note:'Paper still directs drivers at both depots. The ' + site + ' manager compares every proposed stop with the dispatch sheet before the next shift.' +
      (both ? ' Repeating a completed rehearsal delays the switch.' : ' A difference keeps that depot on paper.') };
}

function eastbankNote() {
  return `<section class="eastbank-note" aria-label="Eastbank dispatch decision">
    <div class="mail-sender">
      <span class="mail-avatar" aria-hidden="true">A</span>
      <div><strong>Alex · Eastbank operations</strong><p>To North and South depot managers</p></div>
      <span>Friday, 7:00 AM · Simulation</span>
    </div>
    <h3>What does your answer change for Alex?</h3>
    <p>Suppose Priya follows through. As Alex, decide which depots can switch on Monday. Cedarline can check its records. Only Eastbank can ask what drivers actually see.</p>
    <div class="depot-buttons" role="group" aria-label="Existing depot device report">
      <button data-device="unknown">No report</button>
      <button data-device="2">Drivers see Route 2</button>
      <button data-device="3">Drivers see Route 3</button>
    </div>
    <p id="device-response" role="status"></p>
    <p>Before a trial, the manager checks Route 2 against the depot’s store list. A switch also needs a successful trial and paper instructions ready as a backup.</p>
    <div class="proof-fields">
      ${['north','south'].map(site => `<label>${site === 'north' ? 'North' : 'South'} depot
        <select id="depot-${site}">
          <option value="unknown">No check yet</option>
          <option value="trial">Store list checked</option>
          <option value="tested">Trial passed with backup</option>
        </select>
      </label>`).join('')}
    </div>
    <div class="depot-buttons" role="group" aria-label="Propose a plan for Monday">
      ${Object.entries(plans).map(([plan,label]) => `<button data-plan="${plan}">${label}</button>`).join('')}
    </div>
    <div id="depot-decision" role="status"></div>
  </section>`;
}

function mountEastbank(panel, selected, reports) {
  const note = panel.querySelector('.eastbank-note');
  let action;
  let plan;
  function render() {
    for (const b of note.querySelectorAll('[data-device]')) b.setAttribute('aria-pressed', b.dataset.device === reports.device);
    for (const b of note.querySelectorAll('[data-plan]')) b.setAttribute('aria-pressed', b.dataset.plan === plan);
    const message = note.querySelector('#device-response');
    message.textContent = reports.device === 'unknown' ? 'No device report yet.'
      : selected.fields.listed === 'none' ? 'Cedarline has no listed file to compare with this report.'
      : reports.device === selected.fields.listed ? 'The displayed route matches today’s listing. A name on screen cannot prove which file arrived.'
      : 'The displayed route differs from today’s listing. Keep the expansion question open while the delivery manager investigates.';
    const box = note.querySelector('#depot-decision');
    if (!plan) {
      box.textContent = 'Choose Monday’s plan to see what it would change for dispatch.';
      return;
    }
    const decision = expansionDecision(selected, action, reports, plan);
    box.innerHTML = `<strong>${h(decision.title)}</strong><p>${h(decision.note)}</p>`;
  }
  for (const site of ['north','south']) {
    const field = note.querySelector('#depot-' + site);
    field.value = reports[site];
    field.onchange = () => { reports[site] = field.value; render(); };
  }
  for (const b of note.querySelectorAll('[data-device]')) b.onclick = () => { reports.device = b.dataset.device; render(); };
  for (const b of note.querySelectorAll('[data-plan]')) b.onclick = () => { plan = b.dataset.plan; render(); };
  render();
  return choice => { action = choice; render(); };
}

export function outcome(caseData, record, choice) {
  const { result, latest } = caseData;
  const issues = followUps(caseData);
  const supported = result.supported;
  const agreement = (choice === 'stand') === supported;
  const consequence = agreement
    ? (supported ? 'You can confirm the recorded approvals.' : 'You kept an unsupported statement out of the next reply.')
    : (supported ? 'Reopening delays an answer these records already support.' : 'Standing by the answer would give Alex a claim the records cannot support.');
  return `<div class="reply-outcome">
    <p class="reply-note">${consequence} ${latest.supported ? 'Today’s record alone suggests yes.' : 'Today’s record has a gap.'}</p>
    <h2 id="reply-outcome" tabindex="-1">${titles[result.disposition]}</h2>
    <p>${supported ? 'Both records link Alice and Bob’s approvals to Route 2. Eastbank still needs to check what its drivers received before Friday’s decision.' : issues[0].reason}</p>
    <div class="plan-impact"><p id="plan-impact" data-choice="${h(choice)}"></p>
      <button id="compare-again">Revisit your inbox plan ↑</button>
    </div>
    <section aria-label="Customer draft" class="reply-letter">
      <h3>${replyArrow} Draft reply <span>Nothing sent</span></h3>
      <p class="mail-to">To &nbsp; Alex · Eastbank Food Co-op</p>
      <p id="reply-text">${h(result.customer)}</p>
    </section>
    <section class="mail-decision">
      <h3>What should Priya do before Friday?</h3>
      <p>Choose what Priya does with the draft. No message leaves this exercise.</p>
      <div class="reply-actions">${Object.entries(ownerActions).map(([action, [label]]) =>
        `<button data-next="${action}">${label}</button>`).join('')}</div>
      <div id="reply-consequence" aria-live="polite"></div>
    </section>
    <section aria-label="Private next steps" class="mail-private">
      <h3>Keep inside Cedarline</h3>
      ${issues.length ? `<p>Try a possible response from the team. Each new fact needs a fresh decision.</p>
        ${issues.map((issue, index) => `<div class="mail-handoff"><p><strong>${issue.owner}</strong> · ${issue.reason}</p>
          <button data-repair="${index}">${issue.label} →</button></div>`).join('')}`
        : '<p>Have the review lead verify the reviewers’ identities. The two records agree on the listed file.</p>'}
      <p class="reply-note">For a real review, replace staff names with codes and check records on your own computer. The customer draft covers one update and cannot establish company-wide compliance.</p>
      ${technicalEvidence(caseData)}
    </section>
    <button id="reply-reset">Try another record</button>
    ${eastbankNote()}
    <aside class="review-test">
      <h3>Would a checklist work just as well?</h3>
      <p>Priya can give two review teams the same past questions. One uses a checklist beside the sent folder. The other uses this tool to compare the same records and reply history. Count unsupported confirmations, missed corrections and needless escalations separately. Keep the checklist if it catches the same mistakes with less work.</p>
      <a href="https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/soc.md" target="_blank" rel="noopener noreferrer">SafetyMP · Why a customer promise needs a second look ↗</a>
    </aside>
  </div>`;
}

export function nextDecision(result, action) {
  if (result.disposition === action) return ownerActions[action][1];
  if (result.supported) return 'The approval records agree. No correction is indicated. Checking the drivers’ devices is a separate step.';
  if (action === 'retain') return 'Asking about the devices would leave the disputed approval unanswered. Review the earlier message first.';
  if (action === 'verify') return 'The message history is already known. Checking again delays the reply and leaves the approval issue open.';
  if (result.disposition === 'verify') return 'A correction could confuse Alex if no earlier reply went out. Check the sent folder first.';
  if (result.disposition === 'correct') return 'Priya sent the earlier confirmation. Holding a new draft alone leaves that claim uncorrected. Prepare a correction for review.';
  return 'The earlier reply is still in drafts. Withdrawing it could imply a message went out. Hold the draft while the team resolves the evidence.';
}

const replyArrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 5 3 11l7 6v-4c6 0 9 2 11 6-1-8-4-10-11-10Z"/></svg>';

export function replyThread() {
  return `<article class="reply-desk">
    <header>
      <strong><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg>
        Cedarline Mail</strong><span>SOC-2 · Fictional exercise</span>${depots}
    </header>
    <div class="inbox-layout" data-case-opening="soc">
      ${reviewDesk()}
      <div class="mail-thread">
      <section class="reply-inbox">
        <p class="mail-folder">Inbox &nbsp; / &nbsp; Eastbank Food Co-op</p>
        <h2 id="thread-title" tabindex="-1">Friday’s decision on two more depots</h2>
        <div class="mail-sender">
          <span class="mail-avatar" aria-hidden="true">A</span>
          <div><strong>Alex · Eastbank Food Co-op</strong><p>To Priya · Compliance lead at Cedarline</p></div>
          <span>Yesterday, 9:12 AM</span>
        </div>
        <p>Priya, on Friday we decide whether to replace paper instructions with Route 2 at our North and South depots. <strong>Did two people approve the route file listed in your delivery record?</strong></p>
      </section>
      <section class="reply-work" aria-label="Reply to Alex">
        <div id="reply-form">
          <div class="mail-prior">
            <span class="mail-avatar" aria-hidden="true">P</span>
            <strong>Priya <span>(you)</span></strong>
            <span id="reply-history"></span>
            <p>Yes, two people approved the route file listed in our delivery record.</p>
          </div>
          <div class="mail-sender">
            <span class="mail-avatar" aria-hidden="true">S</span>
            <div><strong>Software team</strong><p>To Priya only · Internal</p></div>
            <span>Today, 8:30 AM</span>
          </div>
          <p>Priya, we updated the record for that delivery. Check whether it still supports the answer you wrote yesterday.</p>
          <section id="mail-evidence" tabindex="-1" class="mail-attachment" aria-label="Internal attachment">
            <h2><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m20 11-9 9a6 6 0 1 1-9-8l10-10a4 4 0 0 1 6 6L8 18a2 2 0 1 1-3-3l9-9"/></svg>
              Driver instructions <span>Compare records</span></h2>
            <div id="reply-records"></div>
            <div class="reply-options">
              <label>Today’s record
                <select id="reply-record">
                  <option value="custom" disabled>Edited evidence</option>
                  <option value="revised" selected>Shows a different route</option>
                  <option value="missing">Lists no delivery file</option>
                  <option value="same">Lists the original route</option>
                </select>
              </label>
              <label>Yesterday’s reply
                <select id="reply-prior">
                  <option value="sent">Sent to Eastbank</option>
                  <option value="unsent">Still in drafts</option>
                  <option value="unknown">Send status unknown</option>
                </select>
              </label>
            </div>
            ${proofControls()}
          </section>
          <p id="reply-update" tabindex="-1" hidden></p>
          <p class="mail-remit"><strong>Your call</strong> &nbsp; What can Alex rely on? Keep staff names and files private.</p>
          <div class="reply-actions" role="group" aria-label="Would you stand by yesterday’s answer?">
            <button data-call="stand">${replyArrow} Stand by the answer</button>
            <button data-call="reopen">${replyArrow} Reopen the review</button>
            <span>Preview a reply to Alex. Nothing is sent.</span>
          </div>
        </div>
        <div id="reply-result"></div>
      </section>
      </div>
    </div>
    <p class="reply-note">SOC-2 helps teams check their own records before answering customers. This exercise uses fictional records. It cannot prove receipt or certify compliance.</p>
  </article>`;
}

export function mountReply(main, installTools) {
  main.innerHTML = replyThread();
  const updateQueue = mountQueue(main);
  const reports = { device:'unknown', north:'unknown', south:'unknown' };
  const form = main.querySelector('#reply-form');
  const proof = form.querySelector('#inspect-proof');
  const moveTools = installTools?.(proof);
  const record = form.querySelector('#reply-record');
  const prior = form.querySelector('#reply-prior');
  const panel = main.querySelector('#reply-result');
  const jump = main.querySelector('#mail-jump');
  const initialLabel = jump.textContent;
  jump.onclick = () => {
    const target = main.querySelector('#' + jump.getAttribute('aria-controls'));
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  };
  const inputs = Object.fromEntries(['review','build','made','listed'].map(key => [key, form.querySelector('#proof-' + key)]));
  const update = form.querySelector('#reply-update');
  const data = () => customerCase('same', prior.value,
    Object.fromEntries(Object.entries(inputs).map(([key, field]) => [key, field.value])));

  function renderRecords() {
    const selected = data();
    updateQueue(selected);
    const issues = followUps(selected);
    const { earlier, current, fields } = selected;
    record.value = (fields.review === 'matched' && fields.build === 'direct' &&
      Object.keys(presets).find(key => presets[key].made === fields.made && presets[key].listed === fields.listed)) || 'custom';
    form.querySelector('#reply-history').textContent = prior.selectedOptions[0].textContent;
    form.querySelector('#reply-records').innerHTML = `
      <table aria-label="Reported routing instructions"><thead><tr><th>Record</th><th>Approved</th><th>Listed for delivery</th></tr></thead>
        <tbody>${recordRow('Yesterday', earlier)}${recordRow('Today', current)}</tbody></table>`;
    form.querySelector('#proof-code').innerHTML = releaseTrace(selected);
    form.querySelector('#proof-summary').innerHTML = `
      <strong>${selected.result.supported ? 'The listed file has two approvals.' : 'The records cannot support a confirmation.'}</strong>
      <ol>${selected.result.checks.map(check => `<li><span>${h(check.label)}</span> <b data-state="${check.status}">${h(check.status)}</b></li>`).join('')}</ol>
      ${issueRows(issues)}`;
    update.hidden = true;
    panel.replaceChildren();
  }

  let initialRecord;
  function loadPreset() {
    initialRecord = record.value;
    const { fields } = customerCase(record.value, prior.value);
    for (const [key, input] of Object.entries(inputs)) input.value = fields[key];
    renderRecords();
  }

  function returnToReview(message = '') {
    moveTools?.(proof);
    form.hidden = false;
    jump.textContent = initialLabel;
    jump.setAttribute('aria-controls', 'thread-title');
    renderRecords();
    if (!message) return record.focus();
    update.textContent = 'Simulated follow-up · ' + message + ' Review the revised answer.';
    update.hidden = false;
    update.focus();
  }

  function showConsequence(selected, action) {
    const { result } = selected;
    const box = panel.querySelector('#reply-consequence');
    for (const button of panel.querySelectorAll('[data-next]')) button.setAttribute('aria-pressed', button.dataset.next === action);
    box.textContent = nextDecision(result, action);
    if (result.disposition !== action) return;
    if (action === 'verify') {
      for (const [value, label] of [['sent','Sent copy found'], ['unsent','Only a draft found']]) {
        const button = document.createElement('button');
        button.textContent = label;
        button.dataset.history = value;
        button.onclick = () => {
          prior.value = value;
          returnToReview(label + '.');
        };
        box.append(button);
      }
    }
  }

  form.querySelector('#proof-restore').onclick = () => {
    record.value = initialRecord;
    loadPreset();
  };
  form.querySelector('#proof-back').onclick = () => {
    form.querySelector('#inspect-proof').open = false;
    form.querySelector('[data-call="stand"]').focus();
  };
  record.onchange = loadPreset;
  prior.onchange = renderRecords;
  for (const input of Object.values(inputs)) input.onchange = renderRecords;
  loadPreset();
  for (const button of form.querySelectorAll('[data-call]')) {
    button.onclick = () => {
      const selected = data();
      form.hidden = true;
      panel.innerHTML = outcome(selected, record.value, button.dataset.call);
      moveTools?.(panel.querySelector('#reply-evidence'));
      updateQueue(selected);
      panel.querySelector('#compare-again').onclick = () => main.querySelector('#queue-choice').focus();
      jump.textContent = 'See Priya’s draft and next steps →';
      jump.setAttribute('aria-controls', 'reply-outcome');
      const updateEastbank = mountEastbank(panel, selected, reports);
      for (const action of panel.querySelectorAll('[data-next]')) {
        action.onclick = () => {
          showConsequence(selected, action.dataset.next);
          updateEastbank(action.dataset.next);
        };
      }
      panel.querySelector('#review-inputs').onclick = () => {
        returnToReview();
        form.querySelector('#inspect-proof').open = true;
        inputs.review.focus();
      };
      const issues = followUps(selected);
      for (const action of panel.querySelectorAll('[data-repair]')) {
        action.onclick = () => {
          const issue = issues[Number(action.dataset.repair)];
          for (const [key, value] of Object.entries(issue.update)) inputs[key].value = value;
          returnToReview(issue.reply);
        };
      }
      panel.querySelector('#reply-reset').onclick = () => returnToReview();
      panel.querySelector('#reply-outcome').focus();
    };
  }
}
