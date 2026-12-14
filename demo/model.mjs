export const STATUSES = ['PASS', 'FAIL', 'MISSING', 'EXPIRED', 'EXCEPTION', 'UNWIRED'];
export const ATTENTION = ['FAIL', 'MISSING', 'EXPIRED'];
export const REVIEW_PROGRESS = ['Not started', 'In progress', 'Ready for recheck'];
export const GITHUB_CONTROL_IDS = ['CTRL-CHG-001', 'CTRL-CHG-002', 'CTRL-CHG-008'];
export const LABELS = {PASS:'Passing', FAIL:'Needs attention', MISSING:'Missing evidence', EXPIRED:'Expired evidence', EXCEPTION:'Accepted exception', UNWIRED:'Not evaluated'};
export const DOMAINS = {access_control:'Access control',access:'Access control',encryption:'Encryption',network:'Network security',logging:'Audit logging',change_mgmt:'Change management',backup:'Backup & recovery',procedural:'Governance',governance:'Governance',vulnerability_mgmt:'Vulnerability management'};
export function domainLabel(domain) { return DOMAINS[domain] || domain.replaceAll('_',' ').replaceAll('-',' ').replace(/^./, c=>c.toUpperCase()); }
export function escapeHTML(value) { return String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
// Only static project paths belong here. No evidence or URL state leaves the page.
export function projectLink(path = '', label = path || 'SafetyMP/SOC-2') {
  const root = 'https://github.com/SafetyMP/SOC-2';
  const href = path ? root + '/blob/main/' + path : root;
  return `<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHTML(label)} (opens GitHub in a new tab)">${escapeHTML(label)}&nbsp;↗</a>`;
}

export function summarize(controls) {
  const wired = controls.filter(c=>c.status !== 'UNWIRED');
  const weight = list=>list.reduce((sum,c)=>sum+c.criticality,0);
  const total = weight(wired), clean = weight(wired.filter(c=>c.status==='PASS'));
  const effective = weight(wired.filter(c=>['PASS','EXCEPTION'].includes(c.status)));
  return {catalog_count:controls.length,wired_count:wired.length,unwired_count:controls.length-wired.length,counts:Object.fromEntries(STATUSES.map(s=>[s,controls.filter(c=>c.status===s).length])),clean_ratio:total?clean/total:0,effective_ratio:total?effective/total:0,total_weight:total,clean_weight:clean,effective_weight:effective};
}
function text(value, max=20000) { return typeof value==='string' && value.length<=max; }
function textList(value) { return Array.isArray(value) && value.length<=200 && value.every(v=>text(v)); }
export function validateReport(input) {
  if (!input || input.schema_version!==1 || !['fixture','github'].includes(input.mode) || !text(input.title,200) || !text(input.generated_at,100) || !Number.isFinite(Date.parse(input.generated_at)) || !text(input.as_of,100) || !Number.isFinite(Date.parse(input.as_of)) || (input.source_commit!==null && !/^[a-f0-9]{40}$/.test(input.source_commit)) || !Array.isArray(input.controls) || !input.controls.length || input.controls.length>1000) throw new Error('Choose a version 1 fixture or local GitHub assessment report.');
  const ids = new Set();
  for (const c of input.controls) {
    if (!c || !text(c.id,100) || !/^CTRL-[A-Z0-9-]+$/.test(c.id) || ids.has(c.id) || !text(c.title,500) || !text(c.domain,100) || !STATUSES.includes(c.status) || !Number.isInteger(c.criticality) || c.criticality<1 || c.criticality>3 || !textList(c.findings) || !textList(c.soc2) || !textList(c.iso27001) || !text(c.guidance) || !text(c.kind,100)) throw new Error('The report contains an invalid control. No data was imported.');
    if (c.source!=null && (typeof c.source!=='object' || ['sensor','query','payload'].some(k=>c.source[k]!=null && !text(c.source[k])))) throw new Error('The report contains an invalid evidence source.');
    for (const k of ['valid_until','collected_at','fingerprint','owner']) if(c[k]!=null && !text(c[k])) throw new Error('The report contains invalid evidence metadata.');
    if (c.waiver!=null && (typeof c.waiver!=='object' || ['approver','reason','expires'].some(k=>c.waiver[k]!=null && !text(c.waiver[k])))) throw new Error('The report contains invalid exception metadata.');
    if(c.evidence_status!=null && !STATUSES.includes(c.evidence_status)) throw new Error('The report contains an invalid collected verdict.');
    ids.add(c.id);
  }
  if(input.mode==='github') return validateGitHubReport(input);
  if(input.target!=null || input.assessment?.kind==='github-repository') throw new Error('A fixture report cannot contain a real repository assessment target.');
  // Recompute from measured verdicts; never trust supplied percentages.
  return {...input, summary:summarize(input.controls)};
}
function plainRecord(value) {
  return value!==null && typeof value==='object' && !Array.isArray(value) &&
    [Object.prototype,null].includes(Object.getPrototypeOf(value));
}
function validateGitHubReport(input) {
  const target=input.target, assessment=input.assessment;
  const repositoryPattern=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9_.-]{1,100}$/;
  if(input.source_commit!==null || !plainRecord(target) || target.host!=='github.com' ||
     !text(target.repository,140) || !repositoryPattern.test(target.repository) ||
     ['.','..'].includes(target.repository.split('/')[1]) ||
     !(target.branch===null || (text(target.branch,1000) && target.branch.length>0 && !/[\u0000-\u001f\u007f]/.test(target.branch))) ||
     !(target.commit===null || (text(target.commit,40) && /^[a-f0-9]{40}$/.test(target.commit))) ||
     ![null,'public','private','internal'].includes(target.visibility)) {
    throw new Error('The GitHub report contains an invalid repository target or source reference.');
  }
  if(!plainRecord(assessment) || assessment.kind!=='github-repository' ||
     !Array.isArray(assessment.control_ids) || assessment.control_ids.length!==GITHUB_CONTROL_IDS.length ||
     new Set(assessment.control_ids).size!==GITHUB_CONTROL_IDS.length ||
     !assessment.control_ids.every(id=>GITHUB_CONTROL_IDS.includes(id)) || !textList(assessment.limitations) ||
     (assessment.incomplete!=null && typeof assessment.incomplete!=='boolean')) {
    throw new Error('The GitHub report must declare exactly the three supported repository checks.');
  }
  const assessed=new Set();
  for(const c of input.controls) {
    for(const key of ['evidence_id','check_scope','scope_reason']) if(c[key]!=null && !text(c[key])) throw new Error('The GitHub report contains invalid check metadata.');
    if(c.waiver!==null) throw new Error('GitHub repository reports cannot apply fixture exceptions.');
    if(GITHUB_CONTROL_IDS.includes(c.id)) {
      if(!['PASS','FAIL','MISSING'].includes(c.status) || c.kind!=='technical' ||
         !plainRecord(c.source) || c.source.sensor!=='github-api' || c.source.payload!=='evidence.json' ||
         (c.evidence_status!=null && c.evidence_status!==c.status)) {
        throw new Error('A GitHub repository check contains fixture or unsupported evidence.');
      }
      assessed.add(c.id);
    } else if(c.status!=='UNWIRED' || c.findings.length ||
              ['collected_at','valid_until','fingerprint','evidence_id','evidence_status'].some(key=>c[key]!=null) ||
              (c.source!=null && (!plainRecord(c.source) || ['sensor','query','payload'].some(key=>c.source[key]!=null)))) {
      throw new Error('A GitHub report cannot mix repository checks with fixture-derived results.');
    }
  }
  if(assessed.size!==GITHUB_CONTROL_IDS.length) throw new Error('The GitHub report is missing one or more supported repository checks.');
  if(input.caveats!=null && !textList(input.caveats)) throw new Error('The GitHub report contains invalid limitations.');
  // Rebuild the real report from known fields. Tokens, raw provider responses,
  // and other unknown baggage must not survive into browser review exports.
  const controls=input.controls.map(c=>({
    id:c.id,title:c.title,domain:c.domain,status:c.status,criticality:c.criticality,kind:c.kind,
    soc2:[...c.soc2],iso27001:[...c.iso27001],guidance:c.guidance,owner:c.owner??null,
    source:c.source==null?null:{sensor:c.source.sensor??null,query:c.source.query??null,payload:c.source.payload??null},
    findings:[...c.findings],valid_until:c.valid_until??null,collected_at:c.collected_at??null,
    fingerprint:c.fingerprint??null,evidence_id:c.evidence_id??null,evidence_status:c.evidence_status??null,
    waiver:null,...(c.check_scope!=null?{check_scope:c.check_scope}:{}),...(c.scope_reason!=null?{scope_reason:c.scope_reason}:{})
  }));
  return {schema_version:1,mode:'github',title:input.title,generated_at:input.generated_at,as_of:input.as_of,
    source_commit:null,target:{host:'github.com',repository:target.repository,branch:target.branch,commit:target.commit,visibility:target.visibility},
    source_state:'local-github-collection',
    assessment:{kind:'github-repository',control_ids:[...assessment.control_ids],limitations:[...assessment.limitations],incomplete:assessment.incomplete===true||controls.some(c=>c.status==='MISSING')},
    controls,summary:summarize(controls),caveats:[...(input.caveats??[])]};
}
export function isLocalWorkspace(locationLike) {
  let location=locationLike;
  if(typeof locationLike==='string') {try {location=new URL(locationLike);}catch {return false;}}
  if(!location || !['http:','https:'].includes(location.protocol) || typeof location.hostname!=='string') return false;
  const hostname=location.hostname.toLowerCase().replace(/^\[(.*)\]$/,'$1');
  return ['127.0.0.1','localhost','::1'].includes(hostname);
}
export function reviewProgress(note) {
  return plainRecord(note) && Object.hasOwn(note,'progress') && REVIEW_PROGRESS.includes(note.progress)?note.progress:'Not started';
}
export function parseWorkspaceImport(input,{allowReal=false}={}) {
  if(!plainRecord(input)) throw new Error('Choose an assessment report or an exported workspace review.');
  const candidate=Object.hasOwn(input,'format')?input.report:input;
  if(candidate?.mode==='github' && allowReal!==true) throw new Error('Real repository reports open only in local workspace. Run python3 scripts/serve_workspace.py --report /path/to/report.json.');
  if(!Object.hasOwn(input,'format')) return {report:validateReport(input),notes:null};
  if(input.format!=='soc2-workspace-review-v1') throw new Error('This workspace review format is not supported.');
  const report=validateReport(input.report);
  return {report,notes:validateReviewNotes(input.review_notes,report)};
}
export function validateReviewNotes(input,report) {
  if(!plainRecord(input)) throw new Error('The review notes must be a control ID map. No data was imported.');
  const ids=new Set(report.controls.map(c=>c.id)), notes=Object.create(null);
  for(const [id,note] of Object.entries(input)) {
    if(!ids.has(id)) throw new Error('A review note refers to a control outside this report. No data was imported.');
    if(!plainRecord(note) || !Object.hasOwn(note,'owner') || !text(note.owner,100) ||
       !Object.hasOwn(note,'note') || !text(note.note,3000) ||
       !Object.hasOwn(note,'progress') || !REVIEW_PROGRESS.includes(note.progress) ||
       ['__proto__','prototype','constructor'].some(key=>Object.hasOwn(note,key)) ||
       (Object.hasOwn(note,'updated_at') && (!text(note.updated_at,100) || !Number.isFinite(Date.parse(note.updated_at))))) {
      throw new Error('The review contains invalid notes. No data was imported.');
    }
    // Copy planning fields only. Imported verdict-like fields cannot enter notes
    // or overwrite the separately validated report, and no input object is mutated.
    notes[id]={owner:note.owner,note:note.note,progress:note.progress};
    if(Object.hasOwn(note,'updated_at')) notes[id].updated_at=note.updated_at;
  }
  return notes;
}
export function filtersForPage(filters,page) { return {...filters,status:page==='attention' && !ATTENTION.includes(filters.status)?'all':filters.status}; }
export function filterControls(controls,{query='',status='all',domain='all',attention=false,progress='all',notes={}}={}) {
  const q=query.trim().toLowerCase();
  return controls.filter(c=>(!attention || ATTENTION.includes(c.status)) && (status==='all'||c.status===status) && (domain==='all'||c.domain===domain) && (progress==='all'||reviewProgress(notes?.[c.id])===progress) && (!q || [c.id,c.title,domainLabel(c.domain),...c.soc2,...c.iso27001,...c.findings].join(' ').toLowerCase().includes(q)));
}
export function prioritySort(controls) { const order={FAIL:0,MISSING:1,EXPIRED:2,EXCEPTION:3,PASS:4,UNWIRED:5}; return [...controls].sort((a,b)=>order[a.status]-order[b.status]||b.criticality-a.criticality||a.id.localeCompare(b.id)); }
export function sourceURL(commit,path) { return /^[a-f0-9]{40}$/.test(commit) && typeof path==='string' && /^[a-zA-Z0-9_./-]+$/.test(path) && !path.split('/').includes('..') && !path.startsWith('/') ? `https://github.com/SafetyMP/SOC-2/blob/${commit}/${path}` : null; }
export function nextAction(c) {
  if(c.status==='UNWIRED') return 'This catalog control has no evaluation in this snapshot. Implement and test its policy and sensor before including it in readiness.';
  if(c.status==='PASS') return 'Keep the evidence current. Recollect and rerun the local assessment after a system change or before the evidence expires.';
  if(c.status==='EXCEPTION') return 'Review the compensating control and exception expiry. An accepted exception contributes to effective readiness, but never to clean readiness.';
  if(c.status==='EXPIRED') return 'Refresh the source evidence and its review date, then rerun the local assessment. An expired result cannot count as passing.';
  if(c.status==='MISSING' && c.kind!=='technical') return 'Provide the non-empty repository document referenced in the procedural manifest, verify its review due date, then rerun. File presence and dates do not verify approval or document quality.';
  if(c.id==='CTRL-ACCESS-001') return 'Enroll the affected human or privileged identity in MFA, refresh the sensor payload, and rerun the assessment to verify the change.';
  if(c.id==='CTRL-ACCESS-003') return 'Replace wildcard actions and resources with scoped permissions. Refresh the sensor payload and rerun; a time-boxed exception is not a clean pass.';
  return 'Inspect the finding and the control guidance below. Correct the source configuration or missing evidence, then collect and evaluate again.';
}

// One pass per repository in each of the three monthly pilot cycles.
export function pilotHours({repositories, manualMinutes, collectorMinutes, setupHours}) {
  const inputs = [repositories, manualMinutes, collectorMinutes, setupHours];
  if (!inputs.every(Number.isFinite) || inputs.some(value => value < 0) ||
      !Number.isInteger(repositories) || repositories < 1) return null;
  const collections = 3 * repositories;
  const manual = collections * manualMinutes / 60;
  const collector = setupHours + collections * collectorMinutes / 60;
  return {manual, collector, saved: manual - collector, threshold: setupHours * 60 / collections};
}

// Decisions apply only to the fictional customer request. They never alter report controls.
export const evidenceActions = {
  snapshot: 'Send the settings snapshot',
  release: 'Request the release record',
  quarter: 'Sample the quarter'
};

// Alternative synthetic returns for the same release, shown independently.
export const releasePackets = {
  matched: {label: 'Packet A', events: [
    {time: '09:12', reviewer: 'Lee', pr: 62, event: 'Reviewer Lee approved PR #62'},
    {time: '09:24', reviewer: 'Chen', pr: 62, event: 'Reviewer Chen approved PR #62'},
    {time: '09:30', kind: 'merge', pr: 62, commit: '7c4f9ac', event: 'PR #62 merged as commit 7c4f9ac'},
    {time: '09:46', kind: 'deploy', release: 'REL-204', commit: '7c4f9ac', event: 'Release REL-204 deployed commit 7c4f9ac'}
  ]},
  missing: {label: 'Packet B', events: [
    {time: '09:46', event: 'Release ticket REL-204 marked deployed. Commit and pull request fields are empty.'}
  ]},
  exception: {label: 'Packet C', events: [
    {time: '09:12', reviewer: 'Lee', pr: 62, event: 'Reviewer Lee approved PR #62'},
    {time: '09:30', kind: 'merge', pr: 62, commit: '7c4f9ac', event: 'PR #62 merged as commit 7c4f9ac'},
    {time: '09:37', reviewer: 'Chen', pr: 62, event: 'Reviewer Chen approved PR #62'},
    {time: '09:46', kind: 'deploy', release: 'REL-204', commit: '7c4f9ac', event: 'Release REL-204 deployed commit 7c4f9ac'}
  ]}
};

// The independent delivery log defines the six releases in this hypothetical quarter.
export const quarterDeployments = ['REL-201','REL-202','REL-203','REL-204','REL-205','REL-206'];
const quarterSample = [
  {release: 'REL-201', approvals: ['Lee','Chen']},
  {release: 'REL-203', approvals: ['Patel','Lee']},
  {release: 'REL-205', approvals: ['Chen','Patel']}
];
export const quarterPackets = {
  matched: {label: 'Packet D', register: quarterDeployments, sample: quarterSample},
  missing: {label: 'Packet E', register: quarterDeployments.filter(id => id !== 'REL-204'), sample: []},
  exception: {label: 'Packet F', register: quarterDeployments, sample: [
    quarterSample[0], {...quarterSample[1], approvals: ['Patel']}, quarterSample[2]
  ]}
};

export const evidenceReturns = {
  release: {
    pending: 'Waiting for the release owner',
    ...Object.fromEntries(Object.entries(releasePackets).map(([key, packet]) => [key, packet.label]))
  },
  quarter: {
    pending: 'Waiting for the change owner',
    ...Object.fromEntries(Object.entries(quarterPackets).map(([key, packet]) => [key, packet.label]))
  }
};

const initialDisposition = {
  settings: {
    snapshot: ['Answer the configuration question', 'Compliance lead', 'Attach the dated settings record with both repository names.'],
    release: ['Release review exceeds the request', 'Compliance lead', 'Answer the settings question with the dated observation. Ask whether the customer also needs release-specific evidence.'],
    quarter: ['Period sampling exceeds the request', 'Compliance lead', 'Send the settings observation and ask whether the customer also needs evidence of operation over time.']
  },
  release: {
    snapshot: ['Release request stays open', 'Release owner', 'Obtain the deployed commit, the merged pull request and approvals dated before merge.'],
    release: ['Collect the release evidence', 'Release owner', 'Trace the deployed commit to the pull request and compare each approval timestamp with its merge time.'],
    quarter: ['The named release still needs a trace', 'Release owner', 'Identify the named release and its pull request. A period sample can omit this particular change.']
  },
  quarter: {
    snapshot: ['Period request stays open', 'Change owner', 'Identify the changes deployed during the quarter and the evidence held for each.'],
    release: ['One release cannot cover the quarter', 'Change owner', 'Reconcile the quarter’s release population, agree the sample and obtain records for selected changes.'],
    quarter: ['Plan the period review', 'Change owner', 'Agree the period and sampling method with the reviewer. Reconcile the release list and retrieve the selected approval records.']
  }
};

function releaseClaim(packet) {
  const linked = linkedRelease(packet.events);
  if (!linked) return 'The release trace is incomplete. We cannot identify who approved REL-204 until its deployment and pull request are linked.';
  const {merge, approvals} = linked;
  const signoffs = approvals.map(row => {
    const timing = row.time < merge.time ? 'before merge' : row.time > merge.time ? 'after merge' : 'in the recorded merge minute';
    return `${row.reviewer} approved at ${row.time} UTC (${timing}).`;
  });
  return `REL-204 deployed commit ${merge.commit} from PR #${merge.pr}, which merged at ${merge.time} UTC. ${signoffs.join(' ')}`;
}

const quarterClaims = {
  matched: 'Each change in the agreed sample has two documented approvals. This conclusion applies to the tested sample.',
  missing: 'The quarter’s register is incomplete. REL-204 appears in the delivery log without a corresponding register entry. The sample remains open.',
  exception: 'For REL-203, the packet documents one of the two required approvals before merge. Whether a second approval occurred before merge is unknown. Changes outside the sample remain untested.'
};

export function evidenceDecision(scope, action, returned = 'pending') {
  if (!Object.hasOwn(initialDisposition, scope) || !Object.hasOwn(evidenceActions, action)) return null;
  if (action !== 'snapshot' && !Object.hasOwn(evidenceReturns[action], returned)) return null;
  const [title, owner, next] = initialDisposition[scope][action];
  const observation = 'At collection, both fixture repositories required two reviews.';
  const scopeLimits = {
    settings: '',
    release: ' The reviewers for REL-204 remain unconfirmed.',
    quarter: ' The April–June population and sampled approvals still need review.'
  };
  const baseline = {title, owner, next, claim: observation + scopeLimits[scope], simulated: false};
  if (action === 'snapshot' || returned === 'pending') return baseline;

  const finding = action === 'release' ? releaseClaim(releasePackets[returned]) : quarterClaims[returned];
  if (scope !== action) {
    // The preparer records the packet finding separately from the reply to the customer’s request.
    return {...baseline, simulated: true, packetFinding: finding};
  }
  const result = {simulated: true, claim: finding, packetFinding: finding};
  if (returned === 'missing') return {...result, title: 'Evidence gap remains open',
    owner: action === 'release' ? 'Release owner' : 'Change owner',
    next: action === 'release' ? 'Obtain the deployed commit and its approval trail.' : 'Reconcile the deployment list against the register before selecting a sample.'};
  if (returned === 'exception' && action === 'quarter') return {...result, title: 'Request the missing sample evidence', owner: 'Change owner',
    next: 'Retrieve the second approval record for REL-203 or disclose the evidence gap to the compliance lead.'};
  if (returned === 'exception') return {...result, title: 'Escalate the observed exception', owner: 'Change owner',
    next: 'Preserve the timestamps and check whether a documented exception covered this release.'};
  return {...result, title: action === 'release' ? 'Answer for this release' : 'Report the sample results', owner: 'Compliance lead',
    next: action === 'release' ? 'Provide the dated trace for the named release.' : 'Disclose the dates, population reconciliation, selection method and tested results. The independent auditor determines any examination conclusion.'};
}

// A mark describes only the records in this synthetic working paper.
function linkedRelease(events) {
  const deployment = events.find(row => row.kind === 'deploy' && row.release === 'REL-204');
  const merge = deployment?.commit && events.find(row => row.kind === 'merge' && row.commit === deployment.commit);
  if (!merge?.pr) return null;
  const approvals = events.filter(row => row.reviewer && row.pr === merge.pr);
  const before = new Set(approvals.filter(row => row.time < merge.time).map(row => row.reviewer));
  const late = approvals.find(row => row.time > merge.time && !before.has(row.reviewer));
  return {merge, approvals, before, late};
}

function releaseReading(packet) {
  const linked = linkedRelease(packet.events);
  if (!linked) return ['gap', 'Ask the release owner to link REL-204 to its merged pull request before identifying its reviewers.'];
  const {merge, before, late} = linked;
  if (before.size >= 2) return ['supported', `${[...before].join(' and ')} approved PR #${merge.pr} before its ${merge.time} merge. Cite this trace for REL-204.`];
  if (before.size === 1 && late) return ['exception', `${late.reviewer} approved at ${late.time}, after the ${merge.time} merge. Send the timing deviation to the change owner.`];
  return ['gap', `The packet documents ${before.size} distinct premerge reviewer${before.size === 1 ? '' : 's'}. Ask for the outstanding approval evidence.`];
}

function quarterReading(packet) {
  const missing = quarterDeployments.find(id => !packet.register.includes(id));
  if (missing) return ['gap', `${missing} appears in the delivery log but has no register entry. Reconcile the population before drawing the sample.`];
  if (packet.register.length !== quarterDeployments.length) return ['gap', 'Resolve the extra register entries before drawing the sample.'];
  const selected = quarterDeployments.filter((_, index) => index % 2 === 0);
  for (const id of selected) {
    const rows = packet.sample.filter(row => row.release === id);
    if (rows.length !== 1) return ['gap', `Retrieve a single matched sample record for ${id}.`];
    const reviewers = new Set(rows[0].approvals);
    if (reviewers.size < 2) return ['gap', `${id} has ${reviewers.size} documented premerge reviewer${reviewers.size === 1 ? '' : 's'}. Ask the change owner for the outstanding evidence before describing this release.`];
  }
  if (packet.sample.length !== selected.length) return ['gap', 'Check the sampled releases against the agreed selection.'];
  return ['supported', `Both reviewers are documented for each of the ${selected.length} sampled releases. Limit the customer response to that sample.`];
}

export function reviewWorkpaper(action, packetKey, mark) {
  if (!['supported', 'gap', 'exception'].includes(mark)) return null;
  let reading;
  if (action === 'release' && Object.hasOwn(releasePackets, packetKey)) reading = releaseReading(releasePackets[packetKey]);
  else if (action === 'quarter' && Object.hasOwn(quarterPackets, packetKey)) reading = quarterReading(quarterPackets[packetKey]);
  else return null;
  const [expected, feedback] = reading;
  return {accepted: mark === expected, feedback};
}

// All event text comes from the synthetic packet definitions above.
export function packetTrace(scope,key) {
  if (scope === 'quarter') {
    const packet = quarterPackets[key];
    const missing = quarterDeployments.filter(id => !packet.register.includes(id));
    const rows = packet.sample.map(row => {
      const reviewers = [...new Set(row.approvals)];
      return `<li>${row.release} · ${reviewers.length} distinct premerge reviewer${reviewers.length === 1 ? '' : 's'} (${reviewers.join(', ')})</li>`;
    }).join('');
    return `<p>Deployment log: ${quarterDeployments.length} releases · Register: ${packet.register.length} changes.</p>${missing.length ? `<p>Unmatched: ${missing.join(', ')}. Obtain the missing register entry before selecting the sample.</p>` : `<ul>${rows}</ul>`}`;
  }
  const events = releasePackets[key].events;
  const linked = linkedRelease(events);
  if (!linked) return `<p>${events[0].event} The ticket cannot be joined to an approval trail.</p>`;
  return `<ol class="trace-events">${events.map(row => `<li><time>${row.time}</time> ${row.event}</li>`).join('')}</ol><p>${linked.before.size} distinct reviewer${linked.before.size===1?'':'s'} before the ${linked.merge.time} UTC merge.</p>`;
}

// The outgoing request is intentionally independent of the report, reviewer
// notes, and fixture findings. Fill identifiers in an approved private channel.
const collectionRequirements = Object.freeze({
  settings: ['Repository settings at a named time',
    'Identify the repository, branch and time the question covers.',
    'Provide the repository settings and collection time, with the source of the observation.',
    'A dated settings observation does not prove that a particular change followed those settings.'],
  release: ['Approval evidence for one release',
    'Identify the named release and provide the deployment record with the deployed commit.',
    'Link that commit to its merged pull request and provide the merge time and approval records dated before merge.',
    'If anything cannot be linked or an approval is unavailable, say what is missing. Today’s settings do not prove who approved the release.'],
  quarter: ['Evidence for a review period',
    'Agree the dates and reconcile the deployment list with the change register before choosing a sample.',
    'Record the sample selection method and provide linked deployment, merge and approval records for the selected changes.',
    'Identify exclusions and missing records. A sample does not prove the result for changes outside the sample.'],
});

export function collectionRequest(scope) {
  if (!Object.hasOwn(collectionRequirements, scope)) return null;
  const [title, ...items] = collectionRequirements[scope];
  return [`Evidence request: ${title}`, '', ...items, '',
    'Please share the records and any necessary identifiers through your approved private channel. This request does not change the assessment or provide an audit opinion.',
  ].join('\n');
}

/** Only accepted synthetic workpapers get a finding. Never used for a real report. */
export function reviewedEvidenceHandoff(scope, action, returned, mark) {
  const result = evidenceDecision(scope, action, returned);
  if (!result?.simulated || !reviewWorkpaper(action, returned, mark)?.accepted) return null;
  const packet = action === 'release' ? releasePackets[returned] : quarterPackets[returned];
  const period = 'April–June 2026';
  const source = action === 'release' ? `${packet.label} · REL-204 release records` : `${packet.label} · ${period} deployment log and change register`;
  const question = {settings:'Settings at collection', release:'Approval evidence for REL-204', quarter:`Changes during ${period}`}[scope];
  const mismatch = scope !== action;
  const reply = action === 'release' && scope === 'quarter'
    ? 'Population and sample still need review. The evidence does not answer the quarter question.'
    : result.claim;
  const limit = action === 'release'
    ? 'One release does not establish what happened throughout the quarter.'
    : 'The period conclusion is limited to the tested sample and documented records, not every release.';
  return [
    'SYNTHETIC · CC8.1 change management · Reviewed case finding',
    `Customer question: ${question}`, `Source: ${source}`, `Reply: ${reply}`,
    ...(mismatch ? [`Separate ${action === 'release' ? 'release' : 'period'} finding: ${result.packetFinding}`] : []),
    `Next owner: ${result.owner}. ${result.next}`,
    `Limit: ${limit} Not a SOC 2 report, certification or audit opinion.`,
  ].join('\n');
}

// Three independent, fictional reads of the same repository. The Python contract
// test replays these observations through the private assessor with a mock sensor.
// These are fixed teaching examples, never inputs to a real assessment.
export const settingsReads = [
  {time:'09:00', reviewers:1, workflow:true, results:['PASS','FAIL','PASS']},
  {time:'11:00', reviewers:2, workflow:null, results:['PASS','PASS','MISSING']},
  {time:'14:00', reviewers:2, workflow:true, results:['PASS','PASS','PASS']}
];

export function settingsHandoff(read, choice) {
  if (!settingsReads.includes(read)) throw new Error('Choose a synthetic settings snapshot.');
  const [branch, review, workflow] = read.results;
  const action = review === 'FAIL' ? 'fix' : workflow === 'MISSING' ? 'read' : 'close';
  if (branch !== 'PASS' || (action === 'close' && (review !== 'PASS' || workflow !== 'PASS'))) {
    throw new Error('Unrecognized synthetic settings result.');
  }
  const [title, task] = {
    fix: ['Raise the review requirement',
      'The rule requires one approval. Cedarline requires at least two. The repository owner should update the rule and collect a new snapshot.'],
    read: ['Get a fresh workflow reading',
      'The approval rule now meets the threshold. The collector could not read workflows. Ask the GitHub administrator to check access and rerun collection. The earlier reading cannot fill this gap.'],
    close: ['Close the settings ticket',
      'All three checks passed at this collection. Send Priya the dated settings note. She still needs the release owner’s evidence before answering Eastbank.']
  }[action];
  const limit = 'These settings cannot establish who approved REL-204, whether checks ran or which file Eastbank received.';
  const feedback = choice === 'release' ? 'A separate release review is required.'
    : choice === action ? 'Your next step fits the evidence.' : 'Reconsider the next step.';
  const text = [
    'Synthetic internal handoff · Cedarline Dispatch · routing/main',
    '9 July 2026 · ' + read.time + ' UTC',
    'CTRL-CHG-001 · ' + branch + ' · Protected branch, force pushes disabled',
    'CTRL-CHG-002 · ' + review + ' · Required approvals ' + read.reviewers + ', status checks required',
    'CTRL-CHG-008 · ' + workflow + ' · ' + (read.workflow ? 'Active workflow observed' : 'Workflow list unreadable'),
    '', title, task, '', limit, '34 catalog controls outside scope. No audit opinion or certification.'
  ].join('\n');
  const filename = 'synthetic-settings-2026-07-09-' + read.time.replace(':','') + '.txt';
  return {action, title, task, feedback, limit, text, filename};
}

// Local guide shortcuts share the queue's predicates. Only a validated control
// ID is carried to the detail dialog. Notes and report fields stay out of URLs.
export function reviewTools(report, notes) {
  const pending = prioritySort(filterControls(report.controls, {attention:true}));
  const ready = filterControls(pending, {progress:'Ready for recheck', notes});
  const current = pending[0];
  return `<section class="panel local-review-tools">
    <h2>Review this snapshot</h2>
    <p>${report.mode === 'github' ? 'Private settings report · three scoped checks. Real notes stay in this tab until you export a review.' :
      'Fixture report · synthetic evidence. Sample notes may be saved in this browser.'}
      A plan never changes a finding. Recollect evidence to verify a fix.</p>
    <div class="heading-actions">
      ${current ? `<button class="button" data-control="${escapeHTML(current.id)}">Inspect ${escapeHTML(current.id)}</button>` : ''}
      <button class="button secondary" data-action="all-findings">All findings (${pending.length})</button>
      <button class="button secondary" data-action="ready-findings">Ready for recheck (${ready.length})</button>
      <a class="button secondary" href="#evidence">Inspect evidence</a>
      <button class="button secondary" data-action="unwired">Outside scope (${report.summary.unwired_count})</button>
      <button class="button secondary" data-action="scoring">Explain score</button>
    </div>
  </section>`;
}

export function localCommands() {
  return `<div class="local-commands">
    <h2>Run from a local checkout</h2>
    <p>These commands run separately in a terminal. The viewer cannot collect, change settings or send a message.</p>
    <details><summary>Working locally · Release review</summary>
      <p>Use Node.js 22 with sanitized release-v1 packets. Replace every path with an absolute path outside Git. Use a fresh output directory each time. The CLI writes internal.txt and customer-draft.txt. Review both before sharing.</p>
      <pre>node scripts/review-release.mjs --example-supported
node scripts/review-release.mjs INPUT.json NEW_DIRECTORY
node scripts/review-release.mjs --compare --prior-reply unknown EARLIER.json CURRENT.json NEW_DIRECTORY</pre>
      <p>Compare only records of one release, starting with a supported packet. Use sent or unsent when confirmed. Settings snapshots cannot substitute for release records.</p>
      ${projectLink('docs/guides/release-evidence.md','Packet format and comparison examples')}
    </details>
    <details><summary>Working locally · Restore or regenerate reports</summary>
      <p>Open an assessment or a previously exported review. To regenerate the synthetic fixture instead, use the second command with a fresh output filename. That command reads local inputs and never connects to GitHub.</p>
      <pre>python3 scripts/serve_workspace.py --report /absolute/path/review.json
python3 scripts/export_workspace.py --output workspace-report.json</pre>
      <button class="button secondary" data-action="import">Open report or saved review</button>
    </details>
    <details><summary>Reference only · Policies, plans and framework packages</summary>
      <p>Use a disposable checkout with synthetic data. The runner evaluates configured policies, procedural documents, expiry and waivers. The packager reads retained reference records, not the private GitHub evidence file. Its SOC 2 and ISO 27001 views are unsigned.</p>
      <pre>python3 -m engine.run
python3 -m evidence.packaging
bash scripts/iac_gate.sh warn</pre>
      <p>The example Terraform plan may fetch providers. It never applies changes. Both modes reject missing evidence. Enforce also rejects violations. The legacy --live and --org options still combine GitHub readings with example inputs.</p>
      ${projectLink('examples/README.md','Reference inputs')} · ${projectLink('engine/README.md','Runner and overlays')}
    </details>
    <details><summary>Development only · Locker and implementation limits</summary>
      <p>The optional Compose locker uses known development credentials. Local hashes lack an external witness. Keep real evidence out of this service. Cloud inventory, Kubernetes and code scanning collectors, independent replication and authenticated shared review are outside this implementation.</p>
      <p>Check the implementation with the repository suite and separate Lean comparisons. These can test logic but cannot authenticate external evidence.</p>
      <pre>./scripts/verify.sh
./scripts/check-lean.sh</pre>
      ${projectLink('evidence/README.md','Locker boundaries')} · ${projectLink('docs/reference/evidence-verdicts.md','Verdict rules and Lean coverage')}
    </details>
  </div>`;
}
