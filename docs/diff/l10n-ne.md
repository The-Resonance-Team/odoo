# Niger localization behavior

`packages/addon-l10n-ne` ports the pure part of Odoo 20's `l10n_ne` addon.
The public entry point is `packages/addon-l10n-ne/index.ts`; the typed data
surfaces (`lib/bundle.ts`, `lib/report.ts`), the template defaults
(`lib/template-defaults.ts`) and the fiscal-position decision
(`lib/fiscal-position.ts`) are the whole interface. Data lives in
`lib/bundle.json` and `lib/report-bundle.json`, generated once by
`generate/bundle.ts` and `generate/report.ts` from the pinned odoo-old checkout
(Odoo 20 commit `67611077d3ee`); nothing reads odoo-old at runtime.

No ORM loading, no database writes, no views and no report engine are ported.
The package returns plain data and pure decisions.

## Chart template defaults

`neChartTemplateDefaults(code, parentCompany?)` returns the metadata and
company overrides of `template_ne.py` / `template_ne_syscebnl.py`.
`parentCompany` stands for the parent template's `res.company` values: Odoo
merges parents first (`_get_chart_template_data`, `account/models/chart_template.py:855-895`)
and the NE method calls `super()` then `update()`s its three keys.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ne_template_data` | `l10n_ne/models/template_ne.py:8-14` | `neChartTemplateDefaults('ne')` | **Ported, verified**: name `SYSCOHADA for Companies` (fr `SYSCOHADA pour Sociétés`, fr.po:74-75), parent `syscohada`, `code_digits` `6`. |
| `_get_ne_res_company` | `template_ne.py:16-26` | `neChartTemplateDefaults('ne').company` | **Ported for NE's own keys, verified**: fiscal country `base.ne`, sale tax `tva_sale_19`, purchase tax `tva_purchase_19`. **Gap**: the values returned by `_get_syscohada_res_company` (bank/cash prefixes, receivable/payable, ...) belong to the unported `l10n_syscohada` addon; callers may pass them as `parentCompany` and NE's keys win. |
| `_get_ne_account_account` | `template_ne.py:28-30` | - | **Out of scope**: it parses `account.account-ne.csv` from `l10n_syscohada` (`_parse_csv`, `chart_template.py:1346-1400`), i.e. the parent chart's account data, not l10n_ne's. |
| `_get_ne_syscebnl_template_data` | `template_ne_syscebnl.py:8-14` | `neChartTemplateDefaults('ne_syscebnl')` | **Ported, verified**: name `SYSCEBNL for Associations` (fr `SYSCEBNL pour Associations`, fr.po:68-69), parent `syscebnl`, `code_digits` `6`. |
| `_get_ne_syscebnl_res_company` | `template_ne_syscebnl.py:16-26` | `neChartTemplateDefaults('ne_syscebnl').company` | **Ported for NE's own keys, verified**: same fiscal country, sale tax `syscebnl_tva_sale_19`, purchase tax `syscebnl_tva_purchase_19`. Same parent gap as above. |
| `_get_ne_syscebnl_account_account` | `template_ne_syscebnl.py:28-30` | - | **Out of scope**: same parent-chart CSV parse for the SYSCEBNL chart. |

## Taxes, tax groups and fiscal positions

The template CSVs are transcribed as typed rows: exact decimal text for
`amount` and `factor_percent`, Odoo's defaults for empty CSV cells
(`amount_type` percent, factor 100), and continuation rows folded into the
previous tax's repartition lines, as `_parse_csv` does (`chart_template.py:1346-1400`).

| Odoo 20 data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.tax.group` (2 rows) | `data/template/account.tax.group-ne.csv:2-3` | `NE_TAX_GROUPS` | **Ported, verified**: `tax_group_0` VAT 0% / T.V.A. 0%, `tax_group_19` VAT 19% / T.V.A. 19%. |
| `account.tax.group` (2 rows) | `account.tax.group-ne_syscebnl.csv:2-3` | `NE_SYSCEBNL_TAX_GROUPS` | **Ported, verified**. |
| `account.fiscal.position` (2 rows) | `account.fiscal.position-ne.csv:2-3` | `NE_FISCAL_POSITIONS` | **Ported, verified**: National (sequence 1, auto_apply, NE) and International (sequence 3, auto_apply, no country). |
| `account.fiscal.position` (2 rows) | `account.fiscal.position-ne_syscebnl.csv:2-3` | `NE_SYSCEBNL_FISCAL_POSITIONS` | **Ported, verified**. |
| `account.tax` (10 taxes, 46 repartition lines) | `account.tax-ne.csv:2-47` | `NE_TAXES` | **Ported as pure definitions, verified**: names/descriptions en+fr, type, group, fiscal position links, `original_tax_ids`, tags, accounts, factor -100 on self-delivery and import lines. **Out of scope**: creating the ORM records and their ir.model.data xmlids. |
| `account.tax` (10 taxes, 46 repartition lines) | `account.tax-ne_syscebnl.csv:2-47` | `NE_SYSCEBNL_TAXES` | **Ported as pure definitions, verified**, including the export tax's replacement order `syscebnl_tva_sale_service_19,syscebnl_tva_sale_19`. |
| Fiscal-position matching | `account/models/partner.py:226-302` with the NE rows | `neFiscalPositionForCountry` | **Ported for the NE data, verified**: NE -> National, any other known country -> International, no country -> none. vat_required is false and zip/state/group are unset, so those criteria never reject a NE position. |

The two charts carry the same 11 distinct tax tag names
(`NE_1`, `NE_2`, `NE_3`, `NE_5`, `NE_6`, `NE_8`, `NE_10`, `NE_11`, `NE_12`,
`NE_13`, `NE_16`); the VAT report also reads `NE_14`, which no tax row tags.

## VAT Report structure

`NE_TAX_REPORT` carries the structure of `data/account_tax_report_data.xml`
(315 lines): 1 report, 1 column, 25 lines and 22 expressions (12 `tax_tags`,
7 `aggregation`, 3 `external`).

| Area | Status |
| --- | --- |
| XML structure, names en+fr and verbatim formulas | **Ported**, counts pinned by `packages/addon-l10n-ne/tests/report.test.ts` |
| Sequences | **Ported**: Odoo's XML-loader `auto_sequence` counter gives report 10, column 20, lines 30-270 in depth-first document order (`odoo/tools/convert.py:473-477,662-666`) |
| Foldability | **Ported**: `_compute_foldability` (`account/models/account_report.py:490-502`) gives 17 `always_unfolded` and 8 `never_unfolded` lines |
| Formula references | **Ported** as data: 12 tax tags, the aggregation line codes and no account-code prefix; resolving them against loaded rows is not built |
| Report engine (formula evaluation, carryover, rendering) | **Unknown / not built**: no engine consumes the rows, so evaluation behavior is unknown |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML (active, availability, figure types, ...) | **Unknown**: left at the database default, no parity claimed |

## Not ported, by design

- ORM loading of the CSVs and XML (`_load_data`, translations, ir.model.data).
- `demo/demo_company.xml`: demo partner/company records and the
  `try_loading` function calls.
- Views and reports: l10n_ne ships none beyond the report data.
- Tax id / fiscal code validation: l10n_ne has no such code; the generic
  partner/TIN validation lives in `account`/`base` and is outside this addon.
- Translations of the fiscal-position names: fr.po has none, so only the
  English source is recorded.

Evidence: `odoo-old/addons/l10n_ne/**` at commit `67611077d3ee`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/partner.py`,
`odoo-old/addons/account/models/account_report.py`, and the tests under
`packages/addon-l10n-ne/tests/`.
