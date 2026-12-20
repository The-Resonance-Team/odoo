# Latvia localization behavior

## Scope

`packages/addon-l10n-lv` ports the pure, DB-free behavior of Odoo 20's
`l10n_lv` addon (odoo-old commit 67611077d3ee). The addon has no Python model
code beyond the chart template (`models/template_lv.py`, 39 lines). It has no
VAT number validation, partner/company country helper, export decision or
domain/context builder, so none of those is ported. Its behavior is the chart
template defaults plus declarative data (accounts, tax groups, taxes, fiscal
positions, tax tags) and the PVN VAT report definition. ORM loading, views,
report rendering and the demo company fixture stay with the ledger as out of
scope.

The public entry point is `packages/addon-l10n-lv/index.ts`; the implementation
modules under `lib/` stay private.

## Method mapping

Status is per item, not general parity. "Verified" means the listed cases are
checked against the Odoo source or data.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_lv_template_data` | `l10n_lv/models/template_lv.py:9-13` | `lvChartTemplateDefaults().codeDigits` | **Ported, verified** as `'4'`. |
| `_get_lv_res_company` | `l10n_lv/models/template_lv.py:15-39` | `lvChartTemplateDefaults().company` | **Ported, verified**: all 19 fields map to `CompanyAccount` columns by Prisma name. Every account and tax target resolves in the LV bundle, and the `base.lv` country target is evidenced by the tax groups' country. Odoo keys the mapping by `self.env.company.id`; the caller's company id replaces it. |
| account code normalization for `code_digits` 4 | `account/models/chart_template.py:462`, `:548-553` (generic behavior driven by the LV value) | `lvAccountCode` | **Ported, verified** for right zero-fill (`'57'` → `'5700'`), a code of the full width, a longer code and an inactive account. |
| `account.account` template | `l10n_lv/data/template/account.account-lv.csv` (245 lines) | `LV_ACCOUNTS` | **Ported data**: 244 accounts, each with a code and en_US/lv_LV name. No loader: account row creation is out of scope. |
| `account.tax.group` template | `l10n_lv/data/template/account.tax.group-lv.csv` | `LV_TAX_GROUPS` | **Ported data**: 5 groups, country LV. |
| `account.tax` template | `l10n_lv/data/template/account.tax-lv.csv` (143 lines) | `LV_TAXES` | **Ported data**: 30 percent taxes, 142 repartition lines, 184 tag-name links, 47 fiscal-position links, 26 original-tax links. |
| `account.fiscal.position` template | `l10n_lv/data/template/account.fiscal.position-lv.csv` | `LV_FISCAL_POSITIONS` | **Ported data**: 4 positions (domestic, EU companies, EU consumer, outside EU). |
| `account.account.tag` data | `l10n_lv/data/account.account.tag.csv` | `LV_TAGS` | **Ported data**: 32 declared tax tags, all applicability `taxes`, country LV. |
| PVN VAT report | `l10n_lv/data/account_tax_report_data.xml` (740 lines) | `LV_TAX_REPORT` | **Ported structure**: 1 report, 2 columns, 39 lines, 78 expressions with verbatim formulas and references. Report engine evaluation is unknown (see below). |
| VAT number validation | not present in `l10n_lv` | — | **Not present**: this addon has no such method; VAT checks belong to `base_vat`, which is not in the pinned tree. |
| partner/company country helpers | not present in `l10n_lv` | — | **Not present**. |
| export decisions | not present in `l10n_lv`; `account_edi_ubl_cii` is only a manifest dependency | — | **Not present**: UBL/CII behavior lives in `addon-account-edi-ubl-cii`, not here. |
| domain/context builders | not present in `l10n_lv` | — | **Not present**. |
| demo company | `l10n_lv/demo/demo_company.xml` | — | **Out of scope**: fixture records, not behavior. |

## Chart data

`lib/bundle.json` is generated once by `generate/bundle.ts` from the pinned
sources; the package never reads odoo-old at runtime. `lib/bundle.ts` is its
typed surface. Counts are pinned in `LV_COUNTS` and in the generator.

| Source records | Count | Rewrite representation |
| --- | --- | --- |
| `account.account` CSV rows | 244 | `LV_ACCOUNTS`: xmlid, name en/lv, code, account type, reconcile, non-trade |
| `account.tax.group` CSV rows | 5 | `LV_TAX_GROUPS`: xmlid, name en/lv, country code |
| `account.tax` CSV records | 30 | `LV_TAXES`: name, description en/lv, legal notes, amount, type, group, fiscal positions, original taxes, repartition lines |
| tax repartition lines | 142 | `repartitionLines`: type, document type, factor, tag names, account |
| `account.fiscal.position` CSV rows | 4 | `LV_FISCAL_POSITIONS`: xmlid, sequence, name en/lv, auto apply, VAT required, country, country group |
| `account.account.tag` CSV rows | 32 | `LV_TAGS`: xmlid, name, applicability, country code |

Tax `tag_ids` are tag **names**, not xmlids, split on Odoo's `||` delimiter
(`chart_template.py:33`, `:1343-1344`), and the loader maps them by name for
the country (`chart_template.py:1297-1332`). This bundle keeps the names after
whitespace normalization. The 32 tax tags the PVN report references are
created from its `tax_tags` expressions at install time, so a tax tag is known
when it is either declared by the tag CSV or created by the report:
`verifyLvData().knownTagNames` holds that union (64 names, no overlap).
Empty CSV values are not stored; a field absent from a CSV keeps Odoo's model
default, which the bundle does not claim (`includeBaseAmount` is the explicit
`False` default because the CSV has no such column).

## PVN report structure

`lib/report-bundle.json` is generated once by `generate/report.ts`;
`LV_TAX_REPORT` in `lib/report.ts` is its typed surface.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `LV_TAX_REPORT` header (name en/lv, country ref, root report ref, allow foreign VAT, availability condition) |
| `account.report.column` | 2 | `columns` (name en/lv, expression label, figure type) |
| `account.report.line` | 39 | `lines` (code, name en/lv, parent, hierarchy level, foldability, expressions) |
| `account.report.expression` | 78 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The 78 expressions are 44 `aggregation`, 32 `tax_tags` and 2 `external`. Each
line's `code` expression is an aggregation of its numeric line code.

Two derived values are easy to get wrong and are reproduced exactly:

- **Sequence is 0 everywhere.** Unlike the Vietnam report XML, this file's root
  is `<odoo>` without `auto_sequence`, so Odoo's loader never writes a sequence
  (`odoo/tools/convert.py:628`, `:662-666`) and the Integer default 0 stands for
  the report, both columns and all 39 lines.
- **Hierarchy level is computed, not read from the XML.** `hierarchy_level`
  is `1` for a root line and adds 2 per nesting level below a level-1 parent
  (`account_report.py:468-475`): the LV_40 children are level 3 and the LV_43
  grandchildren level 5. Foldability is `always_unfolded` for a line with
  children and `never_unfolded` for a leaf with an aggregation or external
  expression (`account_report.py:489-502`); every leaf here has the code
  aggregation, so only LV_40, LV_43, LV_5x and LV_60 are always unfolded.

`references` records what each formula reads, following the model code:
`tax_tags` formulas name a tax tag with the leading `-` and whitespace
normalized (`account_account_tag.py:87-95`); aggregation formulas are sums of
`line_code.expression_label` terms (`account_report.py:969-992`); the LV file
has no `account_codes` expression. Aggregation terms that resolve to nothing
are reported by `verifyLvData().unresolvedAggregations` instead of throwing,
matching Odoo's silent expansion (`account_report.py:946-957`); the shipped
data has none (LV_5x is a real line).

### Status

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts and representative lines pinned by `tests/report.test.ts` |
| Derived sequence, hierarchy level, foldability | **Ported**, as above |
| Database rows | **Not built**: no report loader in this package; ORM loading is out of scope |
| Report engine (formula evaluation, rendering) | **Unknown**: no engine consumes the structure here |
| PDF/XLSX export and UI | **Not built** |
| Fields the XML does not set (active, filters, figure types, ...) | **Unknown**: left at model defaults, no parity claimed |

## Verified versus unknown

Verified by the package tests: bundle counts and representative rows
(`tests/bundle.test.ts`), report header/columns/counts/hierarchy/foldability/
formulas/references (`tests/report.test.ts`), the exact 19-field template
default mapping and its fail-closed errors plus code padding
(`tests/template-defaults.test.ts`), and the referential verification of the
shipped data and its rejection of dangling tax groups, fiscal positions,
original taxes, accounts and tag names, duplicate line codes and duplicate
expression labels (`tests/verify.test.ts`).

Unknown or not implemented:

- ORM loading of any row, translations beyond the CSV `@lv` columns, access
  rules, company context and xmlid assignment.
- Chart installation, account/journal creation, fiscal-position application
  and tax computation (owned by `addon-account` and `pkg-tax`).
- Report evaluation, rendering, exports and the audit workflow.
- VAT number validation, country helpers and UBL/CII export decisions: not
  part of this addon.

Evidence: `odoo-old/addons/l10n_lv/` (`__manifest__.py`,
`models/template_lv.py`, `data/template/*.csv`,
`data/account_tax_report_data.xml`, `data/account.account.tag.csv`),
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-lv/tests/`.