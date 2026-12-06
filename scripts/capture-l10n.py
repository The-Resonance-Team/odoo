# Differential dump of a loaded localization chart (see capture-l10n.sh, which prepends CAPTURE_META
# and pipes this file to the stdin of `odoo-bin shell`). `env` is provided by the shell.
#
# Reads the chart records the loader ports: taxes with their repartition lines, tax groups,
# fiscal positions and country groups. Nothing is written: every value is read back.
import json
import subprocess
import sys

meta = CAPTURE_META  # noqa: F821  (injected by capture-l10n.sh)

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
# A localization may register several templates (cn_common, cn, ...); any of
# them with the requested prefix is the same chart family.
if not (company.chart_template or "").startswith(meta["template"]):
    sys.exit(
        f"refusing to capture: company chart is {company.chart_template}, expected {meta['template']}"
    )

modules = sorted(
    env["ir.module.module"]
    .search([("state", "=", "installed"), ("name", "in", ["account", meta["module"]])])
    .mapped("name")
)  # noqa: F821
if modules != sorted(["account", meta["module"]]):
    sys.exit(f"refusing to capture: unexpected installed modules {modules}")
if env["ir.module.module"].search([("state", "=", "installed"), ("demo", "=", True)]):  # noqa: F821
    sys.exit("refusing to capture: demo data is loaded")


def xid(record):
    """Bare template xmlid: chart records carry account.{rootCompanyId}_{xmlid}
    (company_xmlid, chart_template.py:1267-1271); other modules keep their name."""
    if not record:
        return None
    full = record.get_external_id().get(record.id) or ""
    module, _, name = full.partition(".")
    if module == "account" and "_" in name:
        prefix, _, bare = name.partition("_")
        if prefix.isdigit() and int(prefix) == record.env.company.root_id.id:
            return bare
    return name or None


def text(value):
    return value if value else None


def num(value):
    return format(value, ".16g")


Tax = env["account.tax"].with_context(active_test=False)  # noqa: F821
taxes = Tax.search([("company_id", "=", company.id)], order="id")
tags_by_line = {}
for line in taxes.repartition_line_ids:
    tags_by_line[line.id] = sorted(line.tag_ids.mapped("name"))

tax_rows = []
for tax in taxes:
    tax_rows.append(
        {
            "xmlid": xid(tax),
            "name": tax.name,
            "description": text(tax.description),
            "invoiceLabel": text(tax.invoice_label),
            "amount": num(tax.amount),
            "amountType": tax.amount_type,
            "typeTaxUse": tax.type_tax_use,
            "taxScope": text(tax.tax_scope),
            "sequence": tax.sequence,
            "active": tax.active,
            "taxGroup": xid(tax.tax_group_id),
            "children": [xid(t) for t in tax.children_tax_ids],
            "originals": [xid(t) for t in tax.original_tax_ids],
            "fiscalPositions": [xid(f) for f in tax.fiscal_position_ids],
            "includeBaseAmount": tax.include_base_amount,
            "repartitionLines": [
                {
                    "repartitionType": line.repartition_type,
                    "documentType": line.document_type,
                    "factorPercent": num(line.factor_percent),
                    "useInTaxClosing": line.use_in_tax_closing,
                    "account": xid(line.account_id),
                    "tags": tags_by_line[line.id],
                }
                for line in tax.repartition_line_ids.sorted(lambda l: l.id)
            ],
        }
    )

group_rows = [
    {
        "xmlid": xid(group),
        "name": group.name,
        "countryCode": group.country_id.code or None,
        "precedingSubtotal": text(group.preceding_subtotal),
    }
    for group in env["account.tax.group"].search(
        [("company_id", "=", company.id)], order="id"
    )  # noqa: F821
]

fp_rows = [
    {
        "xmlid": xid(fp),
        "name": fp.name,
        "sequence": fp.sequence,
        "autoApply": fp.auto_apply,
        "vatRequired": fp.vat_required,
        "active": fp.active,
        "countryCode": fp.country_id.code or None,
        "countryGroupCode": fp.country_group_id.code or None,
    }
    for fp in env["account.fiscal.position"]
    .with_context(active_test=False)
    .search([("company_id", "=", company.id)], order="id")  # noqa: F821
]

cg_rows = [
    {
        "xmlid": xid(group),
        "code": group.code,
        "name": group.name,
        "countryCodes": sorted(group.country_ids.mapped("code")),
    }
    for group in env["res.country.group"].search([], order="id")  # noqa: F821
]

print(
    json.dumps(
        {
            "meta": meta,
            "company": {
                "chartTemplate": company.chart_template,
                "countryCode": company.country_id.code or None,
            },
            "taxes": tax_rows,
            "taxGroups": group_rows,
            "fiscalPositions": fp_rows,
            "countryGroups": cg_rows,
        },
        ensure_ascii=False,
        indent=1,
    )
)
