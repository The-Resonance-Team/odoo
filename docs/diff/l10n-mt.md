# Malta localization behavior

`packages/addon-l10n-mt` ports the pure, DB-free behavior of Odoo 20's
`l10n_mt` addon (pinned `odoo-old` commit 67611077d3ee). The addon is small:
one Python file (`models/template_mt.py`, 33 lines), four chart-template CSV
files, one tax report XML, a 1.1 data migration and demo data. It has no
Malta-specific VAT or fiscal-code validation, no partner/company country
helper beyond the fiscal-country default, no export decision and no
domain/context builder, so none is invented here.

The public entry point is `packages/addon-l10n-mt/index.ts`; every module in
`lib/` is private. The package imports no other package.

## Chart-template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_mt_template_data` | `l10n_mt/models/template_mt.py:9-13` | `mtChartTemplateDefaults().codeDigits` | **Ported, verified** as the literal `'6'`. |
| `_get_mt_res_company` | `l10n_mt/models/template_mt.py:15-33` | `mtChartTemplateDefaults().company` | **Ported as data, verified**: 13 field defaults under the Prisma `CompanyAccount` field names (10 xmlid refs, 3 literal prefixes: bank 2150, cash 2155, transfer 2300). |
| Applying the defaults to ORM rows | `account/models/chart_template.py` | none | **Out of scope**: the loader and its write order are not part of this pure slice. |
| `code_digits` padding of account codes | `account/models/chart_template.py` | none | **Out of scope**: ORM loading behavior; the bundle keeps the CSV codes verbatim (4 digits). |

Every ref target is checked against the shipped bundle; an unknown target
throws `MtDataError` code `unknown_template_default_target` instead of
returning a dangling default. `base.mt` is checked through the tax groups'
country code, since no bundle row is the country itself.

## Chart, tax and fiscal-position data

| Odoo 20 data | Source rows | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.account-mt.csv` | 481 accounts | `MT_ACCOUNTS` | **Ported as data**: xmlid, code, name en_US, account type, reconcile, non_trade. The whole chart is carried for auditability; no chart is created. |
| `account.tax.group-mt.csv` | 4 groups | `MT_TAX_GROUPS` | **Ported as data**: VAT 18/7/5/0, all country MT. |
| `account.fiscal.position-mt.csv` | 5 positions | `MT_FISCAL_POSITIONS` | **Ported as data**: name, sequence (Odoo Integer default 0 when empty), auto_apply, vat_required, active, country and country group. |
| `account.tax-mt.csv` | 22 taxes, 88 repartition lines | `MT_TAXES` | **Ported as data**: sequence, name/description/invoice label en_US, exact amount text, amount type, tax use, group, fiscal positions, `original_tax_ids`, and per-line repartition type, document type, factor, tag names and account. |
| Loading these rows (records, repartition lines, tags, external ids) | `account/models/chart_template.py` | none | **Out of scope**: ORM loading. |
| `data/menuitem_data.xml` | 1 menu item | none | **Out of scope**: UI. |
| `demo/demo_company.xml` | demo partner/company/bank | none | **Out of scope**: demo data. |

Counts are pinned by the one-off generator and by `tests/bundle.test.ts`:
481 accounts, 4 groups, 5 positions, 22 percent taxes (no group tax), 88
repartition lines, 76 tag entries over 31 distinct tag names, 40
tax-to-position links and 25 tax-alternative links.

## VAT report structure

`MT_TAX_REPORT` in `lib/report.ts` carries `account_tax_report_data.xml`
(482 lines) as generated data: 1 `account.report` (a child of
`account.generic_tax_report`), 2 columns, 33 lines and 51 expressions.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header: name en_US, country ref `base.mt`, root report ref, sequence, allow_foreign_vat, availability, filters and load-more limit. |
| `account.report.column` | 2 | `columns`: name en_US, expression label, figure type (monetary by default), sequence. |
| `account.report.line` | 33 | `lines`: code, name en_US, effective hierarchy level, parent line, sequence, foldability. |
| `account.report.expression` | 51 | `expressions` per line: label, engine, verbatim formula, subformula, date scope, carryover target and the references the formula reads. |

The XML sets no sequence, so the recorded values are Odoo's XML-loader
`auto_sequence` counter shared across the whole document (report 10, columns
20-30, then lines and expressions interleaved by document order;
`odoo/tools/convert.py:628,662-666`). `hierarchyLevel` and `foldability` are
the effective stored values of their computes, not database defaults.
`references` holds 35 tax tag names for the 35 `tax_tags` expressions and 49
line-code terms for the 13 `aggregation` expressions. The three `external`
expressions are editable literals.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts`. |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure, so evaluation behavior is unknown. |
| Loading the report rows | **Out of scope**: `account.report` ORM loading. |
| PDF/XLSX export and UI | **Not built**. |
| Fields the XML does not set | Odoo effective values are recorded where they are computed from the generic root report or field defaults; database defaults are not claimed. |

Faithful quirk: the XML reuses the xmlid
`tax_report_line_I_5_tag_column1` for both subtotal expressions; both are
kept in document order. Four tax tags the report reads are not created by any
`l10n_mt` tax: `II.4_base`, `II.4_tax`, `IV.4_base`, `IV.4_tax`; they are
report-only references, recorded as such.

## 1.1 tax-grid migration

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Company tax selection (`env.ref(..., raise_if_not_found=False)`) | `migrations/1.1/post-fix-tax-grid-tags.py:78-88` | `mtMigrationTaxSelections` | **Ported, verified**: the four sale tax xmlids per company, `account.{company.id}_VAT_S_IN_MT_7_G/_7_S/_5_G/_5_S`. |
| Tag selection by name and country MT | `post-fix-tax-grid-tags.py:90-95` | `MT_MIGRATION_TAG_NAMES` | **Ported as data**: the six III.1/III.2/III.3 base and tax names. |
| Rewrite decisions | `post-fix-tax-grid-tags.py:97-101` | `MT_TAG_REPLACEMENTS`, `mtApplicableTagReplacements` | **Ported, verified**: four rewrites (7% tax, 7% base, 5% tax, 5% base), applied only when the rate has a tax and both tags exist, mirroring `_replace_tags_sql`'s early return. |
| `_replace_tags_sql` SQL execution and row counts | `post-fix-tax-grid-tags.py:8-68` | none | **Out of scope**: database updates of move-line and repartition-line tag links. |
| Running on version upgrade | `post-fix-tax-grid-tags.py:71-103` | none | **Out of scope**: module upgrade machinery. |

## Registration

`packages/addon-l10n-mt` is registered by the `packages/*` workspace glob and
`bun.lock`. It declares no addon tier: `.dependency-cruiser.cjs` lists no
localization package in `ADDON_TIERS` (neither `addon-l10n-vn`, `-cn`, `-uk`
nor `-us`), and this package imports no other package, so no cross-addon rule
applies. Each package owns its `tsconfig.json`; the repository has no root
tsconfig to reference it from.

## Evidence

Sources: `odoo-old/addons/l10n_mt/__manifest__.py`,
`models/template_mt.py`, `data/template/*.csv`,
`data/account_tax_report_data.xml`, `migrations/1.1/post-fix-tax-grid-tags.py`,
`odoo-old/odoo/tools/convert.py`,
`odoo-old/addons/account/models/account_report.py` and
`account_account_tag.py`.

Tests: `packages/addon-l10n-mt/tests/` - `bundle.test.ts`,
`template-defaults.test.ts`, `report.test.ts`, `migration.test.ts`; 32 tests
with 435 expects pass under `bun test`, and `bun check` reports no type
errors.
