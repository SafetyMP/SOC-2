#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
lean -DwarningAsError=true --run lean/EvidenceVerdict.lean | diff -u engine/evidence_verdicts.py -
lean -DwarningAsError=true --run lean/WorkflowInventory.lean | python3 sensors/test_github_assessment.py --lean-inventory
python3 sensors/test_github_assessment.py
