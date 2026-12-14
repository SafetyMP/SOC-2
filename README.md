# SOC-2 · Customer assurance for software releases

[**Try the Eastbank case**](https://safetymp.github.io/SOC-2/) · [Review a release privately](docs/release-evidence.md) · [Documentation](docs/README.md)

Eastbank is deciding whether to expand its routing software to two more depots. Two reviewers approved the update. Engineering now has two delivery records for the same release, and they identify different files. Can the customer rely on yesterday’s confirmation?

Open the fictional email thread as Priya, the supplier’s compliance lead. Compare the route each record says the reviewers approved with what drivers received. **Stand by the answer** or **reopen the review**. Try the same evidence with a sent reply and an unsent draft. The review separates what to tell Eastbank from what engineering needs to resolve. Nothing is sent.

## Use the project

| Audience | Task | Start here |
| --- | --- | --- |
| Assurance team | Trace approvals through the build to the deployed file, compare a correction and prepare separate drafts. | [Release exercise](https://safetymp.github.io/SOC-2/#release) · [Offline Node.js 22 command](docs/release-evidence.md#review-a-sanitized-packet-offline) |
| Repository owner | Check branch protection, required reviews and status checks, and workflow presence in one GitHub repository. | [Settings exercise](https://safetymp.github.io/SOC-2/#settings) · [Private Python and OPA assessment](docs/local-github-assessment.md) |
| Developer | Run the synthetic workspace and inspect the policies and tests. | [Workspace guide](demo/README.md) · [Architecture](docs/reference/architecture.md) · [Contributing](.github/CONTRIBUTING.md) |

Run the sample with Python 3.11+ and open the printed loopback URL.

```sh
git clone https://github.com/SafetyMP/SOC-2.git
cd SOC-2
python3 scripts/serve_workspace.py
```

## Scope and privacy

A settings snapshot describes what the repository required when checked. A specific release needs its own approval and delivery evidence. The local command compares sanitized records that you authenticate separately. Missing evidence stays unresolved. No result is a SOC 2 report, CPA opinion or certification.

Keep reports, credentials and real evidence private. [Security policy](.github/SECURITY.md) · [Code of conduct](.github/CODE_OF_CONDUCT.md) · [Apache-2.0](LICENSE)
