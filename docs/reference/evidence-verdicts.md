# How the evaluator assigns a verdict

[Documentation](../README.md) · [Architecture](architecture.md) · [Reading a GitHub report](../guides/local-github-assessment.md#what-the-results-mean)

A repository that requires a single approving review can fail the two-reviewer rule. If the collector cannot read the rule, the result is missing evidence. Those two outcomes call for different follow-up. Check the observed settings for a failure and the collection diagnostics for missing evidence.

## Policy evidence

The Python evaluator consumes an 18-row decision table generated from [the Lean evidence model](../../lean/EvidenceVerdict.lean). Lean proves that PASS requires rows in the Python input, a nonempty observation from Rego, and a well-formed empty denial list. FAIL requires both row observations and at least one finding. Missing fields, inconsistent row observations and malformed denial lists yield MISSING. The proof covers how the evaluator combines observations. GitHub settings, Rego rule semantics, and operating effectiveness require their own evidence.

The evaluator also uses Lean’s [per-policy evidence schema](../../lean/PolicyEvidence.lean) for all ten shipped packages. For example, a plan approval row cannot supply evidence for an empty encryption inventory. Python and OPA evaluate the same input snapshot. The reference runner fingerprints that snapshot in the evidence record. OPA requires a nonempty array under the policy’s own key and a nonempty string identifier on every row. The policy still decides which attributes constitute a violation.

For multi-control packages, the real GitHub assessment and reference runner use a [Lean-generated attribution rule](../../lean/ControlAttribution.lean). A denial tagged for one configured control applies to that control. An untagged denial applies to all controls in the package. If a denial names an unconfigured control, confirmed failures remain visible and controls without a definitive result show MISSING. The GitHub report marks the assessment incomplete. Other packages keep their own verdicts.

## Collector limits

A repeated workflow ID makes the [GitHub workflow inventory](../../lean/WorkflowInventory.lean) incomplete even if the row count matches the reported total. See [collection rules and limits](../guides/local-github-assessment.md).

The Terraform sensor credits an S3 bucket with encryption evidence only when it sees a supported default algorithm and one configuration attributable to that bucket. Its Lean-generated rule rejects conflicting configurations and ambiguous owners. Unknown target values earn no credit. The plan records a proposed configuration. Deployed encryption and KMS key ownership need separate observations. [Model](../../lean/S3Binding.lean) · [Sensor](../../sensors/terraform.py)

## Verify the rules

From the repository root, install the [Python and OPA prerequisites](../guides/local-github-assessment.md#collect-and-open) and Elan for the pinned Lean toolchain. Run the checks below.

```sh
./scripts/check-lean.sh
python3 engine/test_evaluator.py
```

The [Lean check](../../scripts/check-lean.sh) compares generated Python modules with the committed versions and tests the collector and evaluator against model cases. The [evaluator tests](../../engine/test_evaluator.py) exercise the runtime with policy results and malformed responses. The local assessment reads the committed tables without invoking Lean.
