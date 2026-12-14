import { assessRelease, compareRelease, releaseExample } from './release.mjs';
import { saveText } from './release-panel.mjs';

// These are alternative accounts of a single delivery, not successive deployments.
export function customerCase(record, priorReply) {
  if (!['revised', 'missing', 'same'].includes(record)) throw Error('Unknown case.');
  const earlier = releaseExample({ review: 'matched' });
  const current = releaseExample({ review: 'matched', deployment: record === 'revised' ? 'changed' : record });
  if (record === 'revised') current.build.sha256 = current.deployment.sha256;
  return {
    earlier, current, priorReply, latest: assessRelease(current),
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

function recordRow(label, packet, earlier) {
  const digest = packet.deployment?.sha256;
  const route = digest === earlier.deployment.sha256 ? '2' : '3';
  const approvals = packet.reviews.map(r => r.reviewer).join(' + ');
  return `<tr><th scope="row">${label}</th><td>${approvals}</td>
    <td>${digest ? `<code>route=<b>${route}</b></code>` : 'Missing'}</td></tr>`;
}

const explanations = {
  revised: 'Eastbank needs another check before relying on the answer for Friday’s expansion. Each record passes separately, yet the same release points to two different files.',
  missing: 'The updated record lacks a deployment. The earlier file cannot fill that gap. The team needs the delivery record before it can confirm.',
  same: 'Both checks connect Alice and Bob’s approvals to the same file. Priya can support the narrow claim for this release after verifying the sources.',
};
const nextSteps = {
  revised: 'Ask the release owner to reconcile the two fingerprints against Eastbank’s installed file.',
  missing: 'Ask the release owner for the deployment record and its file fingerprint.',
  same: 'Confirm the sources and reviewer identities. Keep the answer limited to this release.',
};
const titles = {
  retain: 'The confirmation holds.',
  correct: 'Prepare a correction.',
  hold: 'Hold the unsent draft.',
  verify: 'Check the sent folder.',
};

export function evidenceQuery(record, priorReply) {
  const query = new URLSearchParams({
    'release-reply': priorReply, 'release-review': 'matched', 'release-compare': 'prior',
    'release-deployment': record === 'revised' ? 'changed' : record,
  });
  if (record === 'revised') query.set('release-rebuilt', 'yes');
  return query;
}

function outcome(caseData, record, choice) {
  const { result, latest, priorReply } = caseData;
  const agreement = (choice === 'stand') === result.supported;
  const query = evidenceQuery(record, priorReply);
  return `<div class="reply-outcome">
    <p class="reply-label">${agreement ? 'Your call matches the evidence' : 'Reconsider your call'}</p>
    <h2 id="reply-outcome" tabindex="-1">${titles[result.disposition]}</h2>
    <p>${explanations[record]}</p>
    <div class="reply-diff"><span>Latest record alone <b>${latest.supported ? 'Supports the claim' : 'Incomplete'}</b></span>
      <span>Both records <b>${result.supported ? 'Support the claim' : 'Reopen the review'}</b></span></div>
    <section aria-label="Customer draft" class="reply-letter">
      <h3>Draft for Eastbank</h3>
      <p id="reply-text">${result.customer}</p>
      <button data-save="customer">Save draft ↓</button>
    </section>
    <section aria-label="Private next steps">
      <h3>Internal follow-up</h3>
      <p>${nextSteps[record]} ${result.action}</p>
      <button data-save="internal">Save private record ↓</button>
      <a href="?${query}#release">Inspect the evidence →</a>
    </section>
    <button id="reply-reset">Try another record</button>
  </div>`;
}

export function mountReply(main) {
  main.innerHTML = `<article class="reply-desk">
    <header><strong><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg>
      SOC-2 <span>Customer assurance</span></strong><span>Fictional exercise</span></header>
    <div class="reply-grid">
      <section class="reply-inbox" data-case-opening="soc">
        <p class="reply-label">From Eastbank Food Co-op</p>
        <h1>“Did two people approve the file we received?”</h1>
        <p>On Friday, Eastbank decides whether to bring Cedarline’s routing software to two more depots. A bad update could send drivers to the wrong stores.</p>
        ${depots}
        <p class="reply-role">You’re Priya, Cedarline’s compliance lead. Yesterday you drafted a confirmation. Engineering just updated its delivery records. Can Eastbank rely on that answer?</p>
      </section>
      <section class="reply-work" aria-label="Decision">
        <div id="reply-form">
          <p class="reply-label">Release 204 &nbsp; / &nbsp; dispatch.txt</p>
          <h2 tabindex="-1">Check the two records</h2>
          <p>Both records name the same reviewers. Do they agree on which route the file specified?</p>
          <div id="reply-records"></div>
          <label>Engineering’s update
            <select id="reply-record">
              <option value="revised">Revised build and delivery</option>
              <option value="missing">Delivery record missing</option>
              <option value="same">Original file confirmed</option>
            </select>
          </label>
          <label>Yesterday’s reply
            <select id="reply-prior">
              <option value="sent">Sent to Eastbank</option>
              <option value="unsent">Still in drafts</option>
              <option value="unknown">Send status unknown</option>
            </select>
          </label>
          <h3>What would you do?</h3>
          <div class="reply-actions">
            <button data-call="stand">Stand by the answer</button>
            <button data-call="reopen">Reopen the review</button>
          </div>
          <p class="reply-note">Compare your call with the evidence and prepare a reply. Nothing is sent.</p>
        </div>
        <div id="reply-result"></div>
      </section>
    </div>
    <nav aria-label="Explore the project">
      <a href="#release">Release evidence</a>
      <a href="#settings">Repository settings</a>
      <a href="#case">June timeline</a>
      <a href="https://github.com/SafetyMP/SOC-2/blob/main/docs/release-evidence.md">Run privately ↗</a>
    </nav>
    <p class="reply-note">This exercise compares supplied records. It cannot authenticate them, verify receipt or certify compliance.</p>
  </article>`;

  const form = main.querySelector('#reply-form');
  const record = form.querySelector('#reply-record');
  const prior = form.querySelector('#reply-prior');
  const panel = main.querySelector('#reply-result');
  function renderRecords() {
    const { earlier, current } = customerCase(record.value, prior.value);
    form.querySelector('#reply-records').innerHTML = `
      <table aria-label="Deployment records"><thead><tr><th>Record</th><th>Approved by</th><th>Delivered</th></tr></thead>
        <tbody>${recordRow('Earlier', earlier, earlier)}${recordRow('Revised', current, earlier)}</tbody></table>`;
  }
  record.onchange = renderRecords;
  renderRecords();
  for (const button of form.querySelectorAll('[data-call]')) {
    button.onclick = () => {
      const data = customerCase(record.value, prior.value);
      form.hidden = true;
      panel.innerHTML = outcome(data, record.value, button.dataset.call);
      for (const download of panel.querySelectorAll('[data-save]')) {
        const kind = download.dataset.save;
        download.onclick = () => saveText(kind, data.result[kind]);
      }
      panel.querySelector('#reply-reset').onclick = () => {
        panel.replaceChildren();
        form.hidden = false;
        renderRecords();
        record.focus();
      };
      panel.querySelector('#reply-outcome').focus();
    };
  }
}
