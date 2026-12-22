# Senegal localization behavior

`packages/addon-l10n-sn` ports the pure part of Odoo 20's `l10n_sn` addon at
commit 67611077d3ee. The addon is a child chart of `l10n_syscohada`:
`sn` (SYSCOHADA for companies) and `sn_syscebnl` (SYSCEBNL for associations).
It contributes Python chart-template methods, three CSV template files per
chart (tax groups, taxes, fiscal positions) and one VAT report XML. The public
entry point is `packages/addon-l10n-sn/index.ts`; `lib/` stays private.

The package carries the template defaults and data definitions, plus the
`pkg-tax` fiscal-position tax map over those rows. ORM loading, views,
rendering and exports are not ported, so no database or endpoint behavior is
claimed.

## Method mapping

Status is per method, not general parity. "Ported" means the listed values are
represented in the package; "verified" means tests check them against the
transcribed source.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_sn_template_data` | `l10n_sn/models/template_sn.py:8-13` | `SN_CHART_TEMPLATE` | **Ported, verified**: name `SYSCOHADA for Companies`, parent `syscohada`, code digits `6`. |
| `_get_sn_res_company` | `template_sn.py:15-24` | `SN_CHART_TEMPLATE.company`, `applySnCompanyDefaults` | **Ported, verified** for the three updates (fiscal country `base.sn`, sale tax `tva_sale_18`, purchase tax `tva_purchase_18`) and for keeping the parent mapping. The parent SYSCOHADA values are a **Gap**: `l10n_syscohada` is not ported. |
| `_get_sn_account_account` | `template_sn.py:26-30` | `SN_CHART_TEMPLATE.accountModelSources` | **Gap** for the rows: they are `l10n_syscohada`'s `account.account-syscohada.csv`, and that addon is not ported. The declaration (model `account.account`, module `l10n_syscohada`) is ported. |
| `_get_sn_syscebnl_template_data` | `l10n_sn/models/template_sn_syscebnl.py:8-13` | `SN_SYSCEBNL_CHART_TEMPLATE` | **Ported, verified**: name `SYSCEBNL for Associations`, parent `syscebnl`, code digits `6`. |
| `_get_sn_syscebnl_res_company` | `template_sn_syscebnl.py:15-24` | `SN_SYSCEBNL_CHART_TEMPLATE.company`, `applySnCompanyDefaults` | **Ported, verified** for the three updates (`base.sn`, `syscebnl_tva_sale_18`, `syscebnl_tva_purchase_18`). Parent values are a **Gap**. |
| `_get_sn_syscebnl_account_account` | `template_sn_syscebnl.py:26-30` | `SN_SYSCEBNL_CHART_TEMPLATE.accountModelSources` | **Gap** for the rows, same as the company chart. |
| `account.tax.group-sn.csv` | `l10n_sn/data/template/account.tax.group-sn.csv:2-4` | `SN_TAX_GROUPS` | **Ported, verified**: 3 groups with English and French names. |
| `account.tax.group-sn_syscebnl.csv` | `account.tax.group-sn_syscebnl.csv:2-4` | `SN_SYSCEBNL_TAX_GROUPS` | **Ported, verified**: 3 groups, same names. |
| `account.tax-sn.csv` | `l10n_sn/data/template/account.tax-sn.csv:2-41` | `SN_TAXES` | **Ported, verified**: 10 taxes, 40 repartition lines, tags, group and fiscal-position references, original taxes. |
| `account.tax-sn_syscebnl.csv` | `account.tax-sn_syscebnl.csv:2-41` | `SN_SYSCEBNL_TAXES` | **Ported, verified**: 10 taxes, 40 repartition lines. |
| `account.fiscal.position-sn.csv` | `l10n_sn/data/template/account.fiscal.position-sn.csv:2-3` | `SN_FISCAL_POSITIONS` | **Ported, verified**: National (Senegal) and International. |
| `account.fiscal.position-sn_syscebnl.csv` | `account.fiscal.position-sn_syscebnl.csv:2-3` | `SN_SYSCEBNL_FISCAL_POSITIONS` | **Ported, verified**: same rows with a `syscebnl_` prefix. |
| `_compute_tax_map` / `map_tax` over these rows | `account/models/partner.py:106-114`, `:161-178` | `snTaxMap`, `snMapTax` | **Ported, verified** through `@odoo/pkg-tax/fiscal-position` with tax xmlids as ids. |
| `account_tax_report_data.xml` | `l10n_sn/data/account_tax_report_data.xml:3-336` | `SN_TAX_REPORT` | **Ported**: 1 report, 2 columns, 20 lines, 31 expressions with verbatim formulas and derived references. Evaluation and rendering are **not built**. |
| `demo/demo_company.xml` | `l10n_sn/demo/demo_company.xml:1-35` | none | **Out of scope**: demo data and ORM loading. |

## Chart template defaults

`SN_CHART_TEMPLATE` and `SN_SYSCEBNL_CHART_TEMPLATE` carry the template code,
the translated name, the parent template code, `code_digits = '6'`, the
company updates and the account-model source. `applySnCompanyDefaults`
mirrors Odoo's `company_values[self.env.company.id].update(...)`: it returns
the parent field mapping with the three Senegal values overlaid. The company
id key is not modelled; the caller owns the company.

The parent chart defaults (`bank_account_code_prefix` `521`,
`cash_account_code_prefix` `571`, `transfer_account_code_prefix` `585` and
the account defaults of `template_syscohada.py:17-28`, or the SYSCEBNL
equivalents) are not included: they belong to `l10n_syscohada`, which is not
ported. No account rows are claimed either.

## Tax, tax group and fiscal-position definitions

Each tax row keeps the CSV values verbatim: xmlid, translated name,
description, invoice label, amount text, amount type, tax use, tax group,
fiscal-position ids, original tax ids and the four repartition lines (base and
tax for invoice and refund). Empty CSV cells are `null`, never invented:
`amount_type` keeps its Odoo default `percent` (account_tax.py:67) and
`factor_percent` its default 100.0 when null.

Odoo prefixes tax and tax-group xmlids with the chart template code at load
time (chart_template.py:1131-1140), so the database xmlid is `sn_<xmlid>` or
`sn_syscebnl_<xmlid>`; the package keeps the unprefixed CSV ids. The
repartition accounts (`pcg_4431`, `pcg_4452`, `syscebnl_443`,
`syscebnl_445`) are **Gap** references into the unported `l10n_syscohada`
chart.

The National position is restricted to Senegal and the International one has
no country. `snTaxMap` reproduces `_compute_tax_map`: the International
position maps the 18% and 10% sale taxes to the export 0% tax and the 18% and
10% purchase taxes to the import 0% tax. `snMapTax` reproduces `map_tax`,
including keeping a tax restricted to the applied position and dropping a tax
restricted to another one.

The 10 distinct tax tags are `base_purchase`, `base_sale_10`,
`base_sale_18`, `export`, `non_taxed`, `sale_exempt`, `sale_self`,
`tax_purchase`, `tax_sale_10` and `tax_sale_18`.

## VAT report structure

`SN_TAX_REPORT` carries the `account_tax_report_sn` header (English and
French names, country `base.sn`, root report `account.generic_tax_report`,
`allow_foreign_vat = True`, `availability_condition = country`), the 2 columns
and the 20 lines with their expressions. Lines are flattened in document
order; the XML root has no `auto_sequence` attribute, so the loader assigns no
sequence and every record keeps the Odoo field default 0
(odoo/tools/convert.py:628, :661-666).

Derived values follow the account model code:

- `hierarchyLevel` is `_compute_hierarchy_level` (account_report.py:468-475):
  roots are 1, children of a root 4 and deeper children +2.
- `foldability` is `_compute_foldability` (account_report.py:490-502) for this
  data: 15 always-unfolded lines and 5 never-unfolded ones (`SN_DUE`,
  `SN_REPORT`, `SN_CREDIT`, `SN_REIMBURSEMENT_ACCEPTED`,
  `SN_REIMBURSEMENT_REVIEW`).
- `references` follow the model code: tax_tags formulas name `formula.lstrip('-')`
  (account_account_tag.py:87-95); aggregation formulas name the line codes of
  their terms (account_report.py:972-995). All 18 aggregation line codes exist
  in the report. No formula uses the account_codes engine.

Six tax-tag names are referenced by the report but not created by either tax
CSV: `base_import`, `base_withholding`, `ddi`, `suspension`, `tax_import`
and `tax_withholding`. The other 10 match the 10 loaded tax tag names. The
report engine that would resolve them is not built.

Two expressions use a subformula `if_above(XOF(0))` (balance due and credit
to report) and two use `editable` (reimbursement accepted and under review).
One expression uses `date_scope = previous_return_period` (the applied
carryover of last month's credit) and one sets `carryover_target`
(`SN_CREDIT._applied_carryover_tax`); the credit-to-report tax expression
explicitly clears its carryover target in the XML.

## Gaps and out of scope

- **Gap**: the `l10n_syscohada` chart (account rows, account groups and parent
  company defaults) for both `sn` and `sn_syscebnl`.
- **Out of scope**: ORM loading and database rows for every definition, views,
  menus, translations files, report evaluation/rendering and PDF or XLSX
  exports, and the demo company.
- **Not present in l10n_sn**: no tax id or fiscal code validation, no partner
  country override and no domain or context builder beyond the fiscal-position
  tax map. The addon only sets the company fiscal country to Senegal.

## Verified versus unknown

Verified by `packages/addon-l10n-sn/tests/`: the template names, parents, code
digits and company updates; the parent-preserving update; group and tax counts;
amount text; null amount types; fiscal-position and original-tax references;
the exact repartition rows of `tva_sale_18` and `tva_export_0`; the distinct
tags; the report counts, sequences, hierarchy levels, foldability, verbatim
formulas, subformulas, date scope, carryover target and references; and the
International/National tax maps.

Unknown or not implemented: whether Odoo's chart loader resolves every
cross-reference (the tax repartition accounts and the six report-only tags do
not resolve against this package alone), the SYSCOHADA parent chart values,
report expression evaluation, and any UI or export behavior.

Evidence: `odoo-old/addons/l10n_sn/`,
`odoo-old/addons/l10n_syscohada/`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/addons/account/models/partner.py`, and
`packages/addon-l10n-sn/`.
