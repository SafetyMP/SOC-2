# SOC-2 readiness workspace

The [customer assurance case](https://safetymp.github.io/SOC-2/) opens in Priya’s fictional inbox. She leads customer assurance at a routing software company.

[SafetyMP · When should a supplier revisit a customer promise?](https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/soc.md)

### Compare three ways to handle three replies

1. **Reuse every answer** leaves a sent claim at Eastbank uncorrected and risks letting an unsupported draft go to Field Market.
2. **Reopen all three** catches both problems and repeats a full review for Brook Foods even though the original and current records agree.
3. **Compare records first** lets Priya reopen only the replies that lack support. Allow 15 minutes for a full review and change the time needed to prepare each comparison. At five minutes, this plan ties a full review of all three. Move to eight and see which plan is faster.
4. Change Eastbank’s record to **Lists the original route**. With only one case to reopen, even the eight-minute comparison now costs less time. Change Eastbank’s second approval to **Alice listed twice** and the issue returns.

The inbox projects the chosen policy across the three replies. A different decision on the Eastbank thread shows where Priya would depart from it. Nothing is sent or logged. The example excludes writing replies and resolving issues. Test the full workload before changing the team’s process.

### Check the Eastbank answer

Read Alex’s question about expanding to two more depots, then compare the two accounts of one delivery in the software team’s attachment. Each account names a different route. Choose whether to stand by the answer or reopen the review. Compare the updated delivery record against the one behind the earlier assurance. Keep the records fixed and change **Yesterday’s reply** from **Sent to Eastbank** to **Still in drafts**. A correction turns into a holding reply. Check the separate internal record for what needs reconciling.

Choose **Lists the original route** for **Today’s record**, **Sent to Eastbank** for **Yesterday’s reply**, then **Stand by the answer**. The listed file has two approvals. Neither record can establish which file reached the drivers. Eastbank must check its devices separately.

### Make the Friday dispatch decision

Choose **Ask Eastbank to check its devices** and switch roles to Alex. Suppose the current depot reports **Drivers see Route 2**. Set North to **Store list checked**. Try a parallel run at North and compare it with switching both depots. Paper still directs the drivers during the trial.

Set both managers to **Trial passed with backup**. Try switching both again, then change the device report to Route 3. Which team needs to explain the difference? Return to Priya’s records. The independent depot reports remain in place for the same delivery. Review the new answer and make a fresh plan.

These are Eastbank’s fictional conditions for a rollout. An on-screen route name cannot authenticate a file. The release comparator itself only checks the supplier’s records.

### Change one fact at a time

1. Open **Technical · Inspect and change the evidence** in the attachment. Start with Route 2 in both records. Choose **Alice listed twice**, then restore Bob. Two entries by the same person cannot satisfy the independent review.
2. Choose **Combined · link missing** to remove the link between the reviewed version and the one used to make the file. Restore the link. Change only the listing to Route 3 and compare the third and fourth checks. Change the instructions to Route 3 too. The file now agrees with today’s listing but conflicts with yesterday’s.
3. **Restore starting evidence** resets those inputs to the chosen example. **Return to Priya’s decision** keeps the edited evidence and reply history. Pick a response and consider its consequences for Alex. Use **Technical evidence for this reply** to inspect the two source records or return to the inputs.
4. In **Keep inside Cedarline**, try a possible response from an owner. Each response changes only the disputed evidence it addresses and clears the outdated draft. An unknown reply history lets you test finding a sent copy or an unsent draft. If the approvals hold, try both device reports from Eastbank. A device disagreement still needs follow-up.

**Trace this call** appears in both technical views. Compare the current result of [assessRelease and compareRelease](release.mjs) with [the digest conflict test](release.test.mjs) and [the offline command](../scripts/review-release.mjs). Links open GitHub in a new tab. The browser uses synthetic packets and never runs the [GitHub settings collector](../scripts/assess_github.py).

Every step takes place in this fictional email thread. No message is sent and no files are required.

## Explore the implementation

Open **Technical · Inspect and change the evidence** and choose **Explore all workflows**. Switch between GitHub settings, release and period review, the queue, scoring, evidence storage and delivery. Compare the 11:00 and 14:00 observations, try a review note that claims a pass, or inspect any of the 37 framework mappings. **Return to Priya’s decision** keeps the original email inputs.

[The explorer](explorer.mjs) runs the JavaScript examples against fictional records. Python, OPA, Terraform, Lean and storage operations show expected behavior with source files, tests and local commands. It never runs those tools. The [explorer tests](explorer.test.mjs) exercise each selection and check the linked files.

## Technical exercises

The separate exercises below remain available for earlier bookmarks. Use **Back to the Eastbank email** to open the current customer case from any of them.

### Release evidence

Open the [release review](https://safetymp.github.io/SOC-2/#release). Switch the second approval to candidate B, change one byte of the deployed file, then compare the customer draft with the internal follow-up. The [release guide](../docs/guides/release-evidence.md) explains the synthetic alternatives and separate private CLI.

[Compare the revised records with Priya’s earlier draft](https://safetymp.github.io/SOC-2/?release-review=matched&release-deployment=changed&release-compare=prior&release-rebuilt=yes#release). Both packets pass in isolation. The deployed bytes differ between them. Check the conditional customer wording, then restore the original file to clear the follow-up.

## [Repository owner](https://safetymp.github.io/SOC-2/#settings)

Compare three collections on July 9. At **09:00**, the rule requires only one reviewer. Ask the owner to raise the requirement. At **11:00**, the new rule passes, but the workflow list is unreadable. Request a new collection. At **14:00**, close the settings ticket. Try **Confirm the release approvals** at each time and see why that conclusion needs a separate record.

Read Priya’s dated handoff in place, then review the next reading. Each note shows the recommendation supported by that snapshot. It does not store a decision, change GitHub or open a real report. Switching readings clears the choice.

The [assessor test](../scripts/test_assess_github.py) reads the [fixed examples](model.mjs) with Node.js 22, mocks collection and checks the three control results against the Python assessor and OPA. The browser displays those sample results without running OPA or contacting GitHub.

## [June timeline and quarter review](https://safetymp.github.io/SOC-2/#case)

Cedarline Dispatch is preparing for Eastbank Food Co-op’s Friday rollout review. Start with the depot rollout and the purpose of SOC 2. See which settings the local collector can check for Priya, then open the June timeline and decide what the record supports. Switch records to compare the outcomes. The optional evidence-source controls also cover settings at collection and a quarter of changes. A simulated second reviewer returns a finding for revision or releases a scoped reply, a citable finding, and a separate private evidence request. The finding can cite fictional record IDs; the request omits report IDs, findings and notes. Revisit a missing file with a simulated owner follow-up.

The policy check and the human workpaper have different inputs. The bundled settings check under CTRL-CHG-002 maps to change management (CC8.1). Returned release and quarter packets are synthetic event evidence. A workpaper mark never changes the recorded policy verdict. Choose a three- or eight-repository pilot to compare team hours over three months.

The [technical trace](https://safetymp.github.io/SOC-2/#technical) opens with the case question and selected file. Try three branch configurations, trace the owner’s record, and inspect the customer reply after review. Comparing another file keeps the case finding intact. Bookmark the URL to resume.

[Public project overview](https://safetymp.github.io/SOC-2/about.html) ·
[Interactive sample](https://safetymp.github.io/SOC-2/)

The bundled report is generated from repository fixtures. It is not a live
assessment, an audit report, or evidence of SOC 2 certification. Catalog coverage
and weighted readiness are separate; unwired controls never count as passing.

## Preview locally

From the repository root:

```bash
python3 scripts/serve_workspace.py --port 4173
```

The server prints links for the local viewer, **Tools & guide** and the fictional case. With `--report`, the viewer and tools links retain the selected report. Choose **Ready for recheck** to see only findings marked for another observation. The tools page separates connected GitHub collection, local release commands, reference policies and the development locker.

Open <http://127.0.0.1:4173/> for the fictional case. Use an HTTP server rather than opening
`index.html` directly because the browser loads modules and the sample JSON.
The interface uses plain HTML, CSS, and JavaScript. No npm install or build step
is required; Python and Rego supply configuration verdicts. The release exercise shares its JavaScript evaluator with the offline command.

## Assess a real repository

Follow the [local GitHub assessment guide](../docs/guides/local-github-assessment.md). The
local collector evaluates three GitHub checks with private evidence files. Start
the viewer with `--report /absolute/path/report.json` to open those results.
Use `--report /absolute/path/review.json` to open an exported review and restore
its notes at startup. Failed results stay failed; notes do not create waivers.
The selected file stays unchanged, and newer edits require a fresh export.
Real reports have a persistent repository/scope banner, never use sample evidence,
and keep review notes in tab memory only. The public demo rejects real reports.

## Generate and inspect a fixture report

With the repository's Python dependencies and OPA installed:

```bash
python3 scripts/export_workspace.py --output /tmp/soc2-workspace-report.json
```

Open the separate fixture viewer locally at `http://127.0.0.1:4173/?local=viewer` with the server above. Use **Open report** in that viewer to open that JSON locally. The exporter
evaluates repository fixtures only; it does not contact providers, run live
sensors, or push to an evidence locker. It writes the requested JSON output
without replacing the engine's existing evidence outputs.

To inspect a future validity date:

```bash
python3 scripts/export_workspace.py --as-of 2026-12-01 --output /tmp/soc2-future-report.json
```

An as-of report is a simulation. Actual collection timestamps remain intact.
Procedural manifests are checked for evidence availability and review dates;
the engine does not verify document content or approval signatures.

Imported reports stay in the browser. Review annotations are browser-local
planning notes and never change a control's policy result, evidence, or waiver.
Use **Export review** to save the report and action plans together. Reopen that JSON
through **Open report** to restore the plans after reviewing the replacement notice.
Raw fixture reports are also accepted. Imported reports stay in memory until reload;
export your latest review before closing or refreshing the page.
Do not publish sensitive reports in this public repository or its Pages demo.

## Verify

```bash
python3 scripts/test_export_workspace.py
python3 scripts/test_assess_github.py
python3 scripts/test_serve_workspace.py
node --test demo/*.test.mjs
node --check demo/app.js
./scripts/verify.sh
```

The existing repository verification also requires Terraform. The demo workflow
checks the adapter, browser model, and public fixture payload; it supplements the
existing policy/catalog workflows and does not replace the repository's full
Definition of Done.

## GitHub Pages

All application asset URLs are relative, so the same directory works at
`https://safetymp.github.io/SOC-2/` and on localhost. Hash-based navigation does
not require server rewrites.

.github/workflows/demo.yml verifies pull requests and deploys an explicit static
asset allowlist from `main`. GitHub Pages uses **GitHub Actions** as its source. The deploy
job has the required `pages: write` and `id-token: write` permissions; PR jobs
receive only read access. The workflow never refreshes the sample from real
provider data.

## Boundaries

- No browser account, telemetry, upload, or provider connection is included. The
  separate local collector uses authenticated read-only GitHub requests.
- Evidence fingerprints are source metadata, not independent signature checks.
- A valid exception may affect effective readiness but never clean readiness.
- Missing and expired evidence remain visible and cannot be completed by a
  review note or checklist.
- Readiness describes the evaluated slice, not the entire catalog or an
  auditor's opinion.

## First-use improvements

The action form follows each finding and recommended step; technical guidance
and evidence remain available in an expandable section. Closing a control with
unsaved edits offers Keep editing or Discard changes. Saved plans show their owner,
progress, and note in the queue, and can be filtered by progress without changing
policy results. Blank owners remain blank when reopened.

Mobile navigation exposes every destination, with larger task text and touch
targets. Readiness explanations are available beside the summary metrics. See
[the usability review](../docs/history/workspace-usability-review.md) for observed issues,
changes, and validation scope.

## Public discovery

`about.html` provides a project introduction, assessment limits, and setup links
without requiring JavaScript. `index.html` includes an opening status and a no-script route to the project overview. Both pages declare descriptive
titles, summaries, canonical URLs, and social-sharing text. The overview includes
SoftwareSourceCode structured data with the actual repository, stack, and license;
it makes no ratings or certification claims.

`sitemap.xml` lists only the two canonical public HTML URLs, never hash routes or
local evidence. `llms.txt` is a concise public source index for tools and readers;
it is not an authorization mechanism or a guarantee of agent retrieval.

GitHub Pages serves this project under `/SOC-2/`. A robots file at that subpath
would not control the host: robots.txt must live at `https://safetymp.github.io/robots.txt`.
This project does not modify that separate host-root site. Search Console sitemap
submission and indexing inspection require the host owner's verified access;
metadata and crawlable links do not guarantee indexing or ranking.

Primary guidance: [Google's JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics),
[crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable),
[sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap),
and [robots.txt location](https://developers.google.com/crawling/docs/robots-txt/create-robots-txt).
