#!/usr/bin/env python3
"""Extracts the scenario of account/tests/test_taxes_tax_totals_summary.py::
test_cash_rounding_with_excluded_tax_groups (:1699) into excluded-tax-groups-ported.json.

    ODOO_OLD=<odoo-old checkout> python3 extract-excluded-tax-groups-case.py > excluded-tax-groups-ported.json

Runs the real test method against the TestTaxCommon stand-in of extract-tax-totals-cases.py (no database):
the document is recorded by the stand-in's populate_document, and the expected values and the excluded tax
group ids are captured from the test's own assert_tax_totals_summary call. The tax amounts are NOT computed
here; the TypeScript test recomputes them with the pkg-tax pipeline, applies
excludeTaxGroupsFromTaxTotalsSummary and compares against the expected values.

The test never sets tax_calculation_rounding_method, so it runs with the company default, which is
round_globally (addons/account/models/company.py:132-135, default='round_globally'); the stand-in defaults
to round_per_line, so the recorded companyRoundingMethod is the company default, not the stand-in's.
"""

import copy
import importlib.util
import json
import os
import subprocess
import sys
import types

ODOO_COMMIT = "67611077d3eee3553491e6e6a8afe5d538dbeb7b"
FIXTURE_DIR = os.path.dirname(os.path.abspath(__file__))
EXTRACTOR = os.path.join(FIXTURE_DIR, "extract-tax-totals-cases.py")


def check_checkout(odoo_old):
    # Same gate as run-exclude-tax-groups-oracle.py: the wrong commit or a dirty tree would extract
    # literals that are not the pinned test's own.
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


def load_extractor():
    spec = importlib.util.spec_from_file_location("extract_tax_totals_cases", EXTRACTOR)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class GroupList(list):
    """The stand-in's account.tax.group.create returns a plain list; the test slices it and reads .ids."""

    def __getitem__(self, index):
        result = super().__getitem__(index)
        return GroupList(result) if isinstance(index, slice) else result

    @property
    def ids(self):
        return [group.id for group in self]


def main():
    odoo_old = os.environ.get("ODOO_OLD", "/home/xiro/workspace/odoo-rewrite/odoo-old")
    odoo_old = os.path.abspath(odoo_old)
    check_checkout(odoo_old)
    mod = load_extractor()
    mod.install_stubs()

    captured = {}

    def assert_tax_totals_summary(
        self,
        document,
        expected_values,
        excluded_tax_group_ids=None,
        soft_checking=False,
    ):
        captured["document"] = document["_snapshot"]
        captured["expected"] = expected_values
        captured["excluded_tax_group_ids"] = excluded_tax_group_ids

    mod.StubTestTaxCommon.assert_tax_totals_summary = assert_tax_totals_summary

    source = open(mod.TEST_FILE).read()
    module = types.ModuleType("test_taxes_tax_totals_summary")
    exec(compile(source, mod.TEST_FILE, "exec"), module.__dict__)
    test_class = module.TestTaxesTaxTotalsSummary
    test_class.setUpClass()
    test_class.tax_groups = GroupList(test_class.tax_groups)
    instance = test_class()
    instance.test_cash_rounding_with_excluded_tax_groups()

    snapshot = captured["document"]
    scenario = {
        "generator": "test_cash_rounding_with_excluded_tax_groups",
        "index": 1,
        "source": "addons/account/tests/test_taxes_tax_totals_summary.py:1699",
        "currency": snapshot["currency"],
        "companyCurrency": snapshot["companyCurrency"],
        "rate": snapshot["rate"],
        # The test does not set the rounding method; the company default is round_globally (company.py:135).
        "companyRoundingMethod": "round_globally",
        "standInDefaultRoundingMethod": snapshot["companyRoundingMethod"],
        "lines": snapshot["lines"],
        "cashRounding": snapshot["cashRounding"],
        "excludedTaxGroupIds": captured["excluded_tax_group_ids"],
        "expected": mod.convert_expected(captured["expected"]),
    }
    json.dump(scenario, sys.stdout, indent=1, allow_nan=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
