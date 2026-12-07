#!/usr/bin/env python3
"""Runs the pinned `_exclude_tax_groups_from_tax_totals_summary` against the tax totals summaries that
real Odoo 20 returned in the `tax-totals` and `cash-rounding` capture scopes, and records the inputs,
the exclusion id sets and the outputs the pinned method returned.

    ODOO_OLD=<odoo-old checkout> python3 run-exclude-tax-groups-oracle.py > exclude-tax-groups-oracle.json

The method is a pure post-processor (no ORM, no `self`): its source is extracted verbatim from the pinned
`addons/account/models/account_tax.py:3062-3096` with `ast` (the checkout must be at the recorded commit
and clean, as in capture.sh) and executed with a dummy `self` and a stub `api.model`. The inputs are the
captured summaries, so no expected value is invented here. For every summary the exclusion sets cover: the
empty list, an id no group has, each single group id, a duplicated id, all group ids, the ids of each single
subtotal (complete removal of that subtotal), and one id of each subtotal (partial across subtotals). An
empty `tax_groups` subtotal is dropped even by the empty exclusion, as the source does.

Every record is produced twice: once on the captured summary (`augmented: false`), once on an augmented
copy (`augmented: true`) extended with the fields a full `_get_tax_totals_summary` can carry beyond the
captured shapes and that the source's opening `copy.deepcopy(tax_totals)` must preserve:
`non_deductible_tax_amount` / `non_deductible_tax_amount_currency` on every tax group (the keys
`account_tax.py:3039-3040` adds when taxed non-deductible lines exist) and a JSON-like `custom_metadata`
probe on the summary, every subtotal and every tax group. The non-deductible keys are source-backed; the
probe is a synthetic check of the deep-copy semantics, not a field Odoo defines. The method never reads
these keys, so the arithmetic must be unaffected by the augmentation.
"""

import ast
import copy
import json
import os
import subprocess
import sys
import types

ODOO_COMMIT = "67611077d3eee3553491e6e6a8afe5d538dbeb7b"
METHOD_FILE = "addons/account/models/account_tax.py"
METHOD_NAME = "_exclude_tax_groups_from_tax_totals_summary"
FIXTURE_DIR = os.path.dirname(os.path.abspath(__file__))
VECTOR_DIR = os.path.join(FIXTURE_DIR, "..", "vectors")
VECTOR_SCOPES = ["tax-totals.json", "cash-rounding.json"]


def check_checkout(odoo_old):
    head = subprocess.run(
        ["git", "-C", odoo_old, "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    if head != ODOO_COMMIT:
        sys.exit(f"refusing to run: {odoo_old} is at {head}, expected {ODOO_COMMIT}")
    dirty = subprocess.run(
        ["git", "-C", odoo_old, "status", "--porcelain", "--untracked-files=no"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    if dirty:
        sys.exit(f"refusing to run: {odoo_old} has local modifications")


def load_pinned_method(odoo_old):
    path = os.path.join(odoo_old, METHOD_FILE)
    with open(path) as handle:
        source = handle.read()
    tree = ast.parse(source)
    target = None
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef) and node.name == METHOD_NAME:
            target = node
            break
    if target is None:
        sys.exit(f"{METHOD_NAME} not found in {METHOD_FILE}")
    decorators = [ast.dump(d) for d in target.decorator_list]
    if (
        "Attribute(value=Name(id='api', ctx=Load()), attr='model', ctx=Load())"
        not in decorators
    ):
        sys.exit(f"{METHOD_NAME} is not decorated with @api.model as expected")
    segment = ast.get_source_segment(source, target)
    if segment is None:
        sys.exit(f"could not extract the source of {METHOD_NAME}")
    api = types.SimpleNamespace(model=lambda fn: fn)
    namespace = {"api": api, "copy": copy}
    exec(compile(segment, path, "exec"), namespace)
    return namespace[METHOD_NAME], target.lineno, target.end_lineno


def group_ids_of(summary):
    ids = []
    for subtotal in summary["subtotals"]:
        for group in subtotal["tax_groups"]:
            if group["id"] not in ids:
                ids.append(group["id"])
    return sorted(ids)


def exclusion_sets(summary):
    """The deterministic exclusion id sets run against one summary."""
    ids = group_ids_of(summary)
    raw = [[], [999999]]
    for group_id in ids:
        raw.append([group_id])
    if ids:
        raw.append([ids[0], ids[0]])
        raw.append(list(ids))
    if len(summary["subtotals"]) > 1:
        for subtotal in summary["subtotals"]:
            raw.append(sorted({g["id"] for g in subtotal["tax_groups"]}))
        firsts = [
            s["tax_groups"][0]["id"] for s in summary["subtotals"] if s["tax_groups"]
        ]
        if firsts:
            raw.append(firsts)
    seen, result = set(), []
    for exclusion in raw:
        key = tuple(exclusion)
        if key not in seen:
            seen.add(key)
            result.append(exclusion)
    return result


def augment(summary):
    """Extends a captured summary with the fields a full _get_tax_totals_summary can carry beyond the
    captured shapes: the non-deductible keys account_tax.py:3039-3040 adds to tax groups with taxed
    non-deductible lines, plus a JSON-like custom_metadata probe at summary, subtotal and group level.
    The method never reads these keys; they exist to pin the copy.deepcopy semantics."""
    augmented = copy.deepcopy(summary)
    augmented["custom_metadata"] = {"probe": ["summary", {"deep": [1, 2, 3]}]}
    for subtotal in augmented["subtotals"]:
        subtotal["custom_metadata"] = {"probe": ["subtotal", {"deep": [1, 2, 3]}]}
        for group in subtotal["tax_groups"]:
            group["non_deductible_tax_amount"] = group["tax_amount"]
            group["non_deductible_tax_amount_currency"] = group["tax_amount_currency"]
            group["custom_metadata"] = {"probe": ["group", {"deep": [1, 2, 3]}]}
    return augmented


def main():
    odoo_old = os.environ.get("ODOO_OLD", "/home/xiro/workspace/odoo-rewrite/odoo-old")
    odoo_old = os.path.abspath(odoo_old)
    check_checkout(odoo_old)
    method, start_line, end_line = load_pinned_method(odoo_old)
    sys.stderr.write(
        f"extracted {METHOD_NAME} from {METHOD_FILE}:{start_line}-{end_line}\n"
    )

    records = []
    for scope in VECTOR_SCOPES:
        with open(os.path.join(VECTOR_DIR, scope)) as handle:
            vector = json.load(handle)
        for case in vector["cases"]:
            summary = case.get("output", {}).get("summary")
            if summary is None:
                sys.stderr.write(f"skipping {case['name']}: no summary\n")
                continue
            for exclusion in exclusion_sets(summary):
                result = method(None, copy.deepcopy(summary), exclusion)
                records.append(
                    {
                        "source": scope,
                        "case": case["name"],
                        "ids": exclusion,
                        "augmented": False,
                        "output": result,
                    }
                )
            augmented_summary = augment(summary)
            for exclusion in exclusion_sets(augmented_summary):
                result = method(None, copy.deepcopy(augmented_summary), exclusion)
                records.append(
                    {
                        "source": scope,
                        "case": case["name"],
                        "ids": exclusion,
                        "augmented": True,
                        "output": result,
                    }
                )
    sys.stderr.write(
        f"recorded {len(records)} outputs from {len(VECTOR_SCOPES)} scopes\n"
    )
    json.dump(
        {
            "method": f"{METHOD_FILE}:{start_line}-{end_line}",
            "odooCommit": ODOO_COMMIT,
            "augmentation": (
                "Records with augmented=true run the pinned method on each captured summary extended "
                "with the non_deductible_tax_amount / non_deductible_tax_amount_currency keys that "
                "account_tax.py:3039-3040 adds to tax groups with taxed non-deductible lines, plus a "
                "JSON-like custom_metadata probe on the summary, every subtotal and every tax group; "
                "the probe is a synthetic check of the copy.deepcopy semantics, not an Odoo field."
            ),
            "records": records,
        },
        sys.stdout,
        indent=1,
        allow_nan=False,
    )
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
