# SOC-2 documentation

[Project README](../README.md) · [Try the synthetic demo](https://safetymp.github.io/SOC-2/) · [Open the technical trace](https://safetymp.github.io/SOC-2/#technical)

## Choose a path

| Task | Guide |
| --- | --- |
| Decide whether to close a repository settings ticket | [Repository owner exercise](../demo/README.md#repository-owner) |
| Check a release or compare two sanitized packets for an earlier reply | [Release evidence](release-evidence.md) |
| Walk through a fictional release or regenerate a sample report | [Workspace guide](../demo/README.md) |
| Collect three GitHub checks for one real repository and reopen a review | [Local assessment](local-github-assessment.md#collect-and-open) |
| Understand a failure or investigate missing evidence | [Results and scope](local-github-assessment.md#what-the-results-mean) · [Evidence verdicts](evidence-verdicts.md) |
| Check where reports and notes are stored | [Local data boundary](local-github-assessment.md#local-data-boundary) · [Security policy](../SECURITY.md) |
| Change a policy or contribute a fix | [Contributing](../CONTRIBUTING.md) · [Code of conduct](../CODE_OF_CONDUCT.md) · [Agent guide](../AGENTS.md) · [Reading index](../llms.txt) |

## Current reference

The [architecture guide](architecture.md) separates the private release review, GitHub settings assessment, public demo and reference runner. Only the settings assessment collects observations from a named repository.

| Component | What to look for |
| --- | --- |
| [Catalog](../catalog/README.md) and [policies](../policies/) | Control IDs, coverage by workflow and executable Rego checks |
| [Sensors](../sensors/README.md) and [engine](../engine/README.md) | Normalized inputs, collector limits, evaluation and scoring |
| [Procedural evidence](../procedural/README.md) | Sample file-presence and review-date checks |
| [Evidence utilities](../evidence/README.md) | Optional reference locker and packaging outside the private workflow |
| [Exception examples](../exceptions/README.md) | Waiver overlays for the reference runner. Review notes grant no waiver. |

## Historical decisions and validation

The [history folder](history/) preserves proposals and observations from earlier versions. Use the guides above for current behavior.

- [Original readiness design](history/readiness-layer-design.md) covers proposed schedules, storage and integrations.
- [September positioning change](history/DESIGN-PIVOT.md) describes the earlier focus on sensors.
- [Workspace redesign](history/workspace-redesign.md) records the original fixture-only viewer.
- [First-use review](history/workspace-usability-review.md) documents usability fixes and the checks performed at the time.
