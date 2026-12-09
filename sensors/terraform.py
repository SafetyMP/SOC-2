import argparse
import json
import os
from collections import defaultdict

if __package__:
    from .s3_binding import ADDRESS_SUFFIXES, ADMIT
else:  # Preserve the direct script entry point.
    from s3_binding import ADDRESS_SUFFIXES, ADMIT


def _walk(module):
    for r in module.get("resources", []):
        yield r
    for child in module.get("child_modules", []):
        yield from _walk(child)


def _has_cmk(value):
    """A non-empty kms_key_id or kms_master_key_id is a customer-managed key."""
    if isinstance(value, dict):
        for field in ("kms_key_id", "kms_master_key_id"):
            key = value.get(field)
            if isinstance(key, str) and key.strip():
                return True
        return any(_has_cmk(child) for child in value.values())
    if isinstance(value, list):
        return any(_has_cmk(child) for child in value)
    return False


_READ_ONLY_ACTIONS = frozenset({"no-op", "read"})


def _variable_value(plan, name):
    variables = plan.get("variables")
    if not isinstance(variables, dict):
        return None
    spec = variables.get(name)
    if not isinstance(spec, dict):
        return None
    return spec.get("value")


def _plan_mutates(plan):
    """True when any resource change is outside no-op and read."""
    changes = plan.get("resource_changes")
    if not isinstance(changes, list):
        return False
    for item in changes:
        change = item.get("change") if isinstance(item, dict) else None
        actions = change.get("actions") if isinstance(change, dict) else None
        if isinstance(actions, list) and not set(actions).issubset(_READ_ONLY_ACTIONS):
            return True
    return False


def _change_plan(plan):
    environment = "nonprod" if _variable_value(plan, "environment") == "nonprod" else "prod"
    return {
        "id": "terraform",
        "environment": environment,
        "mutating": _plan_mutates(plan),
        "approved": _variable_value(plan, "change_approved") is True,
    }


def _s3_claims(resources):
    owners = defaultdict(set)
    claims = defaultdict(list)
    for index, resource in enumerate(resources):
        if resource.get("type") != "aws_s3_bucket" or resource.get("mode", "managed") != "managed":
            continue
        values = resource.get("values") or {}
        address = resource.get("address")
        if isinstance(address, str) and address:
            for alias in (address + suffix for suffix in ADDRESS_SUFFIXES):
                owners[alias].add(index)
            for value in (values.get("bucket"), values.get("id")):
                if isinstance(value, str) and value.strip():
                    owners[value].add(index)
        inline = values.get("server_side_encryption_configuration")
        if inline:
            claims[index].append((1, inline))

    for resource in resources:
        if (resource.get("type") != "aws_s3_bucket_server_side_encryption_configuration"
                or resource.get("mode", "managed") != "managed"):
            continue
        values = resource.get("values") or {}
        target = values.get("bucket")
        candidates = owners.get(target, ()) if isinstance(target, str) else ()
        for index in candidates:
            claims[index].append((len(candidates), [values]))
    return claims


def _s3_encryption(claims):
    owner_count = claims[0][0] if claims else 0
    if not ADMIT[min(owner_count, 2)][min(len(claims), 2)]:
        return False, False
    # S3 exposes one configuration, rule and default encryption algorithm per bucket.
    block = claims[0][1]
    for field in ("rule", "apply_server_side_encryption_by_default"):
        if not isinstance(block, list) or len(block) != 1 or not isinstance(block[0], dict):
            return False, False
        block = block[0].get(field)
    if not isinstance(block, list) or len(block) != 1 or not isinstance(block[0], dict):
        return False, False
    algorithm = block[0].get("sse_algorithm")
    if algorithm == "AES256":
        return True, False
    if algorithm in ("aws:kms", "aws:kms:dsse"):
        key = block[0].get("kms_master_key_id")
        has_key = isinstance(key, str) and bool(key.strip())
        aws_alias = has_key and (key.startswith("alias/aws/") or ":alias/aws/" in key)
        return True, has_key and not aws_alias
    return False, False


def normalize_plan(plan):
    data_resources = []
    root = (plan.get("planned_values") or {}).get("root_module") or {}
    resources = list(_walk(root))

    s3_claims = _s3_claims(resources)
    for index, r in enumerate(resources):
        t = r.get("type")
        v = r.get("values") or {}
        addr = r.get("address", "")
        if t == "aws_db_instance":
            data_resources.append({"id": addr, "type": "rds", "environment": "prod",
                                   "encrypted": bool(v.get("storage_encrypted", False)),
                                   "customer_managed_key": _has_cmk(v)})
        elif t in ("aws_ebs_volume", "google_compute_disk", "azurerm_managed_disk"):
            data_resources.append({"id": addr, "type": "ebs_volume", "environment": "prod",
                                   "encrypted": bool(v.get("encrypted", False)),
                                   "customer_managed_key": _has_cmk(v)})
        elif t == "aws_s3_bucket" and r.get("mode", "managed") == "managed":
            encrypted, cmk = _s3_encryption(s3_claims[index])
            data_resources.append({"id": addr, "type": "s3_bucket", "environment": "prod",
                                   "encrypted": encrypted, "customer_managed_key": cmk})
    return {"data_resources": data_resources, "plans": [_change_plan(plan)]}


def from_plan_file(path):
    with open(path) as fh:
        return normalize_plan(json.load(fh))


def main():
    ap = argparse.ArgumentParser(description="Terraform-plan sensor -> normalized data_resources payload")
    ap.add_argument("--plan", required=True, help="path to `terraform show -json <plan>` output")
    ap.add_argument("--out", default=None, help="write payload here (default: stdout)")
    args = ap.parse_args()
    payload = from_plan_file(args.plan)
    if args.out:
        os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
        with open(args.out, "w") as fh:
            json.dump(payload, fh, indent=2)
        print(f"# wrote {len(payload['data_resources'])} data_resources -> {args.out}")
    else:
        print(json.dumps(payload, indent=2))


if __name__ == "__main__":
    main()
