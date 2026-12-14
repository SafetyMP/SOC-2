import { releaseExample, assessRelease, compareRelease } from './release.mjs';
import { escapeHTML as h, projectLink, settingsHandoff, settingsReads } from './model.mjs';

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

function roles(active) {
  return `<nav class="desk-roles" aria-label="Choose your role">
    <a href="#release" ${active === 'release' ? 'aria-current="page"' : ''}>
      <strong>Compliance lead</strong><span>Verify a release</span>
    </a>
    <a href="#settings" ${active === 'settings' ? 'aria-current="page"' : ''}>
      <strong>Repository owner</strong><span>Check GitHub settings</span>
    </a>
  </nav>`;
}

export function replyState(params) {
  const state = params.getAll('release-reply');
  return state.length === 1 && ['sent', 'unsent'].includes(state[0]) ? state[0] : 'unknown';
}

export function mountReleasePanel(main) {
  main.innerHTML = `${roles('release')}<article class="release-desk">
    <header data-case-opening="soc">
      <p class="desk-tag">Cedarline Dispatch <span>·</span> REL-204 <span>·</span> Synthetic example</p>
      <h1>Was the file in Eastbank’s delivery record approved?</h1>
      <p>On Friday, Eastbank Food Co-op decides whether to use Cedarline’s routing software at two more depots. A bad update could send drivers to the wrong stores.</p>
      <p>Help Priya, Cedarline’s compliance lead, check whether two independent reviewers approved the file listed in Eastbank’s delivery record. Alice approved version B. <span id="release-start"><strong>Start with Bob’s approval</strong> and watch the customer reply change.</span><span id="release-tip" hidden></span></p>
    </header>
    <button type="button" class="reply-jump" aria-controls="release-verdict"><span></span>View reply ↓</button>
    <div class="desk-columns">
      <section class="desk-evidence" aria-label="Release evidence">
        ${controls()}
        <div class="prior-check">
          <label><input type="checkbox" id="release-compare" aria-describedby="prior-evidence">Compare with Priya’s earlier draft</label>
          <p id="prior-evidence">Alice and Bob approved B. The direct build matched the file in the delivery record. Can Priya still stand behind that answer?</p>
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
          <details><summary>What can Eastbank rely on?</summary><p id="release-boundary"></p></details>
        </section>
        <section class="desk-output">
          <h3>Internal follow-up</h3>
          <ul id="release-requests"></ul>
          <details><summary>View private workpaper</summary><p id="release-internal"></p></details>
          <button type="button" id="review-gap">Review evidence</button>
        </section>
      </section>
    </div>
    <footer>
      <p>GitHub settings stay the same in every example. Only the records for this release change. These fictional records cannot establish SOC 2 compliance.</p>
      <div>
        <a href="#case">Explore the June timeline and quarter register</a>
        ${projectLink('docs/guides/release-evidence.md','Review rules and local use')}
        ${projectLink('demo/release.mjs','release.mjs · assessRelease and compareRelease')}
        ${projectLink('demo/release.test.mjs','release.test.mjs · regression cases')}
        ${projectLink('scripts/review-release.mjs','review-release.mjs · offline CLI')}
        ${projectLink()}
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
  const priorReply = replyState(params);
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
    const result = compare.checked ? compareRelease(earlier, packet, priorReply) : assessRelease(packet);
    start.hidden = compare.checked;
    tip.hidden = !compare.checked;
    tip.textContent = revised.checked && result.checks.slice(0, 3).every(c => c.status === 'matched')
      ? 'Both packets pass alone, but they show different contents for the same file. Which version reached Eastbank?'
      : 'Priya has a draft based on earlier records. Check whether she can still use it.';
    const action = desk.querySelector('#release-action');
    action.hidden = !compare.checked;
    const status = {sent:'Sent', unsent:'Still in drafts', unknown:'Send status unknown'}[priorReply];
    action.textContent = compare.checked ? status + ' · ' + result.action : '';
    desk.querySelector('#release-title').textContent = ({
      verify:'Possible correction if already shared', correct:'Correction draft', hold:'Holding reply',
    })[result.disposition] ?? 'Customer reply';
    desk.querySelector('#release-boundary').textContent = result.supported
      ? 'The listed file has two independent approvals. Eastbank still needs to check what reached its drivers.'
      : 'Priya cannot confirm the listed file. Use the internal follow-up below to identify who can resolve the gap.';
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
      ? 'Both approvals trace through the build to the file in the delivery record. Check receipt separately.'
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
    }
    const firstGap = result.checks.findIndex(check => check.status !== 'matched');
    const target = firstGap === 3 ? desk.querySelector('#release-deployment') : fields[Math.max(0,firstGap)];
    const reviewGap = desk.querySelector('#review-gap');
    reviewGap.textContent = firstGap === -1 ? 'Test another approval' : 'Review ' + result.checks[firstGap].label.toLowerCase();
    reviewGap.onclick = () => {
      target.focus();
      target.scrollIntoView({block:'center'});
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

export function mountSettingsPanel(main) {
  main.innerHTML = `${roles('settings')}<article class="release-desk settings-desk">
    <header data-case-opening="soc">
      <p class="desk-tag">Cedarline Dispatch · Synthetic repository</p>
      <h1>Can you close the settings ticket?</h1>
      <p>On Friday, Eastbank decides whether to use Cedarline’s routing software at two more depots. Priya, Cedarline’s compliance lead, needs a report on your GitHub repository. Your team requires two approvals and status checks before a merge.</p>
      <p>Start at 09:00 and choose a next step. Then compare the later readings. Each stands on its own.</p>
    </header>
    <div class="desk-columns">
      <section class="desk-evidence" aria-label="GitHub settings snapshot">
        <h2>routing / main</h2>
        <p id="reading-day">9 July 2026 · Collection time (UTC)</p>
        <div role="group" aria-labelledby="reading-day" class="read-times">
          ${settingsReads.map(r=>`<button type="button">${r.time}</button>`).join('')}
        </div>
        <div id="readings" aria-live="polite" aria-atomic="true"></div>
        <p class="settings-scope">Three checks on one repository. The other 34 catalog controls are outside scope.</p>
      </section>
      <section class="desk-response" aria-label="Decision and handoff">
        <div class="desk-decision">
          <p class="desk-tag">Your call</p>
          <h2 id="next-step">What needs to happen next?</h2>
          <div class="settings-choices" role="group" aria-labelledby="next-step">
            <button type="button" data-choice="fix">Change the review rule</button>
            <button type="button" data-choice="read">Check access and collect again</button>
            <button type="button" data-choice="close">Close the settings ticket</button>
            <button type="button" data-choice="release">Confirm the release approvals</button>
          </div>
        </div>
        <div class="desk-output" id="settings-result" aria-live="polite" aria-atomic="true"></div>
        <button type="button" class="time-return">Return to the readings ↑</button>
      </section>
    </div>
    <footer>
      <p>These fictional readings illustrate the three local GitHub checks. No credentials or uploads. The exercise provides no audit opinion or certification.</p>
      <div>
        <a href="#release">Check REL-204 separately</a>
        ${projectLink('docs/guides/local-github-assessment.md','Run these checks privately')}
        ${projectLink('demo/model.mjs','model.mjs · settingsHandoff')}
        ${projectLink('scripts/assess_github.py','assess_github.py · local assessment')}
        ${projectLink('scripts/test_assess_github.py','test_assess_github.py · coverage')}
        ${projectLink()}
      </div>
    </footer>
  </article>`;
  const times = [...main.querySelectorAll('.read-times button')];
  const choices = [...main.querySelectorAll('[data-choice]')];
  const result = main.querySelector('#settings-result');
  let current;
  function select(read) {
    current = read;
    times.forEach((b,i)=>b.setAttribute('aria-pressed', settingsReads[i] === read));
    choices.forEach(b=>b.setAttribute('aria-pressed', 'false'));
    const rows = [
      ['Branch protection', 'Protected. Force pushes disabled.'],
      ['Merge rule', `${read.reviewers} approval${read.reviewers === 1 ? '' : 's'} required. Status checks required.`],
      ['GitHub Actions', read.workflow ? 'Active workflow observed.' : 'The collector could not read the workflow list.']
    ];
    main.querySelector('#readings').innerHTML = rows.map(([name,detail],i)=>
      `<div class="setting-row"><strong>${name}</strong><b data-verdict="${read.results[i]}">${read.results[i]}</b><p>${detail}</p></div>`
    ).join('');
    result.innerHTML = '<p>Choose a next step to prepare a dated handoff for Priya.</p>';
  }
  times.forEach((b,i)=>b.addEventListener('click',()=>select(settingsReads[i])));
  main.querySelector('.time-return').addEventListener('click',()=>{
    const selected = times[settingsReads.indexOf(current)];
    selected.focus({preventScroll:true});
    selected.scrollIntoView({block:'center'});
  });
  choices.forEach(b=>b.addEventListener('click',()=>{
    choices.forEach(other=>other.setAttribute('aria-pressed', other === b));
    const note = settingsHandoff(current, b.dataset.choice);
    result.innerHTML = `<p class="settings-feedback">${h(note.feedback)}</p>
      <h3>${h(note.title)}</h3>
      <p>${h(note.task)}</p><p>${h(note.limit)}</p>
      <details><summary>Priya’s handoff · ${current.time} UTC</summary>
        <p>9 July 2026 · routing / main</p>
        <ul>${['Branch protection','Review rule','Workflow list'].map((label,i)=>`<li>${label} · ${current.results[i]}</li>`).join('')}</ul>
        <p>${note.action === 'close' ? 'Priya can keep the settings result and ask the release owner for the approval history.' : 'The ticket stays open until the next reading addresses this gap.'}</p>
      </details>
      <button type="button">${current === settingsReads.at(-1) ? 'Replay from 09:00' : 'Review the next reading'}</button>`;
    result.querySelector('button').addEventListener('click',()=>{
      const index = (settingsReads.indexOf(current) + 1) % settingsReads.length;
      select(settingsReads[index]);
      times[index].focus();
    });
    result.scrollIntoView({block:'nearest'});
  }));
  select(settingsReads[0]);
}
