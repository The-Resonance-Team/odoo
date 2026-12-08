# Capture of the us-keep-zero-tax-lines tax option (ADR 0012) from Odoo 20 with
# l10n_us_account installed (see capture-tax-options.sh, which prepends CAPTURE_META and
# pipes this file to the stdin of `odoo-bin shell`). `env` is provided by the shell.
#
# Each case puts one tax on a single base line and records, for every tax repartition
# grouping key, the `__keep_zero_line` flag of the installed l10n_us_account override and
# of the core account implementation (reached through the MRO, the same super() call the
# override makes), plus the tax lines `_prepare_tax_lines` keeps. Nothing is committed:
# the transaction is rolled back.
import json
import subprocess
import sys

meta = CAPTURE_META  # noqa: F821  (injected by capture-tax-options.sh)

commit = subprocess.run(
    ["git", "-c", "safe.directory=/odoo", "-C", "/odoo", "rev-parse", "HEAD"],
    capture_output=True,
    text=True,
    check=True,
).stdout.strip()
if commit != meta["odooCommit"]:
    sys.exit(
        f"refusing to capture: Odoo source is at {commit}, expected {meta['odooCommit']}"
    )

company = env.company  # noqa: F821
if company.chart_template != "us":
    sys.exit(
        f"refusing to capture: company chart is {company.chart_template}, expected us"
    )
if company.account_fiscal_country_id.code != "US":
    sys.exit(
        f"refusing to capture: fiscal country is {company.account_fiscal_country_id.code}, expected US"
    )

modules = sorted(
    env["ir.module.module"]
    .search(
        [("state", "=", "installed"), ("name", "in", ["account", "l10n_us_account"])]
    )
    .mapped("name")
)  # noqa: F821
if modules != ["account", "l10n_us_account"]:
    sys.exit(f"refusing to capture: unexpected installed modules {modules}")
if env["ir.module.module"].search([("state", "=", "installed"), ("demo", "=", True)]):  # noqa: F821
    sys.exit("refusing to capture: demo data is loaded")

Tax = env["account.tax"]  # noqa: F821
currency = company.currency_id
company.tax_calculation_rounding_method = "round_per_line"

us_group = env["account.tax.group"].search(  # noqa: F821
    [
        ("company_id", "=", company.id),
        ("country_id", "=", company.account_fiscal_country_id.id),
    ],
    limit=1,
)
if not us_group:
    sys.exit("refusing to capture: the US chart has no tax group")
vn_group = env["account.tax.group"].create(  # noqa: F821
    {
        "name": "capture_vn_group",
        "company_id": company.id,
        "country_id": env.ref("base.vn").id,
    }  # noqa: F821
)


def currency_input(record):
    return {
        "id": record.id,
        "rounding": record.rounding,
        "decimalPlaces": record.decimal_places,
    }


def us_account_tax_class(tax):
    for cls in type(tax).__mro__:
        if cls.__module__.startswith("odoo.addons.l10n_us_account"):
            return cls
    raise RuntimeError("the l10n_us_account AccountTax class is not in the MRO")


def core_grouping_key(tax, base_line, base_key, tax_data, tax_rep_data):
    """The core account implementation: the next method after the l10n_us_account override."""
    return super(
        us_account_tax_class(tax), tax
    )._prepare_base_line_tax_repartition_grouping_key(
        base_line, base_key, tax_data, tax_rep_data
    )


def prepare_base_line(tax, price):
    base_line = Tax._prepare_base_line_for_taxes_computation(
        None,
        id=0,
        rate=1.0,
        currency_id=currency,
        quantity=1.0,
        price_unit=price,
        tax_ids=Tax.browse([tax.id]),
        partner_id=env["res.partner"],  # noqa: F821
        account_id=env["account.account"],  # noqa: F821
    )
    Tax._add_tax_details_in_base_lines([base_line], company)
    Tax._round_base_lines_tax_details([base_line], company)
    Tax._add_accounting_data_in_base_lines_tax_details(
        [base_line], company, include_caba_tags=False
    )
    return base_line


def tax_lines_output(prepared, tax_local, rep_local):
    return [
        {
            "taxRepartitionLineId": rep_local[line["tax_repartition_line_id"]],
            "groupTaxId": tax_local.get(line["group_tax_id"])
            if line["group_tax_id"]
            else None,
            "taxBaseAmount": line["tax_base_amount"],
            "amountCurrency": line["amount_currency"],
            "balance": line["balance"],
        }
        for line in prepared["tax_lines_to_add"]
    ]


def tax_input(tax, local):
    return {
        "id": local[tax.id],
        "sequence": tax.sequence,
        "amount": tax.amount,
        "amountType": tax.amount_type,
        "includeBaseAmount": bool(tax.include_base_amount),
        "countryCode": tax.country_id.code or None,
        "usExemptParentTaxId": local[tax.l10n_us_exempt_parent_tax_id.id]
        if tax.l10n_us_exempt_parent_tax_id
        else None,
        "usNontaxableParentTaxId": local[tax.l10n_us_nontaxable_parent_tax_id.id]
        if tax.l10n_us_nontaxable_parent_tax_id
        else None,
    }


# name, company chart, tax group, parents, amount, amount type, price unit
CASES = [
    ("chart-us-percent-zero", "us", "us", (), 0.0, "percent", 100.0),
    ("chart-us-percent-ten", "us", "us", (), 10.0, "percent", 100.0),
    ("chart-us-price-zero", "us", "us", (), 10.0, "percent", 0.0),
    ("chart-us-fixed-zero", "us", "us", (), 0.0, "fixed", 100.0),
    ("chart-us-percent-zero-exempt", "us", "us", ("exempt",), 0.0, "percent", 100.0),
    ("chart-us-tax-country-vn", "us", "vn", (), 0.0, "percent", 100.0),
    ("chart-generic-percent-zero", "generic_coa", "us", (), 0.0, "percent", 100.0),
    (
        "chart-generic-percent-zero-exempt",
        "generic_coa",
        "us",
        ("exempt",),
        0.0,
        "percent",
        100.0,
    ),
    (
        "chart-generic-percent-zero-nontaxable",
        "generic_coa",
        "us",
        ("nontaxable",),
        0.0,
        "percent",
        100.0,
    ),
    (
        "chart-generic-percent-ten-exempt",
        "generic_coa",
        "us",
        ("exempt",),
        10.0,
        "percent",
        100.0,
    ),
    (
        "chart-generic-tax-country-vn-exempt",
        "generic_coa",
        "vn",
        ("exempt",),
        0.0,
        "percent",
        100.0,
    ),
]


def run_case(name, chart, group_kind, parents, amount, amount_type, price):
    company.chart_template = chart
    group = us_group if group_kind == "us" else vn_group
    created = []
    for kind in parents:
        created.append(
            Tax.create(
                {
                    "name": f"capture_{name}_{kind}_parent",
                    "amount": 0.0,
                    "amount_type": "percent",
                    "type_tax_use": "sale",
                    "tax_group_id": group.id,
                }
            )
        )
    parent_of = dict(zip(parents, created))
    values = {
        "name": f"capture_{name}",
        "amount": amount,
        "amount_type": amount_type,
        "type_tax_use": "sale",
        "tax_group_id": group.id,
    }
    if "exempt" in parent_of:
        values["l10n_us_exempt_parent_tax_id"] = parent_of["exempt"].id
    if "nontaxable" in parent_of:
        values["l10n_us_nontaxable_parent_tax_id"] = parent_of["nontaxable"].id
    tax = Tax.create(values)
    all_taxes = created + [tax]
    local = {record.id: i + 1 for i, record in enumerate(all_taxes)}
    all_rep_lines = sorted(
        {
            rep_id
            for tax in all_taxes
            for rep_id in (
                tax.invoice_repartition_line_ids | tax.refund_repartition_line_ids
            ).ids
        }
    )
    rep_local = {rep_id: i + 1 for i, rep_id in enumerate(all_rep_lines)}

    base_line = prepare_base_line(tax, price)
    base_key = Tax._prepare_base_line_grouping_key(base_line)

    tax_reps = []
    for tax_data in base_line["tax_details"]["taxes_data"]:
        for rep_data in tax_data["tax_reps_data"]:
            key = Tax._prepare_base_line_tax_repartition_grouping_key(
                base_line, base_key, tax_data, rep_data
            )
            core_key = core_grouping_key(tax, base_line, base_key, tax_data, rep_data)
            tax_reps.append(
                {
                    "taxId": local[tax_data["tax"].id],
                    "repartitionType": rep_data["tax_rep"].repartition_type,
                    "documentType": rep_data["tax_rep"].document_type,
                    "keepZeroLine": bool(key["__keep_zero_line"]),
                    "coreKeepZeroLine": bool(core_key["__keep_zero_line"]),
                    "baseAmount": tax_data["base_amount"],
                    "taxAmount": tax_data["tax_amount"],
                    "taxAmountCurrency": tax_data["tax_amount_currency"],
                }
            )

    kept_tax_lines = tax_lines_output(
        Tax._prepare_tax_lines([base_line], company), local, rep_local
    )

    # The same path with the override replaced by the core implementation on the model class,
    # so the kept tax lines of core account are real Odoo output, not a re-implementation.
    model = type(tax)
    original = model._prepare_base_line_tax_repartition_grouping_key
    model._prepare_base_line_tax_repartition_grouping_key = super(
        us_account_tax_class(tax), tax
    )._prepare_base_line_tax_repartition_grouping_key
    try:
        core_base_line = prepare_base_line(tax, price)
        core_kept_tax_lines = tax_lines_output(
            Tax._prepare_tax_lines([core_base_line], company), local, rep_local
        )
    finally:
        model._prepare_base_line_tax_repartition_grouping_key = original

    return {
        "name": name,
        "input": {
            "fiscalCountryCode": company.account_fiscal_country_id.code,
            "chartTemplate": chart,
            "currency": currency_input(currency),
            "company": {
                "currency": currency_input(company.currency_id),
                "taxCalculationRoundingMethod": "round_per_line",
            },
            "taxes": [tax_input(record, local) for record in all_taxes],
            "lines": [
                {
                    "id": 0,
                    "priceUnit": price,
                    "quantity": 1.0,
                    "discount": 0.0,
                    "rate": 1.0,
                    "taxIds": [local[tax.id]],
                }
            ],
        },
        "output": {
            "taxReps": tax_reps,
            "keptTaxLines": kept_tax_lines,
            "coreKeptTaxLines": core_kept_tax_lines,
        },
    }


cases = [run_case(*case) for case in CASES]
env.cr.rollback()  # noqa: F821  (nothing is persisted)
sys.stdout.write(
    json.dumps(
        {
            "version": 1,
            "kind": "tax-option",
            "scope": "us-keep-zero-tax-lines",
            "option": "us-keep-zero-tax-lines",
            "oracle": {
                "odoo": "20",
                "commit": meta["odooCommit"],  # noqa: F821
                "modules": ["account", "l10n_us_account"],
                "demoData": False,
                "database": "empty database, account and l10n_us_account installed, rolled back after capture",
                "dockerImageId": meta["imageId"],  # noqa: F821
                "imageInputsSha256": meta["imageInputsSha256"],  # noqa: F821
                "pythonBaseImageDigest": meta["pythonBaseDigest"],  # noqa: F821
                "postgresImage": meta["postgresImage"],  # noqa: F821
                "call": "_prepare_base_line_tax_repartition_grouping_key on one base line per case, as the "
                "l10n_us_account override and as the core account implementation (super through the MRO); "
                "then _prepare_tax_lines",
            },
            "generator": {"name": "us-keep-zero-tax-lines-v1", "cases": len(cases)},
            "cases": cases,
        },
        indent=1,
        allow_nan=False,
    )
    + "\n"
)
