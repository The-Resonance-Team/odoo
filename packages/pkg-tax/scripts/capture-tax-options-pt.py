# Capture Portuguese rounding from Odoo 20 with l10n_pt installed.
# The shell prepends CAPTURE_META. Disabled means bypassing the PT override
# through its own super(); all amounts and mode observations come from Odoo.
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

expected_modules = ["account", "l10n_pt"]
installed = sorted(
    env["ir.module.module"]  # noqa: F821
    .search([("state", "=", "installed"), ("name", "in", expected_modules)])
    .mapped("name")
)
if sorted(meta["modules"].split(",")) != installed or installed != expected_modules:
    sys.exit(f"refusing to capture: unexpected installed modules {installed}")
if env["ir.module.module"].search([("state", "=", "installed"), ("demo", "=", True)]):  # noqa: F821
    sys.exit("refusing to capture: demo data is loaded")

company = env.company  # noqa: F821
Tax = env["account.tax"]  # noqa: F821
if company.account_fiscal_country_id.code != "PT" or company.chart_template != "pt":
    sys.exit(
        f"refusing to capture: expected PT fiscal country and chart, got "
        f"{company.account_fiscal_country_id.code}/{company.chart_template}"
    )

group = env["account.tax.group"].search(  # noqa: F821
    [
        ("company_id", "=", company.id),
        ("country_id", "=", company.account_fiscal_country_id.id),
    ],
    limit=1,
)
if not group:
    sys.exit("refusing to capture: the PT chart has no tax group")

mro = type(Tax).__mro__
pt_class = next(
    (cls for cls in mro if cls.__module__.startswith("odoo.addons.l10n_pt.")),
    None,
)
if not pt_class:
    sys.exit("refusing to capture: l10n_pt AccountTax is missing from the MRO")
method_names = ("_round_tax_details_tax_amounts", "_round_tax_details_base_lines")
core_classes = [
    next(cls for cls in mro[mro.index(pt_class) + 1 :] if name in cls.__dict__)
    for name in method_names
]
if any(not cls.__module__.startswith("odoo.addons.account.") for cls in core_classes):
    sys.exit(f"refusing to capture: unexpected methods after l10n_pt: {core_classes}")

# Stable local ids replace Odoo record ids; both price modes are explicit.
definitions = [
    ("hundred", 100.0, "percent", "tax_excluded"),
    ("vat23", 23.0, "percent", "tax_excluded"),
    ("vat6", 6.0, "percent", "tax_excluded"),
    ("included23", 23.0, "percent", "tax_included"),
    ("zero", 0.0, "percent", "tax_excluded"),
    ("fixed", 0.07, "fixed", "tax_excluded"),
    ("negative", -10.0, "percent", "tax_excluded"),
]
records = {}
for index, (name, amount, amount_type, price_mode) in enumerate(definitions, start=1):
    records[name] = Tax.create(
        {
            "name": f"capture_pt_{name}",
            "sequence": index,
            "amount": amount,
            "amount_type": amount_type,
            "type_tax_use": "sale",
            "tax_group_id": group.id,
            "price_include_override": price_mode,
        }
    )
local = {tax.id: i + 1 for i, tax in enumerate(records.values())}
by_local = {local[tax.id]: tax for tax in records.values()}


def tax_input(tax):
    return {
        "id": local[tax.id],
        "sequence": tax.sequence,
        "amount": tax.amount,
        "amountType": tax.amount_type,
        "priceIncludeOverride": tax.price_include_override or None,
        "includeBaseAmount": bool(tax.include_base_amount),
        "isBaseAffected": bool(tax.is_base_affected),
    }


def currency_input(currency):
    return {
        "id": currency.id,
        "rounding": currency.rounding,
        "decimalPlaces": currency.decimal_places,
    }


def line(names, price, **extra):
    return {
        "id": 0,
        "priceUnit": price,
        "quantity": 1.0,
        "discount": 0.0,
        "rate": 1.0,
        "isRefund": False,
        "taxIds": [local[records[name].id] for name in names],
        **extra,
    }


examples = capture_pt_cases(line)  # noqa: F821 (prepended by capture-tax-options.sh)

foreign = env.ref("base.USD")  # noqa: F821
if foreign == company.currency_id:
    foreign = env.ref("base.EUR")  # noqa: F821
if foreign == company.currency_id:
    sys.exit("refusing to capture: no distinct foreign currency")


def prepare_line(values, currency):
    return Tax._prepare_base_line_for_taxes_computation(
        None,
        id=values["id"],
        price_unit=values["priceUnit"],
        quantity=values["quantity"],
        discount=values["discount"],
        rate=values["rate"],
        is_refund=values["isRefund"],
        currency_id=currency,
        tax_ids=Tax.browse([by_local[tax_id].id for tax_id in values["taxIds"]]),
        partner_id=env["res.partner"],  # noqa: F821
        account_id=env["account.account"],  # noqa: F821
    )


def line_output(base_line):
    details = base_line["tax_details"]
    output = {
        "id": base_line["id"],
        "totalExcludedCurrency": details["total_excluded_currency"],
        "totalExcluded": details["total_excluded"],
        "totalIncludedCurrency": details["total_included_currency"],
        "totalIncluded": details["total_included"],
        "deltaTotalExcludedCurrency": details["delta_total_excluded_currency"],
        "deltaTotalExcluded": details["delta_total_excluded"],
    }
    output["taxes"] = [
        {
            "taxId": local[data["tax"].id],
            "priceInclude": data["price_include"],
            "baseAmountCurrency": data["base_amount_currency"],
            "baseAmount": data["base_amount"],
            "taxAmountCurrency": data["tax_amount_currency"],
            "taxAmount": data["tax_amount"],
        }
        for data in details["taxes_data"]
    ]
    return output


def run_variant(lines, currency, enabled):
    model = type(Tax)
    original_model = [getattr(model, name) for name in method_names]
    original_core = [
        cls.__dict__[name] for cls, name in zip(core_classes, method_names, strict=True)
    ]
    observed = {"taxAmounts": [], "baseLines": []}

    def observe_tax(self, base_lines, company_arg, mode="mixed"):
        observed["taxAmounts"].append(mode)
        return original_core[0](self, base_lines, company_arg, mode=mode)

    def observe_base(self, base_lines, company_arg, mode="mixed"):
        observed["baseLines"].append(mode)
        return original_core[1](self, base_lines, company_arg, mode=mode)

    try:
        for cls, name, wrapper in zip(
            core_classes, method_names, (observe_tax, observe_base), strict=True
        ):
            setattr(cls, name, wrapper)
        if not enabled:
            for name in method_names:
                setattr(model, name, getattr(super(pt_class, Tax), name))

        base_lines = [prepare_line(values, currency) for values in lines]
        Tax._add_tax_details_in_base_lines(base_lines, company)
        Tax._round_base_lines_tax_details(base_lines, company)
        return {"modes": observed, "lines": [line_output(item) for item in base_lines]}
    finally:
        for cls, name, original in zip(
            core_classes, method_names, original_core, strict=True
        ):
            setattr(cls, name, original)
        for name, original in zip(method_names, original_model, strict=True):
            setattr(model, name, original)


output_cases = []
for country in ("PT", "ES"):
    company.account_fiscal_country_id = env.ref(f"base.{country.lower()}")  # noqa: F821
    if company.account_fiscal_country_id.code != country:
        sys.exit(f"refusing to capture: could not set fiscal country {country}")
    for method in ("round_per_line", "round_globally"):
        company.tax_calculation_rounding_method = method
        for name, lines, is_foreign in examples:
            currency = foreign if is_foreign else company.currency_id
            output_cases.append(
                {
                    "name": f"{country.lower()}-{method}-{name}",
                    "fiscalCountryCode": country,
                    "company": {
                        "currency": currency_input(company.currency_id),
                        "taxCalculationRoundingMethod": method,
                    },
                    "currency": currency_input(currency),
                    "lines": lines,
                    "output": {
                        "on": run_variant(lines, currency, True),
                        "off": run_variant(lines, currency, False),
                    },
                }
            )

# Fail closed: the Odoo addon must affect both stages and real rounded values,
# while a non-PT fiscal country must leave both modes and results unchanged.
for case in output_cases:
    expected_on = "included" if case["fiscalCountryCode"] == "PT" else "mixed"
    for variant, mode in (("on", expected_on), ("off", "mixed")):
        if case["output"][variant]["modes"] != {
            "taxAmounts": [mode],
            "baseLines": [mode],
        }:
            sys.exit(
                f"refusing to capture: unexpected modes in {case['name']} {variant}"
            )
witness = next(
    case
    for case in output_cases
    if case["name"] == "pt-round_globally-half-cent-excluded"
)
on, off = witness["output"]["on"]["lines"][0], witness["output"]["off"]["lines"][0]
if (
    on["taxes"][0]["baseAmount"] == off["taxes"][0]["baseAmount"]
    or on["deltaTotalExcluded"] == off["deltaTotalExcluded"]
):
    sys.exit("refusing to capture: witness does not distinguish both rounding stages")
if any(
    case["output"]["on"] != case["output"]["off"]
    for case in output_cases
    if case["fiscalCountryCode"] != "PT"
):
    sys.exit("refusing to capture: l10n_pt changed non-PT results")

taxes = [tax_input(tax) for tax in records.values()]
env.cr.rollback()  # noqa: F821
sys.stdout.write(
    json.dumps(
        {
            "version": 1,
            "kind": "tax-option",
            "scope": "pt-included-rounding",
            "option": "pt-included-rounding",
            "oracle": {
                "odoo": "20",
                "commit": meta["odooCommit"],
                "modules": expected_modules,
                "demoData": False,
                "database": "empty database, PT chart and l10n_pt installed, rolled back after capture",
                "dockerImageId": meta["imageId"],
                "imageInputsSha256": meta["imageInputsSha256"],
                "pythonBaseImageDigest": meta["pythonBaseDigest"],
                "postgresImage": meta["postgresImage"],
                "call": "Odoo _add_tax_details_in_base_lines and _round_base_lines_tax_details; "
                "the PT overrides are enabled or bypassed via super(), with core modes observed",
            },
            "generator": {
                "name": "pt-included-rounding-v1",
                "cases": len(output_cases),
            },
            "taxes": taxes,
            "cases": output_cases,
        },
        indent=1,
        allow_nan=False,
    )
    + "\n"
)
