# SOC-2 documentation

[Project overview](../README.md) · [Architecture and data boundaries](reference/architecture.md) · [Contributing](../.github/CONTRIBUTING.md)

## Local workflows

| Guide | Start here |
| --- | --- |
| [Release evidence](guides/release-evidence.md) | [Review one packet](guides/release-evidence.md#review-a-sanitized-packet-offline) · [Compare revisions](guides/release-evidence.md#recheck-an-earlier-draft) · [Route a reply](guides/release-evidence.md#route-the-reply) · [Input contract](guides/release-evidence.md#input-contract) |
| [GitHub assessment](guides/local-github-assessment.md) | [Collect and open a report](guides/local-github-assessment.md#collect-and-open) · [Read the results](guides/local-github-assessment.md#what-the-results-mean) · [Troubleshoot](guides/local-github-assessment.md#permissions-and-troubleshooting) · [Protect private evidence](guides/local-github-assessment.md#local-data-boundary) |

## Implementation reference

| Component | What to look for |
| --- | --- |
| [Evidence verdicts](reference/evidence-verdicts.md) | How the policy engine distinguishes a passing observation from an unavailable or conflicting input |
| [Catalog](../catalog/README.md) and [policies](../policies/) | Control IDs, coverage by workflow and executable Rego checks |
| [Sensors](../sensors/README.md) and [engine](../engine/README.md) | Normalized inputs, collector limits, evaluation and scoring |
| [Reference examples](../examples/README.md) | Synthetic inputs, sample Terraform and a development locker |
| [Procedural evidence](../examples/procedural/README.md) | Sample file-presence and review-date checks |
| [Evidence utilities](../evidence/README.md) | Optional reference locker and packaging outside the private workflow |
| [Exception examples](../examples/exceptions/README.md) | Waiver overlays for the reference runner. Review notes grant no waiver. |

## Simulation and development

The [business demo](https://safetymp.github.io/SOC-2/) runs entirely on fictional records. The [workspace guide](../demo/README.md) covers the customer case, [repository owner exercise](../demo/README.md#repository-owner), fixture generation and local web development.

[Security](../.github/SECURITY.md) · [Code of conduct](../.github/CODE_OF_CONDUCT.md) · [Agent instructions](../AGENTS.md) · [Reading index](../llms.txt) · [Historical designs and validation](history/README.md)
