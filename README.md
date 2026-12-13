# SOC-2 release evidence and local readiness

**Can Priya confirm who approved the update running at Eastbank?** On Friday, Eastbank Food Co-op decides whether to put two more depots on Cedarline’s routing software. A bad update could send drivers to the wrong stores. Priya, Cedarline’s compliance lead, needs to show that two independent reviewers approved the version Eastbank received.

In this fictional case, Alice approved version B. Start with Bob’s approval, then trace the code through the build to the deployed file. Decide what Priya can tell the customer and what she still needs from engineering.

**[Try the release review](https://safetymp.github.io/SOC-2/#release)** · [Review a sanitized packet offline](docs/release-evidence.md) · [June timeline](https://safetymp.github.io/SOC-2/#case)

## Check the repository settings separately

Inspect one GitHub repository’s branch protection, review requirements and active workflows. A Python collector reads the settings, Open Policy Agent (OPA) evaluates three checks, and a local viewer opens the dated report for review.

As the repository owner, [compare three synthetic settings checks](https://safetymp.github.io/SOC-2/#settings). The team fixes a one-reviewer rule, but the next collection cannot read the workflow list. Decide who needs to act and download the dated handoff. Even when all three checks pass, Eastbank’s release question stays open.

**[Try the settings review](https://safetymp.github.io/SOC-2/#settings)** · [Assess a repository](#assess-a-repository) · [Documentation](docs/README.md) · [Project overview](https://safetymp.github.io/SOC-2/about.html)

[![Workspace checks](https://github.com/SafetyMP/SOC-2/actions/workflows/demo.yml/badge.svg?branch=main)](https://github.com/SafetyMP/SOC-2/actions/workflows/demo.yml)
[![Policy checks](https://github.com/SafetyMP/SOC-2/actions/workflows/policy-ci.yml/badge.svg?branch=main)](https://github.com/SafetyMP/SOC-2/actions/workflows/policy-ci.yml)

A passing check describes the settings observed at collection time. To establish who approved a particular release, you still need its version, deployment record and approval history. The workspace provides no SOC 2 report, CPA opinion or certification.

## Choose your workflow

| Workflow | What it checks | Where the data goes |
| --- | --- | --- |
| [Release review](docs/release-evidence.md) | One candidate, its approvals, build, deployed artifact and any earlier confirmation | Fictional public cases or a separate private Node.js 22 command for sanitized records |
| [Settings exercise](https://safetymp.github.io/SOC-2/#settings) | Three fictional reads of the same GitHub repository | Public examples and optional synthetic handoff |
| [Fixture viewer](demo/README.md#generate-and-inspect-a-fixture-report) | 11 technical and 9 procedural checks against examples | Sample report in the loopback viewer. |
| [Local assessment](docs/local-github-assessment.md) | 3 GitHub checks on one named repository | Read-only GitHub requests, then private files outside Git checkouts. |

The [catalog](catalog/README.md) contains 37 controls. Missing evidence and controls outside scope never count as passes.

## Try the release evidence case

Start with [matching approvals](https://safetymp.github.io/SOC-2/?release-review=matched#release). Under **Deployed file**, choose **One byte changed**. The filename and repository settings stay fixed, but the customer reply changes. Download the two synthetic drafts and compare their scope.

[Recheck Priya’s earlier draft](https://safetymp.github.io/SOC-2/?release-review=matched&release-deployment=changed&release-compare=prior&release-rebuilt=yes#release) when engineering revises both the build record and the deployment record. Clear **Compare with Priya’s earlier draft** to see why the new packet passes by itself. Turn it back on. Two different files now have the same release label. Priya needs to check what Eastbank received and whether a reply went out. [Compare two sanitized packets privately](docs/release-evidence.md#recheck-an-earlier-draft).

In the [earlier Eastbank timeline](https://safetymp.github.io/SOC-2/#case), help Priya answer who checked a June software update. Mark what the release timeline supports, then switch to the quarterly register. [Trace the selected evidence](https://safetymp.github.io/SOC-2/#technical) to see why a policy result and a reviewer's conclusion can differ.

To preview the sample locally, run these commands with Python 3.11+ and open the printed URL. You can skip the collector setup and GitHub login for the sample.

```sh
git clone https://github.com/SafetyMP/SOC-2.git
cd SOC-2
python3 scripts/serve_workspace.py
```

The [workspace guide](demo/README.md) covers regenerating the sample, inspecting a fixture and comparing evidence.

## Assess a repository

From the root of a checkout, use Python 3.11+, [OPA](https://www.openpolicyagent.org/docs/latest/#running-opa) (CI uses 1.20.2) and the [GitHub CLI](https://cli.github.com/). Run `gh auth login --hostname github.com` if you need to sign in. Replace `OWNER/REPO` with a repository you can inspect.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 scripts/assess_github.py --repo OWNER/REPO
```

Use the command printed by the collector, substituting your actual report path below. Open the loopback URL it prints and stop the viewer with Ctrl+C when finished.

```sh
python3 scripts/serve_workspace.py --report /absolute/path/report.json
```

Check the [permissions and exit codes](docs/local-github-assessment.md) if collection is incomplete. Unreadable or unsupported settings produce **MISSING**. An observed violation produces **FAIL**. Use the dedicated command above for real assessments. The [legacy runner](engine/README.md) mixes live observations with other inputs.

## Review, export, and resume

Open a finding, record an owner and next step, and use **Export review** before reloading or closing the tab. Reopen the exported file with `python3 scripts/serve_workspace.py --report /absolute/path/review.json`. Editing notes leaves the policy verdict unchanged. Rerun the assessment after a configuration change.

Use **Draft an evidence request** to ask for release records. The template omits repository identifiers, findings and notes. Add details only in an approved private channel.

## Follow the evidence from collection to customer reply

1. Inspect the [collector](sensors/github_assessment.py) and local `evidence.json` for the default branch, required approvals and active workflows at collection time.
2. Trace the [review policy](policies/change_mgmt/branch_protection_enforced.rego) to the measured verdict in `report.json`. If the repository requires one reviewer, the two-reviewer rule fails even when a note explains the decision.
3. To answer a question about June, match the deployment to its commit and approval records. The [demo](https://safetymp.github.io/SOC-2/#technical) supplies fictional records to practice that step.

## Privacy and scope

Keep credentials in the GitHub CLI. Keep reports, sanitized observations and review exports private. The viewer binds to `127.0.0.1` and has no upload endpoint. Other local processes can access it while it runs. Fingerprints identify records without authenticating their origin. Read the [local data boundary](docs/local-github-assessment.md#local-data-boundary) and [security policy](SECURITY.md).

## Develop and contribute

| Area | Source and guides |
| --- | --- |
| Collection | [GitHub sensor](sensors/github_assessment.py) · [Assessment writer](scripts/assess_github.py) · [Tests](scripts/test_assess_github.py) |
| Evaluation | [Branch and review policy](policies/change_mgmt/branch_protection_enforced.rego) · [Workflow policy](policies/change_mgmt/ci_required.rego) · [Evidence verdicts and Lean checks](docs/evidence-verdicts.md) |
| Viewer | [Browser app](demo/app.js) · [Sample report](demo/data/sample-report.json) · [Local server](scripts/serve_workspace.py) |
| Project | [Architecture](docs/architecture.md) · [Contribution guide](CONTRIBUTING.md) · [Agent instructions](AGENTS.md) · [Reading index](llms.txt) |

Run `python3 scripts/check_repository.py` for documentation links and discovery assets. Full verification with `./scripts/verify.sh` also needs Node.js 22 and Terraform. Initial provider installation may require network access. Verification runs without collecting live GitHub evidence.

Use [issues](https://github.com/SafetyMP/SOC-2/issues) for sanitized bug reports and feature proposals. [Code of conduct](CODE_OF_CONDUCT.md) · [Apache-2.0 license](LICENSE)
