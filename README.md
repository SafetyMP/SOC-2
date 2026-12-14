# SOC-2 · GitHub configuration and release evidence

This repository provides two local tools. A **Python and OPA/Rego assessor** checks the configuration of one GitHub repository. A **Node.js release reviewer** traces approvals to the file listed for deployment and detects when a revised record undermines an earlier confirmation.

**[Try the business demo →](https://safetymp.github.io/SOC-2/)** Decide which customer replies need a second review. The simulation uses fictional records. It never inspects your repository or sends a message.

[Offline review](#run-an-offline-check) · [GitHub setup](#assess-a-github-repository) · [Review queue](#review-a-finding) · [Code and tests](#code-and-tests-by-workflow) · [Reference engine](#reference-engine-and-integrations) · [Verification](#verify)

## Implementation

The browser simulation and the offline release command share the same evaluator.

| Entry point | What runs | What you get |
| --- | --- | --- |
| [assess_github.py](scripts/assess_github.py) | The [collector](sensors/github_assessment.py) reads GitHub through the local `gh` CLI. The [evaluator](engine/evaluator.py) runs [Rego policies](policies/change_mgmt/) for branch protection, review and status requirements, and active workflow presence. | A private `report.json` and `evidence.json`. Inaccessible evidence stays `MISSING`. The other 34 controls are outside scope. |
| [review-release.mjs](scripts/review-release.mjs) | [assessRelease and compareRelease](demo/release.mjs) check two independent approvals, build lineage and SHA-256 continuity across sanitized records of the same release. | Separate internal findings and a customer draft. Prior correspondence changes the follow-up without changing the evidence. |
| [serve_workspace.py](scripts/serve_workspace.py) | A loopback server opens one local report or saved review in the [browser workspace](demo/model.mjs). | Inspect results and plan follow-up. Reviewer notes cannot change a verdict. |

## Run an offline check

Use Node.js 22. This example needs no packages or credentials. Clone into a fresh directory and keep release records outside Git checkouts.

```sh
git clone https://github.com/SafetyMP/SOC-2.git
cd SOC-2
scratch=$(mktemp -d) &&
  scratch=$(cd "$scratch" && pwd -P) &&
  node scripts/review-release.mjs --example-supported > "$scratch/release.json" &&
  node scripts/review-release.mjs "$scratch/release.json" "$scratch/review"
```

Expect exit code 0 and `internal.txt` and `customer-draft.txt` in `$scratch/review`. To reproduce a stale approval and compare two packets, follow the [release guide](docs/guides/release-evidence.md#recheck-an-earlier-draft).

<details>
<summary>Compare an earlier confirmation with a stale approval</summary>

Reuse the scratch directory above. The first command generates a second fictional record. The comparison deliberately returns exit 2 and writes a draft correction for the team to review.

```sh
node scripts/review-release.mjs --example > "$scratch/current.json" &&
  node scripts/review-release.mjs --compare --prior-reply sent \
    "$scratch/release.json" "$scratch/current.json" "$scratch/changed"
```

Read `changed/internal.txt` for reviewer eligibility, timing, build lineage, file continuity and packet hashes. Compare the narrower `changed/customer-draft.txt`. Use `unsent` for an unissued draft or `unknown` when correspondence needs checking, each with a new output directory. The underlying evidence stays unchanged. No message goes out.

</details>

## Assess a GitHub repository

Use Python 3.11+, OPA and an authenticated GitHub CLI with [read access](docs/guides/local-github-assessment.md#permissions-and-troubleshooting). Replace `OWNER/REPO` with one authorized repository.

```sh
python3 -m pip install -r requirements.txt
python3 scripts/assess_github.py --repo OWNER/REPO
```

Run the viewer command printed by the assessor. Keep credentials with the CLI and evidence outside Git checkouts. A configuration snapshot cannot prove an individual release was reviewed. Authenticate release records separately. Neither workflow establishes customer receipt, SOC 2 certification or an audit opinion.

<details>
<summary>Distinguish a failed requirement from missing evidence</summary>

The collector uses your existing `gh` session. It needs to read branch metadata, classic protection, effective rules and Actions workflows. A denied read or an ambiguous 404 cannot establish that protection is absent. Inspect the collection diagnostics in `evidence.json` before requesting fresh evidence. Avoid changing permissions or weakening a rule to make a check pass.

| Observation | Scope of the result |
| --- | --- |
| Classic protection forbids force pushes, requires checks and just one reviewer | CTRL-CHG-001 passes. CTRL-CHG-002 fails the two-reviewer minimum. |
| Effective rules forbid force pushes, require two reviews and checks, with no bypass actors | Both branch checks pass in this example. |
| The ruleset’s bypass list is unavailable | Both branch checks show MISSING. The active workflow observation is independent. |
| The branch is confirmed unprotected with no effective rules | Both branch checks fail. |

CTRL-CHG-008 reports active, version-controlled workflow presence. It cannot establish that a build ran. The [collector and OPA replay](scripts/test_assess_github.py) checks these four synthetic examples. In the technical explorer choose **Classic vs effective rules** to inspect them without a token.

</details>

## Review a finding

**In the demo** open **Technical · Inspect and change the evidence** or **Technical evidence for this reply**. The [practice queue](demo/explorer.mjs) uses the same [filtering, priority, validation and scoring functions](demo/model.mjs) as the workspace. It starts from the bundled snapshot and keeps sample plans only in page memory. No file or connection is needed.

1. Search for `AdminWildcard` and select `CTRL-ACCESS-003`. Inspect the two denials, collection date, policy query, original source path and framework mappings. The path identifies the fixture at its recorded revision. Current inputs live under [examples/fixtures](examples/fixtures/).
2. Choose an owner, mark **Ready for recheck**, write the next action and save. Select **Ready for recheck** in the view menu. The failed check remains failed and passing weight stays at 23/50. The denominator excludes 17 controls outside evaluation.
3. Switch the plan to **In progress**, save and confirm it leaves the recheck queue. **Reset queue** clears only the example plans and filters. Returning to Priya preserves her release decision.

**In the local viewer** start `python3 scripts/serve_workspace.py` for the fixture or use the assessor’s printed command for a private report. Open **Tools & guide**. Select a finding to inspect its source, update the plan and filter follow-up. **Control library** includes controls outside scope. **Evidence** shows collection health. A private report also offers **Draft an evidence request** for dated settings, a release or a review period. Check the wording privately before sharing. Reassess after correcting a setting, then compare the new report with the prior observation. Never treat a saved plan as new evidence.

## Code and tests by workflow

The [architecture](docs/reference/architecture.md) separates release records, private GitHub observations, public samples and the reference engine. All commands below assume the repository root. A browser inspection runs JavaScript on fictional records. It cannot collect GitHub settings, plan infrastructure or write to a locker.

### Release evidence and customer review

| Task | Follow the implementation | Verify |
| --- | --- | --- |
| Check a packet or compare revisions | [CLI and private file handling](scripts/review-release.mjs) → [release evaluator](demo/release.mjs). Validate approved candidate, distinct eligible reviewers, chronology, direct or mapped merge and deployment digest. | [Release and CLI tests](demo/release.test.mjs) |
| Route a prior reply | [Customer inbox](demo/reply.mjs) compares reuse, full review and selective reopening. Simulate sent, unsent or unknown reply history. Receipt and depot readiness require separate evidence. | [Reply and rollout tests](demo/reply.test.mjs) |
| Review June events or a period | [Timeline and request builder](demo/app.js) → [workpaper and handoff](demo/model.mjs). Reconcile the register, limit a conclusion to the agreed sample and compare pilot effort. | [Evidence scope tests](demo/model.test.mjs) |
| Inspect the implementation | [Technical explorer](demo/explorer.mjs) runs browser examples and explains expected local behavior. [Release and settings panels](demo/release-panel.mjs) retain bookmarked scenarios. | [Explorer tests](demo/explorer.test.mjs) · [Walkthrough](demo/README.md) |

For a revision, use `--compare --prior-reply sent|unsent|unknown` with an earlier supported packet, the current packet and a fresh output directory. Both records must match on repository, pull request, release, environment, candidate and author. Exit 0 means supported, 2 means incomplete or conflicting, and 1 signals an invalid request. The [packet contract](docs/guides/release-evidence.md#input-contract) explains the size, field and path restrictions.

### GitHub settings and private workspace

| Task | Follow the implementation | Verify |
| --- | --- | --- |
| Collect current settings | [GitHub collector](sensors/github_assessment.py) reads default branch, classic protection, effective rules and paginated workflow inventory. Ambiguous or incomplete reads stay MISSING. | [Collector tests](sensors/test_github_assessment.py) |
| Evaluate three controls | [Assessor](scripts/assess_github.py) → [branch rules](policies/change_mgmt/branch_protection_enforced.rego) and [workflow presence](policies/change_mgmt/ci_required.rego). No fixture inputs or waivers. | [Assessor tests](scripts/test_assess_github.py) · [Review thresholds](policies/change_mgmt/branch_protection_enforced_test.rego) |
| Inspect or restore a review | [Loopback server](scripts/serve_workspace.py) → [report parser and score](demo/model.mjs) → [workspace](demo/app.js). Filter the queue, inspect findings and assign owners. | [Server boundaries](scripts/test_serve_workspace.py) · [Review notes](demo/model.test.mjs) |
| Rebuild the sample | [Exporter](scripts/export_workspace.py) evaluates configured inputs in temporary storage. Only clean source inputs receive exact commit links. | [Export and provenance tests](scripts/test_export_workspace.py) |

Open **Tools & guide** in the local viewer to inspect the highest-priority finding, filter the queue to items ready for recheck, or see commands grouped by maturity. The server prints the direct tools URL. With no `--report`, the first URL opens the fixture workspace and a separate URL opens the fictional case.

The assessor writes to a new private directory and exits 2 for incomplete collection. Exit 0 can include policy failures. Reopen a report or `soc2-workspace-review-v1` file with `python3 scripts/serve_workspace.py --report /absolute/path/review.json`. Real notes stay in the tab unless exported locally. The hosted site refuses real reports. Local review exports and the reference locker use separate formats.

### Reference engine and integrations

<details>
<summary>Follow a synthetic input through policy evaluation, scoring and evidence packaging</summary>

| Stage | Implementation and limits | Verify |
| --- | --- | --- |
| Catalog and jobs | [Catalog loader](engine/catalog.py), [control definitions](catalog/) and [job bindings](engine/jobs.yaml) join policy packages and criticality. The [published fixture](demo/data/sample-report.json) evaluates 11 technical and 9 procedural or policy controls. The other 17 are UNWIRED. | [Catalog validation](scripts/validate_catalog.py) · [Export tests](scripts/test_export_workspace.py) |
| Policy decisions | [Evaluator](engine/evaluator.py) and [payload checks](policies/lib/payload.rego) inspect the same bytes. Absent rows and evaluator failures yield MISSING. [Attribution](engine/control_attribution.py) routes denials to the right controls. | [Evaluator tests](engine/test_evaluator.py) · [Payload tests](policies/lib/payload_test.rego) |
| Technical checks | [MFA and wildcards](policies/access_control/), [backups](policies/backup/), [encryption and key ownership](policies/encryption/), [audit logs](policies/logging/), [TLS](policies/network/) and [change management](policies/change_mgmt/). | `opa test policies/` · [Policy CI](.github/workflows/policy-ci.yml) |
| Documents | [Procedural sensor](sensors/procedural.py) checks [manifest](examples/procedural/manifests.yaml) references for nonempty files and review deadlines. Bundled paths resolve from the checkout. This does not verify signatures or contents. | [Procedural tests](sensors/test_procedural.py) |
| Scoring | [Runner](engine/run.py) applies [expiry and waivers](engine/waivers.py) before [weighted scoring](engine/scorer.py). PASS counts toward clean weight. Effective weight can also include EXCEPTION. [Example waiver limits](examples/exceptions/README.md) include unauthenticated approvals. | [Scoring](engine/test_scorer.py) · [Waivers](engine/test_waivers.py) |
| Legacy GitHub inputs | [Sensor](sensors/github.py) accepts repeated `--repo` or `--owner` with visibility filters. The runner’s `--live` replaces only GitHub jobs. Adding `--org` uses public repositories of the origin owner. Other inputs and overlays remain synthetic. | [Legacy sensor tests](sensors/test_github.py) |
| Infrastructure | [Terraform adapter](sensors/terraform.py) walks nested resources, resolves [S3 ownership](sensors/s3_binding.py) and normalizes disks, databases and plan changes. The [gate](scripts/iac_gate.sh) checks encryption and production approval. Both modes reject missing input. Enforce also blocks violations. | [Plan tests](sensors/test_terraform.py) · [Gate tests](engine/test_iac_gate.py) · [Warning CI](.github/workflows/iac-gate.yml) |
| Record integrity | [Locker](engine/locker.py) writes fingerprinted JSON and [hash log](evidence/log.py) checks chain consistency. The optional [Compose service](docker-compose.yml) uses known demo credentials for `--push`. No independent witness or production custody. | [Locker tests](engine/test_locker.py) · [Chain tests](evidence/test_log.py) |
| Framework views | [Packager](evidence/packaging.py) groups latest reference records by SOC 2 and ISO 27001. It can apply a selected date and writes unsigned Markdown and JSON. | [Package tests](evidence/test_packaging.py) · [Storage guide](evidence/README.md) |

Use a disposable checkout for these [synthetic examples](examples/README.md). The reference runner writes local records under `evidence/out/`. Run `python3 -m engine.run` from the repository root. The runner resolves the [catalog](catalog/), [policies](policies/), [job list](engine/jobs.yaml) and example inputs relative to its source file. If you prefer the [soc2-score command](pyproject.toml), use an editable install (`python3 -m pip install -e .`) in your virtual environment and keep the checkout in place. The wheel alone lacks the complete input tree. The sample plan can fetch providers but never applies infrastructure.

```sh
python3 scripts/serve_workspace.py
# Stop the viewer before continuing in this terminal.
python3 scripts/export_workspace.py --output workspace-report.json
python3 -m engine.run --as-of 2026-12-01
python3 -m evidence.packaging --as-of 2026-12-01
bash scripts/iac_gate.sh warn
```

For an existing plan, `python3 -m sensors.terraform --plan PLAN.json --out PAYLOAD.json` produces normalized input. Run `IAC_PAYLOAD=PAYLOAD.json bash scripts/iac_gate.sh enforce` to skip planning and reject violations. Use `IAC_PKG` to select one package or `IAC_DIR` to change the plan directory. The included plan deliberately raises warnings for an unencrypted database and an unapproved production change.

The [development locker](evidence/README.md) is optional. In an isolated environment with Docker, `docker compose up -d` builds the example service. Only use `python3 -m engine.run --push` with synthetic records and the local service. The adapter uses the demo root account. Local retrieval does not verify a fingerprint or fetch a remote object version. Stop the service with `docker compose down`.

Cloud inventory, Kubernetes and code-scanning collectors, scheduled replication and shared reviewer identities remain outside this implementation.

</details>

## Verify

Run the release tests with Node.js. The full suite also needs Python, OPA and Terraform. Install Elan for the separate [Lean checks](docs/reference/evidence-verdicts.md).

```sh
node --test demo/release.test.mjs demo/reply.test.mjs
./scripts/verify.sh
./scripts/check-lean.sh
```

[Verification](scripts/verify.sh) runs catalog, repository, Rego, Python and browser model checks plus the Terraform warning example. [Lean checks](scripts/check-lean.sh) compare generated logic for verdicts, policy evidence, attribution and S3 ownership, then check selected workflow and release cases. These checks cannot authenticate provider data. The [Pages workflow](.github/workflows/demo.yml) stages only approved static assets and the sample. [Discovery checks](scripts/check_repository.py) and [negative tests](scripts/test_check_repository.py) cover metadata, links and Compose bindings.

[Documentation](docs/README.md) · [Architecture](docs/reference/architecture.md) · [Contributing](.github/CONTRIBUTING.md) · [Security](.github/SECURITY.md) · [Code of conduct](.github/CODE_OF_CONDUCT.md) · [Apache-2.0](LICENSE)
