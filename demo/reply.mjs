import { assessRelease, compareRelease, releaseExample } from './release.mjs';
import { escapeHTML as h } from './model.mjs';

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
export function technicalEvidence({ earlier, current, result, priorReply }) {
  return `<details id="reply-evidence">
    <summary>Technical evidence for this reply</summary>
    <p>${h(current.release)} · ${h(current.environment)} · ${h(current.pr)} · Earlier reply ${h(priorReply)}</p>
    <p>Matching file identifiers cannot establish what reached the customer.</p>
    <dl>${result.checks.map(check => `<div>
      <dt>${h(check.label)} · ${h(check.status)}</dt><dd>${h(check.detail)}</dd>
    </div>`).join('')}</dl>
    <button type="button" id="review-inputs">Edit these technical inputs</button>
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
    <section aria-label="Customer draft" class="reply-letter">
      <h3>${replyArrow} Draft reply <span>Nothing sent</span></h3>
      <p class="mail-to">To &nbsp; Alex · Eastbank Food Co-op</p>
      <p id="reply-text">${h(result.customer)}</p>
    </section>
    <section class="mail-decision">
      <h3>What happens next?</h3>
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
    <div class="mail-thread">
      <section class="reply-inbox" data-case-opening="soc">
        <p class="mail-folder">Inbox &nbsp; / &nbsp; Customer questions</p>
        <h1>Friday’s decision on two more depots</h1>
        <button type="button" id="mail-jump" aria-controls="mail-evidence">Compare records and decide</button>
        <div class="mail-sender">
          <span class="mail-avatar" aria-hidden="true">A</span>
          <div><strong>Alex · Eastbank Food Co-op</strong><p>To Priya · Compliance lead at Cedarline</p></div>
          <span>Yesterday, 9:12 AM</span>
        </div>
        <p>Hi Priya,</p>
        <p>On Friday we decide whether to use your routing software at two more depots. A wrong route could send drivers to the wrong store. <strong>Did two people approve the route file listed in your delivery record?</strong></p>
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
          <p>Priya, we updated our records for the same delivery. Can you check yesterday’s answer for Eastbank? Open the evidence below to change one fact at a time.</p>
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
          <p class="mail-remit"><strong>Your job as Priya</strong> &nbsp; Review the records inside Cedarline. Give Alex an answer about this one update without sharing staff names or internal files.</p>
          <div class="reply-actions" role="group" aria-label="Would you stand by yesterday’s answer?">
            <button data-call="stand">${replyArrow} Stand by the answer</button>
            <button data-call="reopen">${replyArrow} Reopen the review</button>
            <span>Preview a reply to Alex. Nothing is sent.</span>
          </div>
        </div>
        <div id="reply-result"></div>
      </section>
    </div>
    <nav aria-label="Technical documentation">
      <a href="https://github.com/SafetyMP/SOC-2/blob/main/docs/release-evidence.md" target="_blank" rel="noopener noreferrer">Technical guide to private reviews ↗</a>
    </nav>
    <p class="reply-note">SOC-2 helps teams check their own records before answering customers. This exercise uses fictional records. It cannot prove receipt or certify compliance.</p>
  </article>`;
}

export function mountReply(main) {
  main.innerHTML = replyThread();
  const form = main.querySelector('#reply-form');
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
    const issues = followUps(selected);
    const { earlier, current, fields } = selected;
    record.value = (fields.review === 'matched' && fields.build === 'direct' &&
      Object.keys(presets).find(key => presets[key].made === fields.made && presets[key].listed === fields.listed)) || 'custom';
    form.querySelector('#reply-history').textContent = prior.selectedOptions[0].textContent;
    form.querySelector('#reply-records').innerHTML = `
      <table aria-label="Reported routing instructions"><thead><tr><th>Record</th><th>Approved</th><th>Listed for delivery</th></tr></thead>
        <tbody>${recordRow('Yesterday', earlier)}${recordRow('Today', current)}</tbody></table>`;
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
    form.hidden = false;
    jump.textContent = initialLabel;
    jump.setAttribute('aria-controls', 'mail-evidence');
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
    if (action === 'retain') {
      const prompt = document.createElement('p');
      prompt.textContent = 'Suppose Alex reports what the drivers see. Compare their account with the delivery record.';
      const message = document.createElement('p');
      message.id = 'device-response';
      box.append(prompt);
      for (const route of ['2', '3']) {
        const button = document.createElement('button');
        button.textContent = 'Drivers see Route ' + route;
        button.dataset.device = route;
        button.onclick = () => {
          for (const other of box.querySelectorAll('button')) other.setAttribute('aria-pressed', other === button);
          message.textContent = route === selected.fields.listed
            ? 'Alex’s report agrees with the listed route. The approval record alone still cannot prove receipt.'
            : 'Alex reports a different route. Keep the expansion question open and have the delivery manager reconcile the device record. The two approvals cover only the listed file.';
        };
        box.append(button);
      }
      box.append(message);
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
      jump.textContent = 'Review reply and next steps';
      jump.setAttribute('aria-controls', 'reply-outcome');
      for (const action of panel.querySelectorAll('[data-next]')) {
        action.onclick = () => showConsequence(selected, action.dataset.next);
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
