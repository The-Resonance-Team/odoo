# Bahrain localization behavior

`packages/addon-l10n-bh` ports the pure, DB-free part of Odoo 20's
`l10n_bh` addon. The public entry point is `packages/addon-l10n-bh/index.ts`;
the bundle, chart-template defaults, title decision, fiscal-position matching
and report structures live under `lib/` and stay private. The addon defines
no loader of its own, so this slice is data and decisions, not a loader: no
database rows are written, and the ORM loading, views, reports, demo data and
translations are left to this ledger.

Reference: `odoo-old/addons/l10n_bh` at the pinned Odoo 20 commit
67611077d3ee. `l10n_bh` depends on `account` and `l10n_gcc_invoice`; both are
outside this port except where the ledger names their semantics.

## Chart template defaults

`bhChartTemplateDefaults()` returns the `bh` template's defaults. Values are
camelCase field names mapped to a typed value: a literal, translated text, or a
reference to a template xmlid (never a database id).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_bh_template_data` | `models/template_bh.py:8-12` | `bhChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is `6`. |
| `_get_bh_res_company` | `models/template_bh.py:14-39` | `bhChartTemplateDefaults().company` | **Ported** as data: fiscal country `base.bh`, the bank/cash/transfer prefixes and 16 account references. The mapping is validated fail-closed against the bundle, so a missing account or country throws `BhDataError` with code `unknown_template_default_target`. |

The addon defines no `_get_bh_account_account` or `_get_bh_account_journal`
method; Odoo reads the account CSV through the chart loader, which is out of
scope here.

## Chart and tax data

`BH_ACCOUNTS`, `BH_TAX_GROUPS`, `BH_FISCAL_POSITIONS` and `BH_TAXES` carry the
four template CSVs; `bhBundleCounts()` returns the census the tests pin.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.account` rows | `data/template/account.account-bh.csv` | `BhAccountBundleRow` (`BH_ACCOUNTS`) | **Ported** as data: 166 accounts (137 active, 29 inactive group rows), with parent xmlid, code, type, reconcile, non-trade and en/ar names. |
| `account.tax.group` rows | `data/template/account.tax.group-bh.csv` | `BhTaxGroupBundleRow` (`BH_TAX_GROUPS`) | **Ported**: 4 groups (VAT 10%, VAT 0%, exempt, reverse charge 10%), country `BH`. |
| `account.tax` rows | `data/template/account.tax-bh.csv` | `BhTaxBundleRow` (`BH_TAXES`) | **Ported**: 13 taxes and 56 repartition lines. Odoo's defaults for empty columns are applied: `amount_type` `percent`, `amount` `0.0`, `factor_percent` `100`, `price_include` False. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-bh.csv` | `BhFiscalPositionBundleRow` (`BH_FISCAL_POSITIONS`) | **Ported**: Bahrain (sequence 1, country `base.bh`), Non-Bahrain (GCC) (sequence 2, country group `base.gulf_cooperation_council`) and Non-Bahrain (sequence 3, no country), all auto-apply. |
| `repartition_line_ids/tag_ids` | tax CSV | `BhRepartitionBundleRow.tagNames`, `BH_TAG_NAMES` | **Ported** as names: 18 distinct tags. The `account.account.tag` records are not defined anywhere in the pinned `l10n_bh` source, so creating them is a **Gap** (an external prerequisite). |
| `repartition_line_ids/account_id` | tax CSV | `BhRepartitionBundleRow.accountXmlid` | **Ported** as account xmlids; every one resolves inside `BH_ACCOUNTS`. |
| `fiscal_position_ids`, `original_tax_ids` | tax CSV | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported** as xmlids: 15 position links and 3 original-tax links. The `account_tax_alternatives` rows Odoo creates from them are database loading, **Out of scope**. |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

The census is 166 accounts, 4 tax groups, 3 fiscal positions, 13 taxes, 56
repartition lines, 18 tag names, 15 fiscal-position links and 3 original-tax
links.

## Invoice title decision

`bhInvoiceTitle` ports `_l10n_gcc_get_invoice_title`
(`models/account_move.py:7-20`), the only Python behavior in the addon.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_gcc_get_invoice_title` | `models/account_move.py:7-20` | `bhInvoiceTitle` | **Ported, verified** against the five cases of `tests/test_account_move.py`: registered customer and contact of a registered customer give `Tax Invoice`, an unregistered customer gives `Simplified Tax Invoice`, and a company without VAT or a debit note gives `false` (the superclass result). |

The function takes the values the Odoo method reads: company country code,
company VAT, whether `debit_origin_id` exists and is set, and the commercial
partner's VAT. The `_()` translation is not ported: the English source strings
are returned. `l10n_gcc_invoice`'s superclass returns False
(`l10n_gcc_invoice/models/account_move.py:28-31`), which is why `false` means
"delegated to super"; an override of that superclass by another module is not
modelled.

## Fiscal position matching

`bhFiscalPositionForCountry` applies the country part of account's automatic
fiscal-position matching to the three Bahrain positions:
`account/models/partner.py:220-256` (`_get_first_matching_fpos` and its
validators) and `:259-291` (`_get_fiscal_position`).

| Behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Country/country-group matching in sequence order | `account/models/partner.py:220-256` | `bhFiscalPositionForCountry` | **Ported** for the BH data: Bahrain gives the domestic position, another GCC country the GCC position, any other country the catch-all position. |
| No country means no position | `account/models/partner.py:286-287` | `bhFiscalPositionForCountry` | **Ported, verified**: a partner without a country gets null even though the catch-all position declares none. |
| GCC country list | `base/data/res_country_data.xml:1763-1767` | `GCC_COUNTRY_CODES`, `isGccCountry` | **Ported**: SA, AE, BH, OM, QA, KW in source order. |
| `vat_required`, zip, state, manual position, delivery address, EU VAT exclusion | `account/models/partner.py:227-284` | none | **Out of scope**: the BH data sets no vat_required, zip or state, and the rest is not Bahrain-specific. |

## VAT report structures

`BH_TAX_REPORTS` carries the structure of `data/tax_report_full.xml` and
`data/tax_report_simplified.xml`, typed by `BhTaxReport` in `lib/report.ts`.
`bhTaxReport('full' | 'simplified')` returns one.

| XML records | Full | Simplified | Rewrite representation |
| --- | --- | --- | --- |
| `account.report` | 1 | 1 | Header (name en/ar, country `base.bh`, root report `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition`, sequence) |
| `account.report.column` | 3 | 2 | `columns` (name en/ar, expression label, figure type `monetary`, sequence) |
| `account.report.line` | 20 | 20 | `lines` (code or null, name en/ar, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 40 | 28 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

Each XML file restarts the loader's `auto_sequence` counter: both reports are
sequence 10, the full columns are 20/30/40 and the simplified 20/30, and the
lines run 50-240 (full) and 40-230 (simplified) in depth-first order. The full
report has 18 `tax_tags`, 8 `aggregation` and 14 `external` expressions; the
simplified one has 18, 8 and 2. Hierarchy levels are 0/1/3 following
`_compute_hierarchy_level`: 3 top-level lines at 0 and 17 children at 3 for the
full report; 1 at 0, 5 at 1 and 14 at 3 for the simplified one. Foldability is
3 `always_unfolded` / 17 `never_unfolded` for the full report and 13 / 4 / 3
`foldable` for the simplified one, the three explicit `foldable` values being
`bh_simp_2`, `bh_simp_3` and `bh_simp_14`.

Each expression records what its formula reads: 18 tax tag names (the same set
as `BH_TAG_NAMES`) and the report line codes of the aggregation terms. Every
aggregation target resolves to a line code in its own report
(`bhReportUnresolvedLineCodes` is empty for both). No `account_codes`
expression exists.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

`root_report_id ref account.generic_tax_report` is kept as an xmlid;
`country_id ref base.bh` is the Bahrain country. The report header's Arabic name
for the full return is `الصادرات` ("Exports") in the source while the English is
"Full VAT Return"; the bundle keeps the source value and does not correct it.

## Not ported

- `views/report_invoice_templates.xml` (QWeb exchange-rate row) and the GCC
  invoice report: **Out of scope**, views.
- `demo/demo_company.xml` and `i18n/`: **Out of scope**, demo data and
  translations (the inline `@ar` CSV/XML values are carried in the bundles).
- VAT-number validation: `l10n_bh` defines no validator. Odoo's base partner
  delegates to `stdnum` when a country module exists
  (`base/models/res_partner.py:1509-1513`); that generic behavior is not
  Bahrain-specific and is **not ported** here.
- E-invoice XML/PDF export: `l10n_bh` has no such code; only the invoice-title
  decision above exists, and it is ported.

## Evidence

- `odoo-old/addons/l10n_bh/models/template_bh.py`, `models/account_move.py`,
  `tests/test_account_move.py`, `__manifest__.py`
- `odoo-old/addons/l10n_bh/data/template/` (four CSVs),
  `data/tax_report_full.xml` and `data/tax_report_simplified.xml`
- `packages/addon-l10n-bh/tests/` (bundle, template defaults, invoice title,
  fiscal position and report tests), `lib/bundle.json` and
  `lib/report-bundle.json`
- Odoo semantics cited in code: `odoo/tools/convert.py` (`auto_sequence`),
  `addons/account/models/account_report.py` (`_compute_hierarchy_level`,
  `_compute_foldability`, aggregation terms),
  `addons/account/models/account_account_tag.py` (tax tag formula),
  `addons/account/models/partner.py` (fiscal position),
  `odoo/addons/base/data/res_country_data.xml` (GCC group)
