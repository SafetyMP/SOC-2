import json
import os
import re
import subprocess

from engine.control_attribution import CONTROL_VERDICTS
from engine.evidence_verdicts import VERDICTS
from engine.policy_evidence import POLICY_EVIDENCE
from engine.scorer import MISSING

_REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CTRL_RE = re.compile(r"^(CTRL-[A-Z]+-\d+):")

def _rel(path):
    return os.path.relpath(os.path.abspath(path), _REPO_ROOT)


def payload_is_empty(doc):
    """True when a deny-contains rule would see no rows.

    Matches policies/lib/payload.rego. An empty object, an empty list, or an
    object whose array fields are all empty is not evidence.
    """
    if isinstance(doc, list):
        return len(doc) == 0
    if isinstance(doc, dict):
        arrays = [v for v in doc.values() if isinstance(v, list)]
        if not arrays:
            return True
        return all(len(v) == 0 for v in arrays)
    return True


def _missing(error, rego_empty=None):
    out = {"status": MISSING, "findings": [], "error": error}
    if rego_empty is not None:
        out["rego_empty"] = rego_empty
    return out


def evaluate(package, payload_path, policies_dir="policies"):
    try:
        with open(payload_path, "rb") as fh:
            payload_bytes = fh.read()
    except OSError as err:
        return _missing(str(err))
    return evaluate_payload(package, payload_bytes, policies_dir)


def evaluate_payload(package: str, payload_bytes: bytes, policies_dir: str = "policies") -> dict:
    """Use one snapshot for Python's row check and OPA's package and evidence queries."""
    try:
        payload_text = payload_bytes.decode("utf-8")
        loaded = json.loads(payload_text)
    except (UnicodeDecodeError, json.JSONDecodeError) as err:
        return _missing(str(err))

    py_empty = payload_is_empty(loaded)
    schema = POLICY_EVIDENCE.get(package)
    empty_query = "data.lib.payload.empty"
    if schema:
        collection, identity = map(json.dumps, schema)
        empty_query = f"data.lib.payload.package_empty({collection}, {identity})"
    query = f'{{"deny": data.{package}.deny, "empty": {empty_query}}}'
    try:
        proc = subprocess.run(
            ["opa", "eval", "--format=json", "-d", _rel(policies_dir), "--stdin-input", query],
            input=payload_text,
            capture_output=True,
            text=True,
            cwd=_REPO_ROOT,
        )
    except FileNotFoundError:
        if py_empty:
            return _missing("empty input")
        return _missing("opa not on PATH")

    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()
        if py_empty:
            return _missing("empty input")
        return _missing(detail or "opa eval failed")

    try:
        doc = json.loads(proc.stdout)
    except json.JSONDecodeError as e:
        if py_empty:
            return _missing("empty input")
        return _missing(f"opa output not JSON: {e}")

    match doc:
        case {"result": [{"expressions": [{"value": dict() as value}]}]}:
            pass
        case _:
            return _missing("empty input" if py_empty else "OPA returned an invalid evaluation result")

    empty = value.get("empty")
    rego_rows = "present" if empty is False else "empty" if empty is True else "unknown"
    findings = value.get("deny")
    if isinstance(findings, list) and all(isinstance(f, str) and f.strip() for f in findings):
        denials = "findings" if findings else "clear"
    else:
        denials = "unknown"
    status = VERDICTS[not py_empty, rego_rows, denials]
    if status == MISSING:
        message = "empty input" if py_empty or empty is True else "OPA returned an invalid evaluation result"
        if empty is True and schema:
            message = f"missing or malformed evidence rows in {schema[0]}"
        return _missing(message, rego_empty=empty if isinstance(empty, bool) else None)
    return {"status": status, "findings": findings}


UNMAPPED_DENIAL = "Policy returned a control ID outside its configured package. Check the policy and control mapping."


def _partition_findings(findings, control_ids):
    per = {cid: [] for cid in control_ids}
    outside = False
    for finding in findings:
        match = CTRL_RE.match(finding)
        if match is None:
            for assigned in per.values():
                assigned.append(finding)
        elif match.group(1) in per:
            per[match.group(1)].append(finding)
        else:
            outside = True
    return per, outside


def attribute_findings(findings, control_ids):
    """Return the applicable findings for callers that only need the messages."""
    return _partition_findings(findings, control_ids)[0]


def control_verdicts(result: dict, control_ids) -> tuple[dict, bool]:
    """Split one package result and indicate incomplete attribution."""
    if result["status"] == MISSING:
        notes = result.get("findings") or [{"note": result.get("error", "no result")}]
        return {cid: {"status": MISSING, "findings": list(notes)} for cid in control_ids}, True

    per, outside = _partition_findings(result["findings"], control_ids)
    verdicts = {}
    for cid, findings in per.items():
        status = CONTROL_VERDICTS[bool(findings), outside]
        if status == MISSING:
            findings = [UNMAPPED_DENIAL]
        verdicts[cid] = {"status": status, "findings": findings}
    return verdicts, outside
