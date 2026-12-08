# Runs inside the Odoo shell with CAPTURE_META supplied by capture-tax-options.sh.
# Both addons are installed. The four option states are the real overrides or,
# separately, each addon's own super() implementation, never pkg-tax output.
import json
import subprocess
import sys

meta = CAPTURE_META  # noqa: F821
expected_commit = meta["odooCommit"]
commit = subprocess.run(
    ["git", "-c", "safe.directory=/odoo", "-C", "/odoo", "rev-parse", "HEAD"],
    capture_output=True,
    text=True,
    check=True,
).stdout.strip()
if commit != expected_commit:
    sys.exit(f"refusing to capture: Odoo is at {commit}, expected {expected_commit}")

modules = sorted(meta["modules"].split(","))
expected_modules = ["account", "l10n_account_withholding_tax", "l10n_us_account"]
installed = sorted(
    env["ir.module.module"]  # noqa: F821
    .search([("state", "=", "installed"), ("name", "in", expected_modules)])
    .mapped("name")
)
if modules != expected_modules or installed != expected_modules:
    sys.exit(
        f"refusing to capture: unexpected requested/installed modules {modules}/{installed}"
    )
if env["ir.module.module"].search([("state", "=", "installed"), ("demo", "=", True)]):  # noqa: F821
    sys.exit("refusing to capture: demo data is loaded")

company = env.company  # noqa: F821
if company.chart_template != "us" or company.account_fiscal_country_id.code != "US":
    sys.exit("refusing to capture: the US chart and fiscal country are required")
company.tax_calculation_rounding_method = "round_per_line"
currency = company.currency_id
Tax = env["account.tax"]  # noqa: F821

group = env["account.tax.group"].search(  # noqa: F821
    [
        ("company_id", "=", company.id),
        ("country_id", "=", company.account_fiscal_country_id.id),
    ],
    limit=1,
)
if not group:
    sys.exit("refusing to capture: the US chart has no tax group")


def addon_class(module):
    for cls in type(Tax).__mro__:
        if cls.__module__.startswith(f"odoo.addons.{module}."):
            return cls
    raise RuntimeError(f"{module} AccountTax is missing from the MRO")


withholding_class = addon_class("l10n_account_withholding_tax")
us_class = addon_class("l10n_us_account")

# Names and local ids stay stable even when the database's real ids differ.
definitions = [
    ("normal", 20.0, "percent", False),
    ("withholding", -10.0, "percent", True),
    ("zero_normal", 0.0, "percent", False),
    ("zero_withholding", 0.0, "percent", True),
    ("fixed_withholding", -2.0, "fixed", True),
]
records = {}
for name, amount, amount_type, is_withholding in definitions:
    records[name] = Tax.create(
        {
            "name": f"capture_{name}",
            "amount": amount,
            "amount_type": amount_type,
            "type_tax_use": "sale",
            "tax_group_id": group.id,
            "is_withholding_tax": is_withholding,
        }
    )
records["group"] = Tax.create(
    {
        "name": "capture_group",
        "amount_type": "group",
        "type_tax_use": "sale",
        "tax_group_id": group.id,
        "children_tax_ids": [(6, 0, [records["normal"].id, records["withholding"].id])],
    }
)
local = {tax.id: i + 1 for i, tax in enumerate(records.values())}


def tax_input(tax):
    common = {
        "id": local[tax.id],
        "sequence": tax.sequence,
        "amountType": tax.amount_type,
    }
    if tax.amount_type == "group":
        return {
            **common,
            "children": [tax_input(child) for child in tax.children_tax_ids],
        }
    return {
        **common,
        "amount": tax.amount,
        "includeBaseAmount": bool(tax.include_base_amount),
        "isWithholdingTax": bool(tax.is_withholding_tax),
        "countryCode": tax.country_id.code or None,
    }


def currency_input(record):
    return {
        "id": record.id,
        "rounding": record.rounding,
        "decimalPlaces": record.decimal_places,
    }


def line(tax_names, **overrides):
    return {
        "id": 0,
        "priceUnit": 100.0,
        "quantity": 1.0,
        "discount": 0.0,
        "rate": 1.0,
        "taxIds": [local[records[name].id] for name in tax_names],
        **overrides,
    }


cases = [
    ("normal-only-flag-absent", [line(["normal"])]),
    ("withholding-only-flag-absent", [line(["withholding"])]),
    ("mixed-flag-absent", [line(["normal", "withholding"])]),
    (
        "mixed-flag-false",
        [line(["normal", "withholding"], calculateWithholdingTaxes=False)],
    ),
    (
        "mixed-flag-true",
        [line(["normal", "withholding"], calculateWithholdingTaxes=True)],
    ),
    ("zero-taxes-flag-absent", [line(["zero_normal", "zero_withholding"])]),
    (
        "zero-taxes-flag-true",
        [line(["zero_normal", "zero_withholding"], calculateWithholdingTaxes=True)],
    ),
    ("group-flag-absent", [line(["group"])]),
    ("group-flag-true", [line(["group"], calculateWithholdingTaxes=True)]),
    (
        "fixed-withholding-flag-absent",
        [line(["normal", "fixed_withholding"], quantity=3.0, discount=10.0)],
    ),
    (
        "fixed-withholding-flag-true",
        [
            line(
                ["normal", "fixed_withholding"],
                quantity=3.0,
                discount=10.0,
                calculateWithholdingTaxes=True,
            )
        ],
    ),
    (
        "two-lines-independent-flags",
        [
            line(["normal", "withholding"], id=1),
            line(
                ["normal", "withholding"],
                id=2,
                priceUnit=50.0,
                calculateWithholdingTaxes=True,
            ),
        ],
    ),
]
by_local = {local[tax.id]: tax for tax in records.values()}


def prepare_line(values):
    kwargs = {
        "id": values["id"],
        "price_unit": values["priceUnit"],
        "quantity": values["quantity"],
        "discount": values["discount"],
        "rate": values["rate"],
        "currency_id": currency,
        "tax_ids": Tax.browse([by_local[tax_id].id for tax_id in values["taxIds"]]),
        "partner_id": env["res.partner"],  # noqa: F821
        "account_id": env["account.account"],  # noqa: F821
    }
    if "calculateWithholdingTaxes" in values:
        kwargs["calculate_withholding_taxes"] = values["calculateWithholdingTaxes"]
    return Tax._prepare_base_line_for_taxes_computation(None, **kwargs)


def run_variant(inputs, withholding_enabled, us_enabled):
    model = type(Tax)
    original_filter = model._add_tax_details_in_base_line
    original_us_key = model._prepare_base_line_tax_repartition_grouping_key
    try:
        if not withholding_enabled:
            model._add_tax_details_in_base_line = super(
                withholding_class, Tax
            )._add_tax_details_in_base_line
        if not us_enabled:
            model._prepare_base_line_tax_repartition_grouping_key = super(
                us_class, Tax
            )._prepare_base_line_tax_repartition_grouping_key

        base_lines = [prepare_line(values) for values in inputs]
        Tax._add_tax_details_in_base_lines(base_lines, company)
        Tax._round_base_lines_tax_details(base_lines, company)
        Tax._add_accounting_data_in_base_lines_tax_details(
            base_lines, company, include_caba_tags=False
        )
        result = []
        for base_line in base_lines:
            details = base_line["tax_details"]
            base_key = Tax._prepare_base_line_grouping_key(base_line)
            taxes = []
            for data in details["taxes_data"]:
                keeps = [
                    bool(
                        Tax._prepare_base_line_tax_repartition_grouping_key(
                            base_line, base_key, data, rep
                        )["__keep_zero_line"]
                    )
                    for rep in data["tax_reps_data"]
                ]
                taxes.append(
                    {
                        "taxId": local[data["tax"].id],
                        "groupTaxId": local[data["group"].id]
                        if data.get("group")
                        else None,
                        "baseAmountCurrency": data["base_amount_currency"],
                        "baseAmount": data["base_amount"],
                        "taxAmountCurrency": data["tax_amount_currency"],
                        "taxAmount": data["tax_amount"],
                        "keepZeroLines": keeps,
                    }
                )
            result.append(
                {
                    "id": base_line["id"],
                    "totalExcludedCurrency": details["total_excluded_currency"],
                    "totalExcluded": details["total_excluded"],
                    "totalIncludedCurrency": details["total_included_currency"],
                    "totalIncluded": details["total_included"],
                    "taxes": taxes,
                }
            )
        return result
    finally:
        model._add_tax_details_in_base_line = original_filter
        model._prepare_base_line_tax_repartition_grouping_key = original_us_key


output_cases = []
for name, lines in cases:
    output_cases.append(
        {
            "name": name,
            "lines": lines,
            "output": {
                "none": run_variant(lines, False, False),
                "withholding": run_variant(lines, True, False),
                "us": run_variant(lines, False, True),
                "both": run_variant(lines, True, True),
            },
        }
    )

# Fail closed if an override did not actually run.
mixed = next(case for case in output_cases if case["name"] == "mixed-flag-absent")
if (
    len(mixed["output"]["none"][0]["taxes"]) != 2
    or len(mixed["output"]["both"][0]["taxes"]) != 1
):
    sys.exit("refusing to capture: withholding override did not change the mixed case")
zero = next(case for case in output_cases if case["name"] == "zero-taxes-flag-true")
if (
    not zero["output"]["both"][0]["taxes"][0]["keepZeroLines"]
    or not zero["output"]["both"][0]["taxes"][0]["keepZeroLines"][0]
):
    sys.exit("refusing to capture: US override did not keep a zero line")
if zero["output"]["withholding"][0]["taxes"][0]["keepZeroLines"][0]:
    sys.exit("refusing to capture: disabling the US override did not clear its flag")

input_data = {
    "fiscalCountryCode": company.account_fiscal_country_id.code,
    "chartTemplate": company.chart_template,
    "currency": currency_input(currency),
    "company": {
        "currency": currency_input(company.currency_id),
        "taxCalculationRoundingMethod": "round_per_line",
    },
    "taxes": [tax_input(tax) for tax in records.values()],
}
env.cr.rollback()  # noqa: F821
sys.stdout.write(
    json.dumps(
        {
            "version": 1,
            "kind": "tax-option",
            "scope": "withholding-taxes-excluded-from-totals",
            "option": "withholding-taxes-excluded-from-totals",
            "interactionOption": "us-keep-zero-tax-lines",
            "oracle": {
                "odoo": "20",
                "commit": expected_commit,
                "modules": expected_modules,
                "demoData": False,
                "database": "empty database, US chart and both addons installed, rolled back after capture",
                "dockerImageId": meta["imageId"],
                "imageInputsSha256": meta["imageInputsSha256"],
                "pythonBaseImageDigest": meta["pythonBaseDigest"],
                "postgresImage": meta["postgresImage"],
                "call": "Odoo _add_tax_details_in_base_lines, _round_base_lines_tax_details and "
                "_add_accounting_data_in_base_lines_tax_details; each override independently enabled "
                "or bypassed via super() through the model MRO",
            },
            "generator": {
                "name": "withholding-taxes-excluded-from-totals-v1",
                "cases": len(output_cases),
            },
            "input": input_data,
            "cases": output_cases,
        },
        indent=1,
        allow_nan=False,
    )
    + "\n"
)
