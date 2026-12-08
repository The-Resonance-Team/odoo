# Real Odoo 20 oracle for the AR grouping key and the shared withholding filter.
# capture-tax-options.sh supplies CAPTURE_META and runs this file in odoo-bin shell.
import json
import subprocess
import sys

meta = CAPTURE_META  # noqa: F821
commit = subprocess.run(
    ["git", "-c", "safe.directory=/odoo", "-C", "/odoo", "rev-parse", "HEAD"],
    capture_output=True,
    text=True,
    check=True,
).stdout.strip()
if commit != meta["odooCommit"]:
    sys.exit(f"refusing to capture: Odoo is at {commit}, expected {meta['odooCommit']}")

modules = ["account", "l10n_account_withholding_tax", "l10n_ar_withholding"]
installed = sorted(
    env["ir.module.module"]  # noqa: F821
    .search([("state", "=", "installed"), ("name", "in", modules)])
    .mapped("name")
)
if installed != modules:
    sys.exit(f"refusing to capture: required modules are not installed: {installed}")
if env["ir.module.module"].search([("state", "=", "installed"), ("demo", "=", True)]):  # noqa: F821
    sys.exit("refusing to capture: demo data is loaded")

company = env.company  # noqa: F821
if company.account_fiscal_country_id.code != "AR":
    sys.exit(
        f"refusing to capture: fiscal country is {company.account_fiscal_country_id.code}"
    )
company.tax_calculation_rounding_method = "round_per_line"
currency = company.currency_id
Tax = env["account.tax"]  # noqa: F821

groups = {}
for code in ("ar", "vn"):
    groups[code] = env["account.tax.group"].create(  # noqa: F821
        {
            "name": f"capture_{code}_group",
            "company_id": company.id,
            "country_id": env.ref(f"base.{code}").id,  # noqa: F821
        }
    )

definitions = [
    ("normal_zero", "ar", 0.0, False),
    ("ar_zero", "ar", 0.0, True),
    ("ar_negative", "ar", -10.0, True),
    ("foreign_zero", "vn", 0.0, True),
    ("normal_ten", "ar", 10.0, False),
]
records = {}
for name, country, amount, withholding in definitions:
    records[name] = Tax.create(
        {
            "name": f"capture_{name}",
            "amount": amount,
            "amount_type": "percent",
            "type_tax_use": "sale",
            "tax_group_id": groups[country].id,
            "is_withholding_tax": withholding,
        }
    )
records["group"] = Tax.create(
    {
        "name": "capture_group",
        "amount_type": "group",
        "type_tax_use": "sale",
        "tax_group_id": groups["ar"].id,
        "children_tax_ids": [
            (6, 0, [records["normal_zero"].id, records["ar_zero"].id])
        ],
    }
)
local = {tax.id: i + 1 for i, tax in enumerate(records.values())}
by_local = {local[tax.id]: tax for tax in records.values()}
rep_ids = sorted(
    {
        rep.id
        for tax in records.values()
        for rep in tax.invoice_repartition_line_ids | tax.refund_repartition_line_ids
    }
)
rep_local = {rep_id: i + 1 for i, rep_id in enumerate(rep_ids)}


def tax_input(tax):
    common = {
        "id": local[tax.id],
        "sequence": tax.sequence,
        "amountType": tax.amount_type,
        "isWithholdingTax": bool(tax.is_withholding_tax),
        "countryCode": tax.country_code or None,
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
        "repartitionLines": [
            {
                "id": rep_local[rep.id],
                "factorPercent": rep.factor_percent,
                "repartitionType": rep.repartition_type,
                "documentType": rep.document_type,
                "useInTaxClosing": bool(rep.use_in_tax_closing),
            }
            for rep in tax.invoice_repartition_line_ids
            | tax.refund_repartition_line_ids
        ],
    }


def currency_input(record):
    return {
        "id": record.id,
        "rounding": record.rounding,
        "decimalPlaces": record.decimal_places,
    }


def addon_class(module):
    for cls in type(Tax).__mro__:
        if cls.__module__.startswith(f"odoo.addons.{module}."):
            return cls
    raise RuntimeError(f"{module} AccountTax is missing from the MRO")


ar_class = addon_class("l10n_ar_withholding")
withholding_class = addon_class("l10n_account_withholding_tax")


def line(names, record_kind="move", record_names=None, **overrides):
    if record_names is None:
        record_names = names
    return {
        "id": 0,
        "priceUnit": 100.0,
        "quantity": 1.0,
        "discount": 0.0,
        "rate": 1.0,
        "taxIds": [local[records[name].id] for name in names],
        "recordKind": record_kind,
        "recordTaxIds": [local[records[name].id] for name in record_names],
        **overrides,
    }


cases = [
    ("move-ar-zero-included", line(["ar_zero"], calculateWithholdingTaxes=True)),
    ("move-ar-zero-flag-absent", line(["ar_zero"])),
    ("move-ar-zero-flag-false", line(["ar_zero"], calculateWithholdingTaxes=False)),
    ("move-ar-nonzero-included", line(["ar_negative"], calculateWithholdingTaxes=True)),
    (
        "move-mixed-included",
        line(["normal_zero", "ar_zero"], calculateWithholdingTaxes=True),
    ),
    ("move-mixed-filtered", line(["normal_zero", "ar_zero"])),
    (
        "move-foreign-withholding",
        line(["foreign_zero"], calculateWithholdingTaxes=True),
    ),
    ("move-normal-only", line(["normal_zero"], calculateWithholdingTaxes=True)),
    (
        "no-record-ar-withholding",
        line(["ar_zero"], record_kind="none", calculateWithholdingTaxes=True),
    ),
    (
        "dict-record-ar-withholding",
        line(["ar_zero"], record_kind="dict", calculateWithholdingTaxes=True),
    ),
    ("record-ar-computed-normal", line(["normal_zero"], record_names=["ar_zero"])),
    (
        "record-normal-computed-ar",
        line(["ar_zero"], record_names=["normal_zero"], calculateWithholdingTaxes=True),
    ),
    ("group-with-ar-child", line(["group"], calculateWithholdingTaxes=True)),
    ("move-mixed-nonzero-filtered", line(["normal_ten", "ar_zero"])),
]


def prepare_line(values):
    record_taxes = Tax.browse(
        [by_local[tax_id].id for tax_id in values["recordTaxIds"]]
    )
    if values["recordKind"] == "move":
        record = env["account.move.line"].new(  # noqa: F821
            {"tax_ids": [(6, 0, record_taxes.ids)]}
        )
    elif values["recordKind"] == "dict":
        record = {"tax_ids": record_taxes}
    else:
        record = None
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
    return Tax._prepare_base_line_for_taxes_computation(record, **kwargs)


def run_variant(values, ar_enabled, withholding_enabled):
    model = type(Tax)
    original_filter = model._add_tax_details_in_base_line
    original_key = model._prepare_base_line_tax_repartition_grouping_key
    try:
        if not withholding_enabled:
            model._add_tax_details_in_base_line = super(
                withholding_class, Tax
            )._add_tax_details_in_base_line
        if not ar_enabled:
            model._prepare_base_line_tax_repartition_grouping_key = super(
                ar_class, Tax
            )._prepare_base_line_tax_repartition_grouping_key

        base_line = prepare_line(values)
        Tax._add_tax_details_in_base_lines([base_line], company)
        Tax._round_base_lines_tax_details([base_line], company)
        Tax._add_accounting_data_in_base_lines_tax_details(
            [base_line], company, include_caba_tags=False
        )
        details = base_line["tax_details"]
        taxes = [
            {
                "taxId": local[data["tax"].id],
                "groupTaxId": local[data["group"].id] if data.get("group") else None,
                "baseAmountCurrency": data["base_amount_currency"],
                "baseAmount": data["base_amount"],
                "taxAmountCurrency": data["tax_amount_currency"],
                "taxAmount": data["tax_amount"],
                "reps": [
                    {
                        "id": rep_local[rep["tax_rep"].id],
                        "keepZeroLine": bool(rep["grouping_key"]["__keep_zero_line"]),
                    }
                    for rep in data["tax_reps_data"]
                ],
            }
            for data in details["taxes_data"]
        ]
        prepared = Tax._prepare_tax_lines([base_line], company)
        return {
            "totalExcludedCurrency": details["total_excluded_currency"],
            "totalExcluded": details["total_excluded"],
            "totalIncludedCurrency": details["total_included_currency"],
            "totalIncluded": details["total_included"],
            "taxes": taxes,
            "keptTaxLines": [
                {
                    "repartitionLineId": rep_local[item["tax_repartition_line_id"]],
                    "taxBaseAmount": item["tax_base_amount"],
                    "amountCurrency": item["amount_currency"],
                    "balance": item["balance"],
                }
                for item in prepared["tax_lines_to_add"]
            ],
        }
    finally:
        model._add_tax_details_in_base_line = original_filter
        model._prepare_base_line_tax_repartition_grouping_key = original_key


output_cases = []
for name, values in cases:
    output_cases.append(
        {
            "name": name,
            "line": values,
            "output": {
                "none": run_variant(values, False, False),
                "ar": run_variant(values, True, False),
                "withholding": run_variant(values, False, True),
                "both": run_variant(values, True, True),
            },
        }
    )

# Two identical computed taxes have different source records. Odoo includes
# __keep_zero_line in its grouping key before it removes zero-amount groups.
multi_lines = [
    line(["normal_zero"], id=1, priceUnit=100.0),
    line(["normal_zero"], id=2, priceUnit=200.0, record_names=["ar_zero"]),
]


def run_multi(lines, ar_enabled, withholding_enabled):
    model = type(Tax)
    original_filter = model._add_tax_details_in_base_line
    original_key = model._prepare_base_line_tax_repartition_grouping_key
    try:
        if not withholding_enabled:
            model._add_tax_details_in_base_line = super(
                withholding_class, Tax
            )._add_tax_details_in_base_line
        if not ar_enabled:
            model._prepare_base_line_tax_repartition_grouping_key = super(
                ar_class, Tax
            )._prepare_base_line_tax_repartition_grouping_key
        base_lines = [prepare_line(values) for values in lines]
        Tax._add_tax_details_in_base_lines(base_lines, company)
        Tax._round_base_lines_tax_details(base_lines, company)
        Tax._add_accounting_data_in_base_lines_tax_details(
            base_lines, company, include_caba_tags=False
        )
        return [
            {
                "repartitionLineId": rep_local[item["tax_repartition_line_id"]],
                "taxBaseAmount": item["tax_base_amount"],
                "amountCurrency": item["amount_currency"],
                "balance": item["balance"],
            }
            for item in Tax._prepare_tax_lines(base_lines, company)["tax_lines_to_add"]
        ]
    finally:
        model._add_tax_details_in_base_line = original_filter
        model._prepare_base_line_tax_repartition_grouping_key = original_key


multi_cases = []
for name, lines in (
    ("normal-first", multi_lines),
    ("ar-first", list(reversed(multi_lines))),
):
    multi_cases.append(
        {
            "name": name,
            "lines": lines,
            "output": {
                "none": run_multi(lines, False, False),
                "ar": run_multi(lines, True, False),
                "withholding": run_multi(lines, False, True),
                "both": run_multi(lines, True, True),
            },
        }
    )
    if (
        multi_cases[-1]["output"]["none"]
        or len(multi_cases[-1]["output"]["ar"]) != 1
        or multi_cases[-1]["output"]["ar"][0]["taxBaseAmount"] != 200.0
    ):
        sys.exit(f"refusing to capture: grouping did not separate zero keys for {name}")

by_name = {case["name"]: case for case in output_cases}
zero = by_name["move-ar-zero-included"]["output"]
if (
    zero["none"]["taxes"][0]["reps"][0]["keepZeroLine"]
    or not zero["ar"]["taxes"][0]["reps"][0]["keepZeroLine"]
    or zero["none"]["keptTaxLines"]
    or len(zero["ar"]["keptTaxLines"]) != 1
):
    sys.exit("refusing to capture: AR override did not change the zero line")
mixed = by_name["move-mixed-filtered"]["output"]
if (
    len(mixed["ar"]["taxes"]) != 2
    or len(mixed["both"]["taxes"]) != 1
    or not mixed["both"]["taxes"][0]["reps"][0]["keepZeroLine"]
):
    sys.exit(
        "refusing to capture: withholding filter or AR grouping override did not run"
    )
for name in (
    "move-foreign-withholding",
    "move-normal-only",
    "no-record-ar-withholding",
    "dict-record-ar-withholding",
):
    if by_name[name]["output"]["ar"]["taxes"][0]["reps"][0]["keepZeroLine"]:
        sys.exit(f"refusing to capture: AR override unexpectedly ran for {name}")

input_data = {
    "fiscalCountryCode": company.account_fiscal_country_id.code,
    "chartTemplate": company.chart_template or None,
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
            "scope": "ar-keep-zero-withholding-lines",
            "option": "ar-keep-zero-withholding-lines",
            "interactionOption": "withholding-taxes-excluded-from-totals",
            "oracle": {
                "odoo": "20",
                "commit": commit,
                "modules": modules,
                "demoData": False,
                "database": "empty database, AR fiscal country and l10n_ar_withholding installed, rolled back after capture",
                "dockerImageId": meta["imageId"],
                "imageInputsSha256": meta["imageInputsSha256"],
                "pythonBaseImageDigest": meta["pythonBaseDigest"],
                "postgresImage": meta["postgresImage"],
                "call": "Odoo tax details, accounting grouping keys and _prepare_tax_lines; AR and shared withholding overrides independently enabled or bypassed via super() through the model MRO",
            },
            "generator": {
                "name": "ar-keep-zero-withholding-lines-v1",
                "cases": len(output_cases),
            },
            "input": input_data,
            "cases": output_cases,
            "multiLineCases": multi_cases,
        },
        indent=1,
        allow_nan=False,
    )
    + "\n"
)
