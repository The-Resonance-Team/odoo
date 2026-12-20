# Estonia localization behavior

`packages/addon-l10n-ee` ports the pure part of Odoo 20's `l10n_ee` addon
(chart/tax data, chart-template defaults, KMD report structure and the KMD
arithmetic). The public entry point is `packages/addon-l10n-ee/index.ts`;
every module in `lib/` stays private. There is no loader and no database
access in the package: ORM loading, views and report rendering are out of
scope, so no database or endpoint behavior is claimed.

Data comes from the pinned odoo-old checkout at commit 67611077d3ee through
`generate/bundle.ts`, which emits `lib/bundle.json` and
`lib/kmd-report.json` and asserts every count. The generated JSON is not
linted source; `lib/bundle.ts` and `lib/kmd-report.ts` are its typed
surfaces.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo data or method's output; "Unknown" means no
evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ee_template_data` | `l10n_ee/models/template_ee.py:9-13` | `eeChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `6`. |
| `_get_ee_res_company` | `l10n_ee/models/template_ee.py:15-41` | `eeChartTemplateDefaults().company` and `.companyL10nEe` | **Ported as data**: 19 CompanyAccount defaults plus the 2 CompanyL10nEe rounding-difference accounts (`res_company.py:7-8`). Every target resolves against the bundle; a missing target throws `unknown_template_default_target`. No loader applies them (out of scope). |
| `_get_ee_account_account` | `l10n_ee/models/template_ee.py:43-50` | `eeChartTemplateDefaults().accounts` | **Ported as data**: `l10n_ee_1030` stock expense/variation accounts. |
| `l10n_ee_kmd_inf_code` selection | `l10n_ee/models/account_tax.py:7-17` | `KMD_INF_CODES`, `isKmdInfCode`, `kmdInfCodeLabel`, `eeKmdInfTaxes` | **Ported, verified**: the four verbatim options; the column is stored by the `AccountTaxL10nEe` sidecar (`l10nEeKmdInfCode`). The bundle uses 2/11/12 on 9 taxes and never 1. |
| `l10n_ee_rounding_difference_loss/profit_account_id` | `l10n_ee/models/res_company.py:7-8` | `eeChartTemplateDefaults().companyL10nEe` | **Ported as data**: both columns exist on the `CompanyL10nEe` sidecar; only their chart defaults are represented. |

## Data files

Odoo loads these CSV/XML records through `account.chart.template`; the
rewrite keeps them as typed deployment data.

| Odoo record source | Rewrite representation | Status |
| --- | --- | --- |
| `data/template/account.account-ee.csv:2-213` (212 accounts) | `EE_ACCOUNTS` | **Ported as data**. ORM creation is out of scope. |
| `data/template/account.tax.group-ee.csv:2-8` (7 groups) | `EE_TAX_GROUPS` | **Ported as data**. |
| `data/template/account.fiscal.position-ee.csv:2-11` (4 positions, 6 account mappings) | `EE_FISCAL_POSITIONS`, `eeFiscalPosition`, `eeFiscalPositionAccountMap` | **Ported as data**, plus the account-mapping lookup. |
| `data/template/account.tax-ee.csv:2-291` (62 taxes, 290 repartition lines, 34 tag names, 65 alternative links, 105 position links) | `EE_TAXES`, `EE_TAG_NAMES`, `eeTaxesForFiscalPosition`, `eeFiscalPositionTaxMap` | **Ported as data**. Tax computation itself belongs to `addon-account`/`pkg-tax`; the fiscal-position tax map is derived from `original_tax_ids` and `fiscal_position_ids` as Odoo builds it. |
| `views/account_tax_form.xml` | none | **Out of scope** (view). |
| `demo/demo_company.xml` | none | **Out of scope** (demo data). |
| `migrations/1.1-1.3` | none | **Out of scope**: each migration just re-runs `try_loading('ee')`. |
| `i18n/et.po`, `i18n/l10n_ee.pot` | `et_EE` on the bundle texts | **Partial**: the CSV's `name@et` values are captured; the PO file itself is not ported, so view/help translations are a gap. |

## KMD report structure

`lib/kmd-report.ts` carries `data/account_tax_report_data.xml:1-565` as
`EE_KMD_REPORTS`: 2 reports (`tax_report` and the `kmd_inf_tax_report`
section report), 1 column and 31 lines with 54 expressions (39 `tax_tags`,
13 `aggregation`, 2 `external`). Each line keeps its code (27 have one; line
12, 13 and the two car counts do not), en/et name, hierarchy level,
hide-if-zero flag, parent, foldability, and each expression keeps its
verbatim formula, subformula, figure type, date scope, carryover target and
the references the formula reads.

The EE XML root is plain `<odoo>` without `auto_sequence`, so Odoo assigns
no sequence and every row keeps the Integer default 0.

| Odoo 20 behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Report/line/expression records | `account_tax_report_data.xml:1-565` | `EE_KMD_REPORTS`, `eeKmdReport`, `eeKmdLines`, `eeKmdLine`, `eeKmdExpression` | **Ported, verified** counts and tree references. |
| Tax-tag references | `account/models/account_report.py:1000-1015` | `eeKmdTaxTagNames`, `eeKmdReportOnlyTaxTags` | **Ported, verified**: 39 distinct tags; 5 are report-only (`1_2_base`, `1_2_tax`, `7`, `10`, `11`) and every bundle tag is read. |
| Aggregation references | `account/models/account_report.py:972-995` | `references.lineCodes` on each expression | **Ported, verified**: every referenced line code exists. |
| Line 4 total VAT | `account_tax_report_data.xml:278-294` | `eeKmdVatTotal` | **Ported, verified**: the rate-weighted formula is read verbatim from the data and evaluated (all seven rate lines at 100 give 115). |
| Line 12 VAT payable | `account_tax_report_data.xml:527-535` | `eeKmdVatPayable` | **Ported, verified** including `if_above(EUR(0))`. |
| Line 13 overpaid VAT | `account_tax_report_data.xml:540-548` | `eeKmdVatOverpaid` | **Ported, verified** including the negation and `if_above(EUR(0))`. |
| Report rendering, PDF/XLSX, UI, tax tag domains | `account` report engine | none | **Out of scope**: no engine consumes the structure, so evaluation beyond aggregation arithmetic is unknown. |

## Absent from the reference

The task checklist also mentions VAT/registry code validation, partner/company
country helpers, export decisions and domain/context builders. None of these
exist in the pinned `l10n_ee` addon: it has no Python beyond the three model
files and the reload migrations. They are therefore **not ported** rather than
guessed, and the Estonia country relation is represented only by the
`base.ee` chart defaults and the report's `country_id`.

## Registration and evidence

The package is a Bun workspace member through `packages/*` (`bun.lock`
updated). The repository has no root `tsconfig.json` with project references,
and `.dependency-cruiser.cjs` declares no tier for any `addon-l10n-*`
package (the EE package imports no addon), so no tier entry was added; the
package-local `tsconfig.json` covers it.

Regenerate with
`ODOO_OLD_ROOT=/home/xiro/workspace/odoo-rewrite/odoo-old bun run packages/addon-l10n-ee/generate/bundle.ts`.

Evidence: `odoo-old/addons/l10n_ee` at 67611077d3ee, the generated counts
(212 accounts, 7 groups, 4 positions, 62 taxes, 290 repartition lines, 34 tags,
2 reports, 31 lines, 54 expressions), and `packages/addon-l10n-ee/tests/`
(6 files, 34 tests, 421 assertions; `bun check` reports no type errors).
