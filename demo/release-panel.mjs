import { releaseExample, assessRelease } from './release.mjs';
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

function fingerprints(packet, changed) {
  const built = packet.build.sha256;
  const deployed = packet.deployment?.sha256;
  return `<div class="file-readings">
    ${fileRecord('Built', built)}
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
      <p>Help Priya, Cedarline’s compliance lead, check whether two independent reviewers approved the version Eastbank received. Alice approved version B. <strong>Start with Bob’s approval</strong> and watch the customer reply change.</p>
    </header>
    <button type="button" class="reply-jump" aria-controls="release-verdict"><span></span>View reply ↓</button>
    <div class="desk-columns">
      <section class="desk-evidence" aria-label="Release evidence">
        ${controls()}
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
          <h3>Customer reply</h3>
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
  desk.querySelector('.reply-jump').addEventListener('click', () => verdict.focus());
  function update() {
    const inputs = Object.fromEntries(fields.map(field => [field.name, field.value]));
    const packet = releaseExample(inputs);
    const result = assessRelease(packet);
    result.checks.forEach(({ status, detail }, index) => {
      const step = fields[index].closest('.link-step');
      step.dataset.status = status;
      step.querySelector('.link-status').textContent = {matched:'Matched', missing:'Missing', conflict:'Conflict'}[status];
      step.querySelector('p').textContent = detail;
    });
    const comparison = desk.querySelector('#file-comparison');
    const expanded = comparison.querySelector('details')?.open;
    comparison.innerHTML = fingerprints(packet, inputs.deployment === 'changed');
    if (expanded) comparison.querySelector('details').open = true;

    const gaps = result.checks.filter(check => check.status !== 'matched');
    verdict.textContent = result.supported ? 'Supported for this release' : 'Release unconfirmed';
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
    if (!fields.includes(event.target)) return;
    update();
    const url = new URL(location.href);
    for (const field of fields) url.searchParams.set(field.id, field.value);
    url.hash = 'release';
    history.replaceState(null, '', url);
  });
  update();
}
