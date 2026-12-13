#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
lean -DwarningAsError=true --run lean/EvidenceVerdict.lean | diff -u engine/evidence_verdicts.py -
lean -DwarningAsError=true --run lean/WorkflowInventory.lean | python3 sensors/test_github_assessment.py --lean-inventory
python3 sensors/test_github_assessment.py
lean -DwarningAsError=true --run lean/PolicyEvidence.lean | diff -u engine/policy_evidence.py -
lean -DwarningAsError=true --run lean/PolicyEvidence.lean --cases | python3 engine/test_evaluator.py --lean-evidence
lean -DwarningAsError=true --run lean/ControlAttribution.lean | diff -u engine/control_attribution.py -
lean -DwarningAsError=true --run lean/S3Binding.lean | diff -u sensors/s3_binding.py -
lean -DwarningAsError=true --run lean/ReleaseEvidence.lean | node scripts/check-release.mjs
