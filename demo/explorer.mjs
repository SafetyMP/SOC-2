// Read only the bundled fixture and fixed examples. No uploads, storage or provider calls.
import {
  collectionRequest, escapeHTML as h, filterControls, nextAction, parseWorkspaceImport, pilotHours,
  reviewedEvidenceHandoff,
  prioritySort, projectLink, reviewWorkpaper, settingsHandoff, settingsReads, summarize
} from './model.mjs';
import { compareRelease, releaseExample } from './release.mjs';

function settings(index) {
  const read = settingsReads[index];
  const result = settingsHandoff(read);
  return [result.title, read.results.map((status, i) =>
    ['Protection', 'Reviews and checks', 'Workflow'][i] + ' · ' + status).join('\n'), result.task];
}

function draft(key) {
  const prior = releaseExample({review:'matched'});
  const current = releaseExample({review:key === 'stale' ? 'stale' : 'matched',
    build:key === 'mapped' ? 'squash' : 'direct'});
  if (key === 'revised') current.build.sha256 = current.deployment.sha256 =
    releaseExample({deployment:'changed'}).deployment.sha256;
  const result = compareRelease(prior, current, 'sent');
  return ['Earlier reply sent · ' + result.disposition, result.customer,
    'Only an earlier supported packet for the same repository, change, author, candidate, release and environment can serve as the baseline.'];
}

function workpaper(key) {
  const [scope, packet] = key.split('/');
  const result = reviewWorkpaper(scope, packet, 'supported');
  return [result.accepted ? 'Claim supported' : 'Do not confirm', result.feedback,
    'A June event trace, one production file and an entire period require different records.'];
}

function handoff(key) {
  if (key === 'request') return ['Request a period review', collectionRequest('quarter')];
  const source = key === 'mismatch' ? 'release' : 'quarter';
  const finding = reviewedEvidenceHandoff('quarter', source, 'matched', 'supported');
  return ['Reviewed handoff', finding];
}

function estimate(key) {
  const result = pilotHours({repositories:Number(key),manualMinutes:45,collectorMinutes:15,setupHours:6});
  return [Math.abs(result.saved) + (result.saved < 0 ? ' extra hours' : ' hours saved') + ' in the model', result.manual + ' h manual · ' + result.collector + ' h with setup',
    'Three monthly runs at 45 vs 15 minutes per repository, plus 6 hours of setup. These are assumptions, not measured savings.'];
}

function queue(key, sample) {
  const filters = key === 'attention' ? {attention:true} : key === 'unwired' ? {status:'UNWIRED'} : {query:key};
  const matches = prioritySort(filterControls(sample.controls, filters));
  const first = matches[0];
  return [matches.length + ' matches · highest priority first',
    first.id + ' · ' + first.status + '\n' + first.title, nextAction(first)];
}

function workspace(key, sample) {
  const finding = sample.controls.find(c => c.status === 'FAIL');
  const note = {owner:'Priya', progress:'Ready for recheck', note:'Request another reading.', status:'PASS'};
  const review_notes = {[key === 'invalid' ? 'CTRL-UNKNOWN' : finding.id]:note};
  const report = key === 'local' ? {mode:'github'} : sample;
  try {
    const restored = parseWorkspaceImport({format:'soc2-workspace-review-v1', report, review_notes});
    const verdict = restored.report.controls.find(c => c.id === finding.id).status;
    return ['Review restored · ' + verdict, finding.id + ' · ' + restored.notes[finding.id].progress,
      'The parser kept the owner and progress. It discarded the attempted PASS in the note.'];
  } catch (error) {
    return ['Import blocked', error.message, 'This test uses a synthetic object in memory. No file was read.'];
  }
}

function weights(key, sample) {
  const controls = sample.controls.map(c => {
    if (key === 'waive' && c.id === 'CTRL-ACCESS-003') return {...c, status:'EXCEPTION'};
    if (key === 'expire' && c.id === 'CTRL-BKP-001') return {...c, status:'EXPIRED'};
    return c;
  });
  const s = summarize(controls);
  return [s.wired_count + ' of ' + s.catalog_count + ' controls evaluated',
    'Clean weight ' + s.clean_weight + '/' + s.total_weight + '\nEffective weight ' + s.effective_weight + '/' + s.total_weight,
    'Only PASS counts as clean. Effective weight also includes EXCEPTION. UNWIRED stays outside both denominators.'];
}

function mapping(key, sample) {
  const c = sample.controls.find(c => c.id === key);
  return [c.id + ' · ' + c.status, c.title + '\nSOC 2 · ' + (c.soc2.join(', ') || 'No mapping') + '\nISO 27001 · ' + (c.iso27001.join(', ') || 'No mapping'),
    'Snapshot only. The local packager reads the latest locker records, applies expiry and waivers, then groups results by framework.'];
}

// For Python-only tools, show expected outcomes from fixed cases instead of
// reimplementing the collectors, rules or storage contracts in JavaScript.
export const areas = {
  settings: {
    label:'GitHub settings', prompt:'Collection time · UTC', choices:{0:'09:00 · one approval',1:'11:00 · workflow unreadable',2:'14:00 · all three observed'},
    run:settings, mode:'Browser · synthetic dated readings',
    detail:'The local assessor uses gh to read one repository’s default branch protection, review and status rules, and active Actions workflow inventory. It reconciles classic rules and effective rules. Unreadable data stays MISSING. No release history or sample waivers enter these three checks.',
    verify:'python3 scripts/test_assess_github.py',
    links:['scripts/assess_github.py','sensors/github_assessment.py','policies/change_mgmt/branch_protection_enforced.rego','policies/change_mgmt/ci_required.rego','sensors/test_github_assessment.py','scripts/test_assess_github.py']
  },
  release: {
    label:'Release and reply', prompt:'New record', choices:{mapped:'Equivalent squash merge',stale:'Old approval',revised:'Rebuilt and deployed different bytes'},
    run:draft, mode:'Browser · shared release evaluator',
    detail:'The offline Node CLI checks one sanitized release-v1 packet or compares two. Eligibility, distinct reviewers, approval timing, mapped builds and deployment digests matter. Prior correspondence chooses retain, hold, verify or correct. The CLI separates private findings from the draft and never sends it.',
    verify:'node --test demo/release.test.mjs demo/reply.test.mjs',
    links:['demo/release.mjs','demo/reply.mjs','scripts/review-release.mjs','demo/release.test.mjs','demo/reply.test.mjs']
  },
  period: {
    label:'June and quarterly review', prompt:'Test a confirmation', choices:{'release/exception':'June · late approval','release/matched':'June · matching events','quarter/missing':'Quarter · register gap','quarter/exception':'Quarter · short on approvals','quarter/matched':'Quarter · complete sample'},
    run:workpaper, mode:'Browser · synthetic workpaper',
    detail:'Trace a deployment to its merged change and timed reviews. For a quarter, reconcile the register with deployments before checking every other release. The timeline turns the finding into an evidence request, second review and handoff. It does not fetch a release population.',
    verify:'node --test demo/model.test.mjs', links:['demo/model.mjs','demo/release-panel.mjs','demo/app.js','demo/model.test.mjs']
  },
  handoff: {
    label:'Evidence requests', prompt:'Quarterly question', choices:{request:'Private request',mismatch:'Only June supplied',period:'Period sample returned'},
    run:handoff, mode:'Browser · simulated second review',
    detail:'Compare a request with the reviewed answer. The request omits private notes. Only an accepted workpaper can produce this case finding, and the handoff distinguishes the requested scope from the supplied record.',
    verify:'node --test demo/model.test.mjs', links:['demo/app.js','demo/model.mjs','demo/model.test.mjs']
  },
  pilot: {
    label:'Collection pilot', prompt:'Repositories', choices:{2:'2 repositories',4:'4 repositories',12:'12 repositories'},
    run:estimate, mode:'Browser · planning calculation',
    detail:'The timing model compares manual review and assisted collection. Changing the number of repositories spreads fixed setup cost over more checks. It cannot infer review quality or count unsupported customer replies.',
    verify:'node --test demo/model.test.mjs', links:['demo/model.mjs','demo/app.js','demo/model.test.mjs']
  },
  catalog: {
    label:'Catalog and action queue', prompt:'Filter bundled report', choices:{attention:'Needs attention',unwired:'Outside evaluation','CC8.1':'SOC 2 · CC8.1','A.8.24':'ISO · A.8.24'},
    run:queue, mode:'Browser · bundled report',
    detail:'Search the control library by domain, criterion, result or progress. The action queue prioritizes failures, missing evidence and expiry. The fixture exporter joins jobs with catalog metadata, fingerprints and source paths. It suppresses exact source links for modified inputs.',
    verify:'python3 scripts/test_export_workspace.py', links:['engine/catalog.py','engine/jobs.yaml','scripts/validate_catalog.py','scripts/export_workspace.py','demo/data/sample-report.json','scripts/test_export_workspace.py','demo/model.test.mjs']
  },
  viewer: {
    label:'Private review and notes', prompt:'Memory-only import', choices:{note:'Note tries to change a verdict',invalid:'Note for unknown control',local:'GitHub mode on public site'},
    run:workspace, mode:'Browser · public import rules',
    detail:'The loopback server exposes selected assets and one report or saved review. No upload endpoint. Private notes live in the tab until explicitly exported locally. Restoring a review never rewrites the source. A new observation is required to change a finding.',
    verify:'python3 scripts/test_serve_workspace.py', links:['scripts/serve_workspace.py','demo/app.js','demo/model.mjs','scripts/test_serve_workspace.py','demo/model.test.mjs']
  },
  score: {
    label:'Scoring and exceptions', prompt:'Hypothetical status', choices:{base:'Saved snapshot',waive:'Waive wildcard permission',expire:'Expire backup evidence'},
    run:weights, mode:'Browser · rescore a copy',
    detail:'The Python reference runner applies validity decay to passes and example waivers to failures. Here you supply the resulting status directly. Waivers never apply to the real assessor. The reference code does not authenticate approvers and can accept absent or malformed expiry dates.',
    verify:'python3 engine/test_waivers.py', links:['engine/scorer.py','engine/waivers.py','examples/exceptions/CTRL-ACCESS-003.yaml','engine/test_scorer.py','engine/test_waivers.py']
  },
  policy: {
    label:'Policy evaluation', prompt:'Policy input', mode:'Local · Python and OPA/Rego',
    choices:{empty:'Wrong collection',tagged:'One tagged denial',unknown:'Unknown control tag'},
    cases:{
      empty:['MISSING','An unrelated nonempty array cannot satisfy a policy’s required evidence collection.'],
      tagged:['Targeted failure','A denial naming one configured control fails that control. Its sibling can pass with valid, otherwise clear evidence.'],
      unknown:['Incomplete attribution','An unconfigured tag preserves known failures and leaves uncertain sibling results MISSING.']
    },
    detail:'Python and Rego inspect the same payload. Jobs cover MFA, wildcard permissions, encryption and production keys, TLS, audit logs, backups, branch rules, workflows and plan approval. Empty input or evaluator errors cannot pass.',
    verify:'python3 engine/test_evaluator.py',
    links:['engine/evaluator.py','engine/control_attribution.py','policies/lib/payload.rego','engine/jobs.yaml','engine/test_evaluator.py','policies/lib/payload_test.rego']
  },
  inputs: {
    label:'Fixture and sensor modes', prompt:'Evidence source', mode:'Local · reference paths',
    choices:{offline:'Synthetic jobs',docs:'Procedural manifest',live:'Legacy live or organization mode'},
    cases:{
      offline:['Fixture run','engine.run or soc2-score evaluates configured jobs, records evidence and applies reference overlays. The fixture exporter uses temporary storage instead.'],
      docs:['Document check','Missing, empty or escaping document paths and missing review dates yield MISSING. At the due instant a present document is EXPIRED. Contents and signatures remain unchecked.'],
      live:['Mixed inputs','--live substitutes GitHub jobs. Adding --org reads public repositories of the origin owner. The separate sensor supports repeated --repo or --owner and visibility filters. Other jobs and waivers can still affect the runner.']
    },
    detail:'Choose the dedicated assessor for a real repository. Cloud inventory, Kubernetes and code-scanning collectors are outside the implemented workflow. These examples make no API calls.',
    verify:'python3 sensors/test_procedural.py', links:['engine/run.py','sensors/github.py','sensors/procedural.py','examples/procedural/manifests.yaml','sensors/test_github.py','sensors/test_procedural.py']
  },
  terraform: {
    label:'Terraform plan gate', prompt:'Gate condition', mode:'Local · Terraform plan and OPA',
    choices:{warn:'Violation · warn',enforce:'Violation · enforce',empty:'Missing evidence · either mode'},
    cases:{
      warn:['Exit 0 · findings','The sample plan includes an unencrypted database and an unapproved production change. Warnings leave both findings visible.'],
      enforce:['Exit 1 · blocked','A policy violation fails the gate. The script never applies infrastructure changes.'],
      empty:['Exit 1 · MISSING','Both modes require usable evidence. A missing resource collection cannot produce a clean verdict.']
    },
    detail:'The normalizer walks nested modules, associates S3 encryption records with their owner, reads RDS and disk settings, and records plan mutations. The default gate checks encryption and change approval. IAC_PAYLOAD accepts normalized JSON instead of planning.',
    verify:'python3 engine/test_iac_gate.py', links:['scripts/iac_gate.sh','sensors/terraform.py','sensors/s3_binding.py','engine/iac_gate.py','examples/terraform/main.tf','sensors/test_terraform.py','engine/test_iac_gate.py']
  },
  custody: {
    label:'Locker and record integrity', prompt:'Storage operation', mode:'Local · reference utilities',
    choices:{record:'Store and retrieve',chain:'Verify hash chain',remote:'Optional Compose push'},
    cases:{
      record:['Local JSON','A fingerprint binds the payload bytes, status and findings. A local get reads the record without independently rechecking its fingerprint.'],
      chain:['Batch head','The chain verifier can detect changes against a trusted head. The reference runner keeps its head locally without an external witness.'],
      remote:['Development only','--push uses the local S3-compatible service and known demo root credentials. Versioning and governance retention do not establish independent custody. Never use real evidence here.']
    },
    detail:'These utilities are separate from the private assessor. There is no scheduled replication, external transparency service or production custody guarantee.',
    verify:'python3 evidence/test_log.py', links:['engine/locker.py','evidence/log.py','docker-compose.yml','examples/locker/build-source.sh','engine/test_locker.py','evidence/test_log.py']
  },
  mapping: {
    label:'Framework packages', prompt:'Inspect a control mapping',
    run:mapping, mode:'Browser · fixture references only',
    detail:'The separate Python packager writes unsigned Markdown and JSON for SOC 2 and ISO 27001, optionally evaluated as of a date. It does not consume the private assessor’s evidence.json or certify compliance.',
    verify:'python3 evidence/test_packaging.py', links:['evidence/packaging.py','engine/catalog.py','demo/data/sample-report.json','evidence/test_packaging.py']
  },
  checks: {
    label:'Verification and delivery', prompt:'Check family', mode:'Local and CI · no execution here',
    choices:{lean:'Lean models',suite:'Offline verification',publish:'Pages deployment'},
    cases:{
      lean:['Finite comparisons','Check generated verdicts, policy rows, control attribution and S3 ownership against Python. Compare workflow inventories and release decisions with selected cases. These checks cannot validate external facts.'],
      suite:['Repository checks','verify.sh checks catalog references, Rego, Python, browser models, public metadata, index links, Compose bindings and a warning-mode sample plan. Terraform may need provider downloads.'],
      publish:['Public allowlist','After verification on main, the deployment stages explicit static assets and the synthetic report. No collector, private workpaper or live service is published.']
    },
    detail:'Catalog and policy jobs validate the library. The infrastructure workflow runs on relevant changes. The demo workflow checks generated logic, browser and local adapters before deployment.',
    verify:'./scripts/check-lean.sh', links:['demo/explorer.mjs','demo/explorer.test.mjs','scripts/check-lean.sh','scripts/check-release.mjs','lean/ReleaseEvidence.lean','scripts/verify.sh','.github/workflows/demo.yml','scripts/check_repository.py','scripts/test_check_repository.py']
  }
};

export function choicesFor(area, sample) {
  if (area !== areas.mapping) return area.choices;
  return Object.fromEntries(sample.controls.map(c => [c.id, c.id + ' · ' + c.title]));
}

export function inspection(area, key, sample) {
  if (!Object.hasOwn(choicesFor(area, sample),key)) throw Error('Unknown example.');
  const [title, output, note] = area.run ? area.run(key, sample) : area.cases[key];
  return `<div class="inspect-result">
    <small>${h(area.run ? area.mode : 'Expected behavior · ' + area.mode)}</small>
    <strong>${h(title)}</strong><span>${h(output)}</span>
  </div>${note ? '<p>' + h(note) + '</p>' : ''}`;
}

const options = items => Object.entries(items).map(([key, label]) =>
  `<option value="${h(key)}">${h(label)}</option>`).join('');

export function mountExplorer(container, sample) {
  if (sample?.mode !== 'fixture') return;
  const section = document.createElement('section');
  section.className = 'soc-explorer';
  section.setAttribute('aria-labelledby','scope-title');
  section.innerHTML = `<h2 id="scope-title">Explore the project</h2>
    <p>Inspect another workflow without changing Priya’s reply. Browser examples use fictional records. Local tools show expected behavior only.</p>
    <label for="scope-area">Workflow</label><select id="scope-area">${options(Object.fromEntries(
      Object.entries(areas).map(([key, item]) => [key, item.label])))}</select>
    <label for="scope-input"></label><select id="scope-input"></select>
    <div role="status" id="scope-result"></div><div id="scope-more"></div>`;
  const area = section.querySelector('#scope-area');
  const input = section.querySelector('#scope-input');
  const result = section.querySelector('#scope-result');
  function update() {
    result.innerHTML = inspection(areas[area.value], input.value, sample);
  }
  function select() {
    const item = areas[area.value];
    section.querySelector('label[for="scope-input"]').textContent = item.prompt;
    input.innerHTML = options(choicesFor(item, sample));
    section.querySelector('#scope-more').innerHTML = `<p>${h(item.detail)}</p>
      <p><b>Check locally</b> <code>${h(item.verify)}</code></p>
      <div class="inspect-links">${item.links.map(path => projectLink(path, path.split('/').at(-1))).join(' ')}</div>`;
    update();
  }
  area.addEventListener('change', select);
  input.addEventListener('change', update);
  select();
  container.append(section);
  if (container.id === 'inspect-proof') {
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.textContent = 'Explore all workflows ↓';
    jump.addEventListener('click', () => {
      area.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
    });
    container.querySelector('summary').after(jump);
  }
}
