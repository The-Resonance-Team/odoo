# Serbia localization behavior

`packages/addon-l10n-rs` ports the pure, DB-free part of Odoo 20's `l10n_rs`
addon (chart data, chart-template defaults and the VAT report structure). The
public entry point is `packages/addon-l10n-rs/index.ts`; the generated data is
`lib/bundle.json` and `lib/report-bundle.json`, typed by `lib/bundle.ts` and
`lib/report.ts`. No loader is ported: the ORM loading of the CSV and XML data
stays in Odoo, so no database write behavior is claimed.

The package imports no other addon package, so it declares no dependency-cruiser
addon tier.

## Method mapping

Status is per item, not general parity. "Verified" means the listed cases are
checked against the Odoo source by the named test; "Unknown" means no evidence.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_rs_template_data` | `l10n_rs/models/template_rs.py:9-13` | `rsChartTemplateDefaults().codeDigits` | **Ported, verified** as `'4'` (`tests/template-defaults.test.ts`). The loader's use of the width is covered by `normalizeRsAccountCode`. |
| `_get_rs_res_company` | `l10n_rs/models/template_rs.py:15-35` | `rsChartTemplateDefaults().company` | **Ported, verified** for all 15 fields and every xmlid target (`tests/template-defaults.test.ts`). Missing targets fail closed with `unknown_template_default_target`. The mapping is keyed by the caller's company instead of `env.company.id`. |
| account code padding to `code_digits` | `account/models/chart_template.py:462`, `:548-553` | `normalizeRsAccountCode` | **Ported, verified** for 3- and 4-digit codes, another width, an inactive code and an empty code; all 420 RS codes stay unique after padding (`tests/accounts.test.ts`). This is account-module behavior that the RS `code_digits` drives. |
| `account.account-rs.csv` | `l10n_rs/data/template/account.account-rs.csv:1-421` | `RS_ACCOUNTS` | **Ported** as 420 rows with translated names, raw code, type, tags, reconcile, non-trade and null parent. Spot values transcribed from the CSV (`tests/bundle.test.ts`). |
| `account.tax.group-rs.csv` | `l10n_rs/data/template/account.tax.group-rs.csv:1-5` | `RS_TAX_GROUPS` | **Ported** as 4 groups, all `countryCode 'RS'` (`base.rs`), with en/sr names. |
| `account.tax-rs.csv` | `l10n_rs/data/template/account.tax-rs.csv:1-53` | `RS_TAXES` | **Ported** as 13 taxes and 52 repartition lines (4 per tax), with exact decimal amount text, group, fiscal-position links, original-tax links and per-line tag names. Continuation rows are merged as `_parse_csv` does. |
| `account.fiscal.position-rs.csv` | `l10n_rs/data/template/account.fiscal.position-rs.csv:1-4` | `RS_FISCAL_POSITIONS`, `rsFiscalPosition`, `rsFiscalPositionAccountMap`, `rsTaxXmlidsForFiscalPosition` | **Ported** as 2 positions; the id-less continuation row gives the foreign position the single `rs_604 -> rs_605` account mapping (`tests/fiscal-positions.test.ts`). Applying a position to a move is account-module behavior, not ported. |
| `account_tax_report_data.xml` | `l10n_rs/data/account_tax_report_data.xml:1-268` | `RS_TAX_REPORT`, `rsTaxTagName`, `rsAggregationLineCodes`, `rsReportLineByCode`, `rsReportLineByXmlid`, `rsReportExpressions`, `rsReportTaxTagNames`, `rsReportAggregationLineCodes` | **Ported** as 1 report, 1 column, 24 lines and 17 expressions (12 `tax_tags`, 5 `aggregation`). Sequences, hierarchy levels and foldability are the values Odoo stores (`tests/report.test.ts`). |
| tax repartition account closure | `account/models/chart_template.py:628-640` | `rsTaxAccountClosure`, `rsAccountClosure` | **Ported, verified**: the 7 referenced accounts in first-appearance order; a synthetic parent chain proves parents-first order (`tests/accounts.test.ts`). |
| bundle cross-references | Odoo xmlid resolution | `rsBundleProblems`, `assertRsBundle` | **Ported, verified** for the shipped bundle (no problem) and for broken inputs: missing default target, unknown group/position/original tax/account, report tag, report line code and country mismatch (`tests/verify.test.ts`). |
| `l10n_rs_turnover_date` field | `l10n_rs/models/account_move.py:7-10` | none | **Out of scope**: an ORM field with no compute; storage belongs to the schema ledger. |
| Invoice form and report views | `l10n_rs/views/account_move.xml`, `views/report_invoice.xml` | none | **Out of scope**: views. |
| Menu items | `l10n_rs/data/menuitem_data.xml` | none | **Out of scope**: UI data. |
| Demo company | `l10n_rs/demo/demo_company.xml` | none | **Out of scope**: demo data. |
| Manifest install/depends | `l10n_rs/__manifest__.py:14-27` | none | **Out of scope**: module system. |
| `.po` translations | `l10n_rs/i18n/` | none | **Out of scope** as files; the en and `sr@latin` strings the template data carries are in the bundle text. |

## Verified versus unknown

Verified by `packages/addon-l10n-rs/tests/`: every pinned count, unique xmlids,
the padded-code uniqueness, the tax closure, the fiscal-position mapping, the
report tree, sequences, hierarchy levels, foldability, verbatim formulas and
formula references, and the cross-reference checks.

Unknown or not implemented:

- Database loading of the CSV/XML rows, xmlid creation, reload/rename behavior
  and company-dependent account codes.
- Tax computation, repartition evaluation, fiscal-position application and
  report rendering: those are `account` behavior, not `l10n_rs`.
- The report engine that evaluates `tax_tags`/`aggregation` formulas.
- Translation files and UI strings.

## Evidence

`odoo-old/addons/l10n_rs` at commit `67611077d3ee` (Odoo 20.0):
`__manifest__.py`, `models/template_rs.py`, `models/account_move.py`,
`data/template/*.csv`, `data/account_tax_report_data.xml`, plus
`odoo-old/addons/account/models/chart_template.py` and
`account/models/account_report.py` for the loading semantics, and the tests
under `packages/addon-l10n-rs/tests/`.
