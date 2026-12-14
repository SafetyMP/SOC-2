# SOC-2 · Customer assurance for software releases

[**Try the Eastbank case**](https://safetymp.github.io/SOC-2/) · [Review a release privately](docs/release-evidence.md) · [Documentation](docs/README.md)

Check approval records on your own computer before answering a customer. Replace names with codes and keep the technical findings private. The customer draft covers one update. A separate local check helps repository owners see which settings need attention.

Eastbank is deciding whether to expand its routing software to two more depots. Two reviewers approved the update. Engineering now has two delivery records for the same release, and they identify different files. Can the customer rely on yesterday’s confirmation?

Open the fictional email thread as Priya, the supplier’s compliance lead. Compare each approved route with the file listed in that delivery record. Eastbank needs a separate check to establish what reached its drivers. **Stand by the answer** or **reopen the review**. Try the same evidence with a sent reply and an unsent draft. Open **Technical · Inspect and change the evidence** in the attachment. Remove the second approval, restore it, then change just the route listed for delivery. Choose how Priya should respond and see what happens when the next person checks the records. Nothing is sent.

## Use the project

| Audience | Task | Start here |
| --- | --- | --- |
| Assurance team | Trace approvals through the build to the file in the delivery record, compare a correction and prepare separate drafts. | [Customer case](https://safetymp.github.io/SOC-2/) · [Offline Node.js 22 command](docs/release-evidence.md#review-a-sanitized-packet-offline) |
| Repository owner | Check branch protection, required reviews and status checks, and workflow presence in one GitHub repository. | [Private Python and OPA assessment](docs/local-github-assessment.md) |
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
