# SOC-2 · GitHub configuration and release evidence

This repository provides two local tools. A **Python and OPA/Rego assessor** checks the configuration of one GitHub repository. A **Node.js release reviewer** traces approvals to the file listed for deployment and detects when a revised record undermines an earlier confirmation.

**[Try the business demo →](https://safetymp.github.io/SOC-2/)** Decide which customer replies need a second review. The simulation uses fictional records. It never inspects your repository or sends a message.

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

## Assess a GitHub repository

Use Python 3.11+, OPA and an authenticated GitHub CLI with [read access](docs/guides/local-github-assessment.md#permissions-and-troubleshooting). Replace `OWNER/REPO` with one authorized repository.

```sh
python3 -m pip install -r requirements.txt
python3 scripts/assess_github.py --repo OWNER/REPO
```

Run the viewer command printed by the assessor. Keep credentials with the CLI and evidence outside Git checkouts. A configuration snapshot cannot prove an individual release was reviewed. Authenticate release records separately. Neither workflow establishes customer receipt, SOC 2 certification or an audit opinion.

## Verify

Run the release tests with Node.js. The full suite also needs Python, OPA and Terraform. Install Elan for the separate [Lean checks](docs/reference/evidence-verdicts.md).

```sh
node --test demo/release.test.mjs demo/reply.test.mjs
./scripts/verify.sh
./scripts/check-lean.sh
```

[Documentation](docs/README.md) · [Architecture](docs/reference/architecture.md) · [Contributing](.github/CONTRIBUTING.md) · [Security](.github/SECURITY.md) · [Code of conduct](.github/CODE_OF_CONDUCT.md) · [Apache-2.0](LICENSE)
