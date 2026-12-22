# Togo localization behavior

`packages/addon-l10n-tg` ports the pure part of Odoo 20's `l10n_tg` at commit
67611077d3ee. The addon is data-only: two `account.chart.template` model files,
six template CSVs and one tax report XML. The public entry point is
`packages/addon-l10n-tg/index.ts`; everything under `lib/` stays private.

The port covers three things: the chart template declarations and the company
values l10n_tg sets, the tax group / tax / fiscal position template rows as
structured data, and the VAT report structure with the computed sequence,
hierarchy, foldability and formula references. It also ports two pure
account-side decisions driven by that data (the fiscal position tax map and the
auto-apply country match).

No ORM loading, no recordsets, no views, no reports and no database writes are
ported, so no database or endpoint behavior is claimed.

## Method mapping

Status is per item, not general parity. "Verified" means the listed values are
pinned by tests in `packages/addon-l10n-tg/tests/` against the Odoo source.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_tg_template_data` | `l10n_tg/models/template_tg.py:8-14` | `TG_CHART` (`name`, `parent`, `codeDigits`) | **Ported, verified**: name SYSCOHADA for Companies (fr SYSCOHADA pour Sociétés, `i18n/fr.po:58-59`), parent `syscohada`, `code_digits` 6. |
| `_get_tg_res_company` | `l10n_tg/models/template_tg.py:16-26` | `TG_CHART.company` | **Ported, verified** for the three TG overrides: fiscal country `base.tg`, sale tax `tva_sale_18`, purchase tax `tva_purchase_good_18`. The parent values from `_get_syscohada_res_company` (`l10n_syscohada/models/template_syscohada.py:16-32`) are merged first in Odoo and are a **gap** here: l10n_syscohada is not ported. |
| `_get_tg_account_account` | `l10n_tg/models/template_tg.py:28-30` | `TG_CHART.accountSource` | **Gap**: the method parses `l10n_syscohada/data/template/account.account-syscohada.csv` (1135 rows). The package records the delegation only; no account rows, codes or parent filiation are ported. |
| `_get_tg_syscebnl_template_data` | `l10n_tg/models/template_tg_syscebnl.py:8-14` | `TG_SYSCEBNL_CHART` header | **Ported, verified**: SYSCEBNL for Associations (fr SYSCEBNL pour Associations, `i18n/fr.po:52-53`), parent `syscebnl`, `code_digits` 6. |
| `_get_tg_syscebnl_res_company` | `l10n_tg/models/template_tg_syscebnl.py:16-26` | `TG_SYSCEBNL_CHART.company` | **Ported, verified** for the three overrides: `base.tg`, `syscebnl_tva_sale_18`, `syscebnl_tva_purchase_good_18`. Parent values (`template_syscebnl.py:17-35`) are a **gap** for the same reason. |
| `_get_tg_syscebnl_account_account` | `l10n_tg/models/template_tg_syscebnl.py:28-30` | `TG_SYSCEBNL_CHART.accountSource` | **Gap**: same l10n_syscohada CSV delegation, no account rows ported. |
| `account.tax.group-tg.csv` / `-tg_syscebnl.csv` | `l10n_tg/data/template/account.tax.group-tg.csv:2-3`, `account.tax.group-tg_syscebnl.csv:2-3` | `TG_CHART.taxGroups`, `TG_SYSCEBNL_CHART.taxGroups` | **Ported as data, verified**: 2 groups per chart, names en/fr. The group `country_id` compute (`account/models/account_tax.py:48-51`) is not part of the rows; the chart's country is TG. ORM loading is out of scope. |
| `account.tax-tg.csv` / `-tg_syscebnl.csv` | `l10n_tg/data/template/account.tax-tg.csv:2-45`, `account.tax-tg_syscebnl.csv:2-45` | `TG_CHART.taxes`, `TG_SYSCEBNL_CHART.taxes` | **Ported as data, verified**: 11 taxes and 44 repartition lines per chart, exact amount text, active flags, en/fr names and descriptions, tag names, repartition accounts, fiscal position links and replaced taxes. Empty CSV cells stay null, so Odoo defaults (`amount` 0.0, `amount_type` percent, `factor_percent` 100) remain visible. ORM loading, default repartition lines for group taxes and rate versions are out of scope. |
| `account.fiscal.position-tg.csv` / `-tg_syscebnl.csv` | `l10n_tg/data/template/account.fiscal.position-tg.csv:2-3`, `-tg_syscebnl.csv:2-3` | `TG_CHART.fiscalPositions`, `TG_SYSCEBNL_CHART.fiscalPositions` | **Ported as data, verified**: National (sequence 1, country `base.tg`) and International (sequence 3), both auto-apply, no Tax ID requirement. ORM loading is out of scope. |
| `_compute_tax_map` | `account/models/partner.py:106-112` | `tgFiscalPositionTaxMap` | **Ported, verified**: International maps `tva_sale_18 -> tva_export_0`, `tva_exempt_0 -> tva_export_exempt_0` and both 18% purchase taxes to `tva_import_0`; National maps nothing. The syscebnl chart is verified too. |
| `_get_fiscal_position`, `_get_first_matching_fpos`, `_get_fpos_validation_functions` (country branch) | `account/models/partner.py:220-256`, `:259-291` | `tgAutoFiscalPosition` | **Ported, verified** for the country decision: TG gets National, any other country gets International, no country gets none. **Gap**: the manual partner position, EU VAT prefix rules, delivery address, zip and state ranges, country groups and a Tax ID requirement are not modelled (TG declares no zip/state/group and no Tax ID requirement; a position that did would never match here instead of guessing). |
| Tax report XML | `l10n_tg/data/account_tax_report_data.xml:1-323` | `TG_TAX_REPORT`, `tgReportLine` | **Ported structure, verified**: 1 report, 2 columns, 19 lines, 29 expressions (14 tax_tags, 12 aggregation, 3 external), verbatim formulas, subformulas, date scopes, carryover target and derived references. Odoo's auto_sequence and `_compute_hierarchy_level` / `_compute_foldability` are reproduced. The report engine (formula evaluation, rendering), PDF/XLSX export and UI are **out of scope**. |
| `account.account.tag` creation from report expressions | `account/models/account_report.py:807-861`, `account_account_tag.py:77-107` | tag names only | **Gap**: the 14 `TG_*` tags are recorded and cross-checked against the tax rows, but no tag records are created. |
| `demo/demo_company.xml` | `l10n_tg/demo/demo_company.xml` | - | **Out of scope**: demo partner/company data and the `try_loading` call. |
| manifest metadata | `l10n_tg/__manifest__.py` | - | **Out of scope**: module install/auto-install flags and the country list; the chart records TG as its country. |

The addon has no other Python behavior: no tax id or fiscal code validation, no domain or context builder, and no partner helper beyond the fiscal position data above. Nothing else is ported or claimed.

## Verified versus unknown

`packages/addon-l10n-tg/tests/chart.test.ts` pins both declarations, both
lookups, the unknown-template error and the closure of every template
reference. `tests/taxes.test.ts` pins the per-chart counts (11 taxes, 44
repartition lines, 14 distinct tags), the 18%/0% split, the three inactive
taxes, the base invoice tag of every tax, the repartition accounts, the fiscal
position and replacement links, and the structural mirror between the two
charts. `tests/fiscal-position.test.ts` pins both tax maps and the country
match. `tests/report.test.ts` pins the XML counts, sequence, hierarchy,
foldability, verbatim formulas, subformulas, date scopes, carryover target and
the formula references (every tag and every aggregation line code resolves).

Unknown or not implemented:

- ORM loading, record ids, translations stored per language, access rules and
  company context.
- The full SYSCOHADA/SYSCEBNL charts: account rows, account groups, journals
  and the parent company defaults.
- The tax tags as records, the report engine that evaluates the expressions,
  and any report rendering or export.
- Whether every record of Odoo's l10n_tg loads without change is unknown; no
  differential against a running Odoo 20 was captured for this port.

Evidence: `odoo-old/addons/l10n_tg/models/template_tg.py`,
`template_tg_syscebnl.py`, `data/template/account.tax*-tg*.csv`,
`data/template/account.tax.group-tg*.csv`,
`data/template/account.fiscal.position-tg*.csv`,
`data/account_tax_report_data.xml`, `i18n/fr.po`, and
`odoo-old/addons/account/models/chart_template.py`, `account_report.py`,
`account_account_tag.py`, `account_tax.py`, `partner.py` at 67611077d3ee.
