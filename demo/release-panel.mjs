import { releaseExample, assessRelease, compareRelease } from './release.mjs';
import { escapeHTML as h } from './model.mjs';

const steps = [
  {
    id: 'review', title: 'Second approval',
    options: [
      ['stale', 'Bob approved earlier revision A'],
      ['matched', 'Bob approved candidate B'],
      ['self', 'Dana approved her own code'],
      ['missing', 'No record']
    ]
  },
  {
    id: 'build', title: 'Build source',
    options: [
      ['direct', 'Candidate B directly'],
      ['squash', 'Squash merge with verified link'],
      ['unmapped', 'Merge without a link']
    ]
  },
  {
    id: 'deployment', title: 'Deployed file',
    options: [
      ['same', 'Same bytes'],
      ['changed', 'One byte changed'],
      ['missing', 'No deployment record']
    ]
  }
];

function controls() {
  const query = new URLSearchParams(location.search);
  return steps.map(({ id, title, options }, i) => {
    const selected = query.get('release-' + id);
    return `<div class="link-step">
      <div class="link-heading">
        <label for="release-${id}"><span aria-hidden="true">0${i+1}</span>${title}</label>
        <span class="link-status"></span>
      </div>
      <select id="release-${id}" name="${id}" aria-describedby="detail-${id}">
        ${options.map(([value,label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('')}
      </select>
      <p id="detail-${id}"></p>
    </div>`;
  }).join('');
}

function fileRecord(label, digest, changed = false) {
  const content = digest ? `<code>route=${changed ? '<mark>3</mark>' : '2'}</code>
    <code>${h(digest.slice(0,12))}…</code>` : '<span>No record</span>';
  return `<div><strong>${label}</strong>${content}</div>`;
}

function fingerprints(packet, changed, revisedBuild) {
  const built = packet.build.sha256;
  const deployed = packet.deployment?.sha256;
  return `<div class="file-readings">
    ${fileRecord('Built', built, revisedBuild)}
    ${fileRecord('Deployed', deployed, changed)}
  </div>
  <details>
    <summary>Full SHA-256 fingerprints</summary>
    <dl>
      <dt>Built</dt><dd><code>${h(built)}</code></dd>
      <dt>Deployed</dt><dd><code>${deployed ? h(deployed) : 'Unknown'}</code></dd>
    </dl>
  </details>`;
}

function saveText(kind, text) {
  const file = new Blob(['Synthetic example · ' + (kind === 'internal' ? 'Internal only' : 'Customer draft') + '\n\n', text, '\n'],
    { type:'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'synthetic-' + kind + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountReleasePanel(main) {
  main.innerHTML = `<article class="release-desk">
    <header data-case-opening="soc">
      <p class="desk-tag">Cedarline Dispatch <span>·</span> REL-204 <span>·</span> Synthetic example</p>
      <h1>Did Eastbank get the approved update?</h1>
      <p>On Friday, Eastbank Food Co-op decides whether to use Cedarline’s routing software at two more depots. A bad update could send drivers to the wrong stores.</p>
      <p>Help Priya, Cedarline’s compliance lead, check whether two independent reviewers approved the version Eastbank received. Alice approved version B. <span id="release-start"><strong>Start with Bob’s approval</strong> and watch the customer reply change.</span><span id="release-tip" hidden></span></p>
    </header>
    <button type="button" class="reply-jump" aria-controls="release-verdict"><span></span>View reply ↓</button>
    <div class="desk-columns">
      <section class="desk-evidence" aria-label="Release evidence">
        ${controls()}
        <div class="prior-check">
          <label><input type="checkbox" id="release-compare" aria-describedby="prior-evidence">Compare with Priya’s earlier draft</label>
          <p id="prior-evidence">Alice and Bob approved B. The direct build matched the deployed file. Can Priya still stand behind that answer?</p>
          <label id="revised-option" hidden><input type="checkbox" id="release-rebuilt">The new build record also says route=3</label>
          <p id="continuity" hidden></p>
        </div>
        <section class="file-review" aria-label="Artifact comparison">
          <h2>Inside <code>dispatch.txt</code></h2>
          <div id="file-comparison"></div>
        </section>
      </section>
      <section class="desk-response" aria-label="Review outcome">
        <div class="desk-decision" role="status" aria-atomic="true">
          <p class="desk-tag">Eastbank’s request</p>
          <h2 id="release-verdict" tabindex="-1"></h2>
          <p id="release-next"></p>
        </div>
        <section class="desk-output">
          <h3 id="release-title">Customer reply</h3>
          <p id="release-action" hidden></p>
          <p id="release-customer"></p>
          <button type="button" data-release-export="customer">Download reply</button>
        </section>
        <section class="desk-output">
          <h3>Internal follow-up</h3>
          <ul id="release-requests"></ul>
          <details><summary>View private workpaper</summary><p id="release-internal"></p></details>
          <button type="button" data-release-export="internal">Download internal note</button>
        </section>
      </section>
    </div>
    <footer>
      <p>GitHub settings stay the same in every example. Only the records for this release change. These fictional records cannot establish SOC 2 compliance.</p>
      <div>
        <a href="#case">Explore the June timeline and quarter register</a>
        <a href="https://github.com/SafetyMP/SOC-2/blob/main/docs/release-evidence.md">Review rules and local use</a>
        <a href="https://github.com/SafetyMP/SOC-2/blob/main/demo/release.mjs">Source code</a>
      </div>
    </footer>
  </article>`;

  const desk = main.querySelector('.release-desk');
  const fields = [...desk.querySelectorAll('select')];
  const verdict = desk.querySelector('#release-verdict');
  const tip = desk.querySelector('#release-tip');
  const start = desk.querySelector('#release-start');
  const compare = desk.querySelector('#release-compare');
  const revised = desk.querySelector('#release-rebuilt');
  const params = new URLSearchParams(location.search);
  compare.checked = params.get('release-compare') === 'prior';
  revised.checked = params.get('release-rebuilt') === 'yes';
  const earlier = releaseExample({ review: 'matched' });
  desk.querySelector('.reply-jump').addEventListener('click', () => verdict.focus());
  function update() {
    const inputs = Object.fromEntries(fields.map(field => [field.name, field.value]));
    const packet = releaseExample(inputs);
    const changed = inputs.deployment === 'changed';
    if (!changed) revised.checked = false;
    desk.querySelector('#revised-option').hidden = !changed;
    if (revised.checked) packet.build.sha256 = packet.deployment.sha256;
    const result = compare.checked ? compareRelease(earlier, packet) : assessRelease(packet);
    start.hidden = compare.checked;
    tip.hidden = !compare.checked;
    tip.textContent = revised.checked && result.checks.slice(0, 3).every(c => c.status === 'matched')
      ? 'Both packets pass alone, but they show different contents for the same file. Which version reached Eastbank?'
      : 'Priya has a draft based on earlier records. Check whether she can still use it.';
    const action = desk.querySelector('#release-action');
    action.hidden = !compare.checked;
    action.textContent = result.action ?? '';
    desk.querySelector('#release-title').textContent = result.followUp
      ? 'Possible correction if already shared' : 'Customer reply';
    desk.querySelector('[data-release-export="customer"]').textContent = result.followUp
      ? 'Download correction draft' : 'Download reply';
    const continuity = desk.querySelector('#continuity');
    continuity.hidden = !compare.checked;
    continuity.textContent = compare.checked ? 'The earlier file read route=2. ' + result.checks.at(-1).detail : '';
    result.checks.slice(0, fields.length).forEach(({ status, detail }, index) => {
      const step = fields[index].closest('.link-step');
      step.dataset.status = status;
      const label = {matched:'Matched', missing:'Missing', conflict:'Conflict'}[status];
      step.querySelector('.link-status').textContent = compare.checked
        ? (status === 'matched' ? 'Still matched' : 'Matched → ' + label) : label;
      step.querySelector('p').textContent = detail;
    });
    const comparison = desk.querySelector('#file-comparison');
    const expanded = comparison.querySelector('details')?.open;
    comparison.innerHTML = fingerprints(packet, changed, revised.checked);
    if (expanded) comparison.querySelector('details').open = true;

    const gaps = result.checks.filter(check => check.status !== 'matched');
    verdict.textContent = compare.checked
      ? (result.followUp ? 'Revisit the earlier reply' : 'Reply still supported')
      : (result.supported ? 'Supported for this release' : 'Release unconfirmed');
    desk.querySelector('.reply-jump span').textContent = result.supported ? 'Claim supported' : 'Claim unconfirmed';
    desk.querySelector('#release-next').textContent = result.supported
      ? 'Both approvals trace through the build to the deployed file.'
      : gaps.map(check => check.label + ' · ' + check.status).join('\n');
    const requests = gaps.map(check => check.owner + ' · ' + check.detail);
    if (!requests.length) requests.push('Confirm who supplied each record and verify the reviewers’ identities before sharing the reply.');
    desk.querySelector('#release-requests').replaceChildren(...requests.map(text => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
    for (const kind of ['customer','internal']) {
      desk.querySelector('#release-' + kind).textContent = result[kind];
      desk.querySelector(`[data-release-export="${kind}"]`).onclick = () => saveText(kind, result[kind]);
    }
  }

  desk.addEventListener('change', event => {
    if (!fields.includes(event.target) && event.target !== compare && event.target !== revised) return;
    update();
    const url = new URL(location.href);
    for (const field of fields) url.searchParams.set(field.id, field.value);
    if (compare.checked) url.searchParams.set('release-compare', 'prior');
    else url.searchParams.delete('release-compare');
    if (revised.checked) url.searchParams.set('release-rebuilt', 'yes');
    else url.searchParams.delete('release-rebuilt');
    url.hash = 'release';
    history.replaceState(null, '', url);
  });
  update();
}
