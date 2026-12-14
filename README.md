# SOC-2 · Customer assurance for software releases

[**Try the Eastbank case**](https://safetymp.github.io/SOC-2/) · [Review a release privately](docs/release-evidence.md) · [Documentation](docs/README.md)

Cedarline sells routing software. Its customers want to know if two people approved the instructions listed for their drivers. Priya’s team prepared three confirmations. Then the records changed.

**Lead the review.** Reusing the replies could leave Eastbank relying on a disputed answer. Reopening all three would spend time on Brook Foods even though its records agree. SOC-2 compares the original evidence with today’s record for each delivery. Priya can concentrate on the replies that need a decision.

**Challenge the time saving.** Choose **Compare records first**. In this fictional inbox, two replies need follow-up. Allow three minutes to gather and compare each pair of records and the team spends 39 minutes instead of 45. At eight minutes per pair, the same plan takes 54 minutes. Try filing the evidence with each answer before buying more software.

**As Priya**, check whether yesterday’s answer still holds. Review the records inside the company and keep names and technical findings out of the customer reply. Compare the same discrepancy with a sent message and an unsent draft. Open **Technical · Inspect and change the evidence** to trace the difference to a reviewer, a version or a file.

**As Alex**, propose a trial at one depot, switch both or stay on paper. Change the drivers’ report and each manager’s rehearsal results. A supported answer about the listed file alone cannot tell you what reached a device or whether a depot can switch. All records are fictional and nothing is sent.

[SafetyMP · When should a supplier revisit a customer promise?](https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/soc.md)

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
