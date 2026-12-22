# Mauritania localization behavior

`packages/addon-l10n-mr` ports the pure, database-free part of Odoo 20's
`l10n_mr` addon. The public entry point is `packages/addon-l10n-mr/index.ts`;
the implementation modules under `lib/` stay private. The pinned addon
depends only on `account` (`l10n_mr/__manifest__.py`) and ships a complete
Mauritanian chart, so no `l10n_syscohada` package is imported.

## Chart and tax bundle

`lib/bundle.json` is generated once from the pinned Odoo sources by
`generate/bundle.ts` and typed by `lib/bundle.ts`:

| Odoo 20 source | Rows | Rewrite export |
| --- | --- | --- |
| `data/template/account.account-mr.csv` | 613 accounts | `MR_ACCOUNTS` |
| `data/template/account.tax.group-mr.csv` | 4 tax groups | `MR_TAX_GROUPS` |
| `data/template/account.tax-mr.csv` | 15 taxes, 60 repartition lines, 9 tag names, 7 tax-alternative links, 14 tax-to-fiscal-position links | `MR_TAXES`, `MR_TAG_NAMES` |
| `data/template/account.fiscal.position-mr.csv` | 2 positions | `MR_FISCAL_POSITIONS` |
| `data/template/account.depreciation.model-mr.csv` | 4 models | `MR_DEPRECIATION_MODELS` |

The rows keep the CSV values verbatim (exact decimal and integer text, booleans
as booleans, `name@fr` as `fr_FR`). Parsing follows
`account.chart.template._parse_csv` (`account/models/chart_template.py:1347-1400`):
an `id` row starts a tax, continuation rows append one repartition line each.
The generator asserts every count and every cross reference (tax groups,
original taxes, fiscal positions, repartition accounts, depreciation models)
and fails loudly on drift.

| Area | Status |
| --- | --- |
| Template data rows | **Ported**: the bundle above, pinned by `tests/bundle.test.ts` |
| Loading the rows into the database (`_load_data`, `try_loading`, `ir.model.data`) | **Out of scope**: no loader is written and no database behavior is claimed |
| Journals, company setup, views, menus, PDF/XLSX reports | **Out of scope** |
| PO translations (`i18n/fr.po`) and the email/website demo data | **Out of scope**: only the CSV `name@fr` template translations are carried |

## Chart template defaults

`mrChartTemplateDefaults` in `lib/template-defaults.ts` mirrors
`l10n_mr/models/template_mr.py`. Values are keyed by the Prisma field names of
the target rows; Odoo keys `_get_mr_res_company` by `self.env.company.id`, so
the company id is the caller's.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_mr_template_data` | `template_mr.py:8-12` | `MR_CODE_DIGITS`, `mrChartTemplateDefaults().codeDigits` | **Ported**, verified as `'8'` |
| account-code padding to `code_digits` | `account/models/chart_template.py:452-454` (account behavior driven by the MR value) | `mrAccountCode` | **Ported**, verified for 4-, 6-, 8- and 9-digit codes; the inactive-account branch is unreachable (the MR CSV has no `active` column) |
| `_get_mr_res_company` | `template_mr.py:14-31` | `mrChartTemplateDefaults().company` | **Ported**, all 12 fields pinned by `tests/template-defaults.test.ts` |
| `_get_mr_account_account` | `template_mr.py:33-51` | `mrChartTemplateDefaults().accounts` | **Ported**, all 15 accounts pinned |

The mapping fails closed with `MrLoadError` code
`unknown_template_default_target` when a referenced account, tax or country is
not evidenced by the bundle, including the account keys being configured.

## Fiscal position tax alternatives (export decisions)

`mrFiscalPositionTaxMap` in `lib/positions.ts` reproduces
`account.fiscal.position._compute_tax_map`
(`account/models/partner.py:105-110`) over the MR data. The chart loader turns
the tax CSV `fiscal_position_ids` and `original_tax_ids` into the position's
`tax_ids` and each tax's `original_tax_ids`
(`account/models/chart_template.py:427-448`).

| Fiscal position | Mapping | Status |
| --- | --- | --- |
| `fiscal_position_mr_national` (Domestic, country MR) | empty: 13 linked destination taxes have no originals | **Ported** |
| `fiscal_position_mr_export` (Export, no country, VAT required) | `vat_out_40_0`, `vat_in_60_16`, `vat_in_80_16`, `vat_in_70_0`, `vat_out_20_16`, `vat_out_30_0`, `vat_out_10_16` → `vat_out_50_0` | **Ported** |

The automatic selection of a position for a partner (`_get_fiscal_position`,
`_get_first_matching_fpos`) is `account` behavior, not l10n_mr behavior, and is
not ported here. Note that in Odoo a position with no country and no country
group matches every partner country (`account/models/partner.py:227-256`): the
Domestic position wins for Mauritanian partners and the Export position can
auto-apply to any other country once its VAT requirement is met.

## Tax Report structure

`lib/report-bundle.json` is generated once by `generate/report.ts` from
`data/account_tax_report_data.xml` and typed by `lib/report.ts` as
`MR_TAX_REPORT`: one `account.report` (`tax_report`), 4 columns, 23 lines and
28 expressions (9 `tax_tags`, 12 `aggregation`, 7 `external`).

The XML sets no sequence: the recorded values are Odoo's XML-loader
`auto_sequence` counter (`odoo/tools/convert.py:473`, `:628`, `:661-665`),
shared by every record with a sequence field in document order: report 10,
columns 20-50, lines 60-280. Hierarchy levels follow
`_compute_hierarchy_level` (`account_report.py:468-475`) with the explicit
XML 0 on the four top-level lines; foldability follows
`_compute_foldability` (`:487-502`). Each expression records its verbatim
formula plus what that formula reads: 9 tax tag names for the `tax_tags`
expressions (all present in `MR_TAG_NAMES`) and 15 report line codes for the
`aggregation` expressions. Two lines have no code, as in the XML
(`account.report.line.code` is not required, `:442`).

| Area | Status |
| --- | --- |
| XML structure, formulas and references | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope**: no `loadMrTaxReport`, no report rows written |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the data |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML (figure types, filters, ...) | **Unknown**: database defaults are not claimed |

`root_report_id ref account.generic_tax_report` and `country_id ref base.mr`
are kept as xmlid references, not resolved.

## Nothing to port

These candidate areas have no l10n_mr code in the pinned source:

- **Tax id / fiscal code validation**: no Python model or validation exists;
  the demo partner's `MR12345634` VAT and `MR13...` bank account are plain
  demo values. **Gap: none** (nothing in Odoo to port).
- **Partner/company country helpers**: no `res.partner` extension; the demo
  XML calls the base `res.company._onchange_country_id`, which is account/base
  behavior. The only MR country decision is the
  `account_fiscal_country_id = base.mr` template default.
- **Domain/context builders**: the addon has no actions, menus, wizards or
  domains; only data files and the chart template.

## Evidence

`odoo-old/addons/l10n_mr/__manifest__.py`,
`odoo-old/addons/l10n_mr/models/template_mr.py`,
`odoo-old/addons/l10n_mr/data/template/*.csv`,
`odoo-old/addons/l10n_mr/data/account_tax_report_data.xml`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/partner.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-mr/tests/`.
