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

const explanations = {
  revised: 'Yesterday’s record says Alice and Bob approved Route 2. Today’s says Route 3. Eastbank needs to know which version they approved and which one its drivers received before Friday’s decision.',
  missing: 'Both records say Alice and Bob approved Route 2. Today’s record leaves out what the drivers received. Eastbank still needs that answer before Friday’s decision.',
  same: 'Both records say Alice and Bob approved Route 2 and list Route 2 for delivery. Priya can confirm the approval. Eastbank still needs to check what its drivers received before Friday’s decision.',
};
const nextSteps = {
  revised: 'Ask the software team to compare what Alice and Bob reviewed with the instructions on Eastbank’s devices.',
  missing: 'Ask the software team for a copy of the instructions Eastbank received.',
  same: 'Verify the reviewers’ identities and ask Eastbank to check the route on its drivers’ devices.',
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
    <p class="reply-note">${agreement ? 'Your choice fits the records' : 'Reconsider your choice'} · ${latest.supported ? 'Today’s record alone suggests yes.' : 'Today’s record is incomplete.'}</p>
    <h2 id="reply-outcome" tabindex="-1">${titles[result.disposition]}</h2>
    <p>${explanations[record]}</p>
    <section aria-label="Customer draft" class="reply-letter">
      <h3>${replyArrow} Draft reply <span>Nothing sent</span></h3>
      <p class="mail-to">To &nbsp; Alex · Eastbank Food Co-op</p>
      <p id="reply-text">${result.customer}</p>
      <button data-save="customer">Save draft ↓</button>
    </section>
    <section aria-label="Private next steps" class="mail-private">
      <h3>Private note for Priya</h3>
      <p>${nextSteps[record]} ${result.action}</p>
      <button data-save="internal">Save private record ↓</button>
      <a href="?${query}#release">Inspect the evidence →</a>
    </section>
    <button id="reply-reset">Try another record</button>
  </div>`;
}

const replyArrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 5 3 11l7 6v-4c6 0 9 2 11 6-1-8-4-10-11-10Z"/></svg>';

export function mountReply(main) {
  main.innerHTML = `<article class="reply-desk">
    <header>
      <strong><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg>
        Cedarline Mail</strong><span>SOC-2 · Fictional exercise</span>${depots}
    </header>
    <div class="mail-thread">
      <section class="reply-inbox" data-case-opening="soc">
        <p class="mail-folder">Inbox &nbsp; / &nbsp; Customer questions</p>
        <h1>Friday’s decision on two more depots</h1>
        <div class="mail-sender">
          <span class="mail-avatar" aria-hidden="true">A</span>
          <div><strong>Alex · Eastbank Food Co-op</strong><p>To Priya · Compliance lead at Cedarline</p></div>
          <span>Yesterday, 9:12 AM</span>
        </div>
        <p>Hi Priya,</p>
        <p>On Friday we decide whether to use your routing software at two more depots. A wrong route could send drivers to the wrong store. <strong>Did two people approve the route our drivers received?</strong></p>
      </section>
      <section class="reply-work" aria-label="Reply to Alex">
        <div id="reply-form">
          <div class="mail-prior">
            <span class="mail-avatar" aria-hidden="true">P</span>
            <strong>Priya <span>(you)</span></strong>
            <span id="reply-history"></span>
            <p>Yes, two people approved the route you received.</p>
          </div>
          <div class="mail-sender">
            <span class="mail-avatar" aria-hidden="true">S</span>
            <div><strong>Software team</strong><p>To Priya only · Internal</p></div>
            <span>Today, 8:30 AM</span>
          </div>
          <p>Priya, we updated our records for the same delivery. Alice and Bob reviewed the update. Can you check yesterday’s answer for Eastbank?</p>
          <section class="mail-attachment" aria-label="Internal attachment">
            <h2><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m20 11-9 9a6 6 0 1 1-9-8l10-10a4 4 0 0 1 6 6L8 18a2 2 0 1 1-3-3l9-9"/></svg>
              Driver instructions <span>Compare records</span></h2>
            <div id="reply-records"></div>
            <div class="reply-options">
              <label>Today’s record
                <select id="reply-record">
                  <option value="revised">Shows a different route</option>
                  <option value="missing">Leaves delivery unknown</option>
                  <option value="same">Confirms the original route</option>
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
          </section>
          <div class="reply-actions" role="group" aria-label="Would you stand by yesterday’s answer?">
            <button data-call="stand">${replyArrow} Stand by the answer</button>
            <button data-call="reopen">${replyArrow} Reopen the review</button>
            <span>Preview a reply to Alex. Nothing is sent.</span>
          </div>
        </div>
        <div id="reply-result"></div>
      </section>
    </div>
    <nav aria-label="Explore the project">
      <a href="#release">Technical evidence</a>
      <a href="#settings">Repository settings</a>
      <a href="#case">June timeline</a>
      <a href="https://github.com/SafetyMP/SOC-2/blob/main/docs/release-evidence.md">Run privately ↗</a>
    </nav>
    <p class="reply-note">This exercise compares two fictional accounts. It cannot prove what a customer received or certify compliance.</p>
  </article>`;

  const form = main.querySelector('#reply-form');
  const record = form.querySelector('#reply-record');
  const prior = form.querySelector('#reply-prior');
  const panel = main.querySelector('#reply-result');
  function renderRecords() {
    const { earlier, current } = customerCase(record.value, prior.value);
    form.querySelector('#reply-history').textContent = prior.selectedOptions[0].textContent;
    form.querySelector('#reply-records').innerHTML = `
      <table aria-label="Reported routing instructions"><thead><tr><th>Record</th><th>Approved</th><th>Delivered</th></tr></thead>
        <tbody>${recordRow('Yesterday', earlier)}${recordRow('Today', current)}</tbody></table>`;
  }
  record.onchange = renderRecords;
  prior.onchange = renderRecords;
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
