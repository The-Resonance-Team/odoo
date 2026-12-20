# Korea localization behavior

`packages/addon-l10n-kr` ports the pure, DB-free behavior of Odoo 20's
`l10n_kr` addon (odoo-old @67611077d3ee). The public entry point is
`packages/addon-l10n-kr/index.ts`; everything under `lib/` is private. This
package has **no database loader and no report engine**: the addon's ORM
loading, views, report rendering and PDF/XLSX export are out of scope here.

## Method mapping

Status is per item, not general parity. "Ported, verified" means the listed
tests check the behavior against the Odoo source; "Ported, data only" means the
mapping is exposed but no loader applies it.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_kr_template_data` (`code_digits`) | `models/template_kr.py:9-13` | `krChartTemplateDefaults().codeDigits` | **Ported, verified**: `'6'`. |
| `_get_kr_res_company` | `models/template_kr.py:15-43` | `krChartTemplateDefaults().company` | **Ported, data only**: all 23 fields as literal/text/xmlid-ref values. Every account target is checked against the KR bundle and `base.kr` against the KR tax groups; a missing target throws. No loader writes the row. |
| `_get_account_parent_xmlid` (KR branch) | `models/template_kr.py:45-52` | `krAccountParentXmlid`, `KR_PARENT_ACCOUNT_XMLIDS` | **Ported, verified**: 10110/10114/10118 map to `l10n_kr_101100`; any other prefix returns null because the KR branch never calls `super()`. |
| `_get_kr_account_journal` | `models/template_kr.py:54-65` | `krChartTemplateDefaults().journals` | **Ported, data only**: bank default account `l10n_kr_101140`; cash name "Cash", type cash, default `l10n_kr_101110`. |
| `_get_kr_account_account` | `models/template_kr.py:67-80` | `krChartTemplateDefaults().accounts` | **Ported, data only**: 10 account rows (stock variation on 115110/115210/115310, depreciation/expense pairs on 122210-122260 and 124910). |
| `L10N_KR_ISSUANCE_TYPES` | `models/res_partner.py:4-10` | `L10N_KR_ISSUANCE_TYPES`, `KrIssuanceType` | **Ported, verified**: five values in Odoo order with the en_US labels. |
| `l10n_kr_default_issuance_type` field | `models/res_partner.py:16-20` | `L10N_KR_ISSUANCE_TYPES` (selection) | **Gap**: the ORM field itself is not modelled; no partner storage or view exists here. |
| `_commercial_fields` | `models/res_partner.py:22-26` | `krCommercialFields` | **Ported, verified**: appends `l10n_kr_default_issuance_type` after the caller's fields. |
| `l10n_kr_issuance_type` selection on `account.move` | `models/account_move.py:10-21` | `L10N_KR_MOVE_ISSUANCE_TYPES` | **Ported, verified**: the shared five plus `purchaser_tax_invoice`, which exists on moves only. |
| `_compute_l10n_kr_issuance_type` | `models/account_move.py:28-34` | `krMoveIssuanceType` | **Ported, verified**: a KR move copies the commercial partner default; any other country clears it (null is Odoo's False). |
| `write` tax-lock guard | `models/account_move.py:36-42` | `krIssuanceChangeNeedsTaxLockCheck` | **Ported, verified** for the decision (only a changed value triggers it). The `line_ids._check_tax_lock_date()` call itself is account-module behavior and is out of scope. |
| `l10n_kr_edocument_number` (`copy=False`) | `models/account_move.py:22-26` | - | **Out of scope**: the value is ORM field metadata; `test_edocument_number_not_copied` tests `copy()`/`_reverse_moves()`, which this package does not model. |
| `data/template/account.account-kr.csv` | 254 rows | `KR_ACCOUNTS` | **Ported**: code, type, translations, tags, parent, depreciation model, reconcile/active/non_trade. |
| `data/template/account.tax-kr.csv` | 20 taxes | `KR_TAXES` | **Ported**: amounts as exact CSV text, group/filiation/alternative/fiscal-position links and all 88 repartition lines with tags, factor and account. |
| `data/template/account.tax.group-kr.csv` | 6 groups | `KR_TAX_GROUPS` | **Ported**, including the "Before Deduction" preceding subtotal. |
| `data/template/account.fiscal.position-kr.csv` | 4 positions | `KR_FISCAL_POSITIONS` | **Ported**: sequences, auto-apply flags and country refs; the Overseas position has no country. |
| `data/template/account.depreciation.model-kr.csv` | 4 models | `KR_DEPRECIATION_MODELS` | **Ported**: method, years, period, progress factor. |
| `data/account.account.tag.csv` | 31 tags | `KR_TAGS`, `KR_TAG_NAMES` | **Ported**: 2 account tags and 29 tax tags, all KR; the 29 tax names are exactly those used by the tax repartition lines. |
| `data/res_country_data.xml` `address_format` | `data/res_country_data.xml:30` | `KR_ADDRESS_FORMAT`, `formatKrAddress` | **Ported, verified** through addon-base's `_display_address` port. |
| `data/res_country_data.xml` address form | `data/res_country_data.xml:3-27` | `KR_ADDRESS_VIEW_FIELDS` | **Out of scope** as a view; only the field order is recorded. |
| `data/general_tax_report.xml` | 2196 lines | `KR_GENERAL_VAT_REPORT` | **Ported** as structure: 3 columns, 118 lines, 195 expressions with parsed domain/aggregation/tax_tags references. |
| `data/simplified_tax_report.xml` | 1895 lines | `KR_SIMPLIFIED_VAT_REPORT` | **Ported** as structure: 4 columns, 105 lines, 154 expressions. |
| Report engine, rendering, export | `addons/account/models/account_report.py` | - | **Out of scope**: no engine consumes the structures; formula evaluation behavior is unknown. |
| `views/`, `demo/`, `i18n/` | - | - | **Out of scope**: views and demo data are not ported; ko_KR strings embedded in the CSVs/XML are kept, the `.po` translations are not. |
| Tax id / fiscal code validation | - | - | **Not applicable**: the addon defines no tax-id or fiscal-code check (no method, constraint or regex), so there is nothing to port. |
| Export/import routing | `data/template/account.fiscal.position-kr.csv`, `account.tax-kr.csv` | `KR_FISCAL_POSITIONS`, `KR_TAXES` | **Ported as data only**: the Overseas position has no country and the 0% / exempt taxes carry the export tags; the addon has no Python decision beyond that.

## VAT report structure

`KR_TAX_REPORTS` carries both reports as generated data (`lib/reports.json`,
typed by `lib/report.ts`). `sequence` reproduces Odoo's `auto_sequence`
counter (odoo/tools/convert.py:628, :662-666): one counter per file shared by
every record of a model with a sequence field, so the general report keeps its
explicit 5, its columns are 10/20/30 and its lines start at 40; the simplified
report keeps its explicit 10, its columns are 10-40 and its lines start at 50.
`foldability` reproduces `_compute_foldability`
(account_report.py:490-502) with no groupby: 138 lines are
`never_unfolded` (aggregation/external leaves), the rest
`always_unfolded`.

Every expression also records what its formula reads:

- **domain** (58): the parsed Odoo domain leaves. Only
  `move_id.l10n_kr_issuance_type` (36 scalar `=`, 15 `in` tuples) and
  `tax_tag_ids` (58 `in`) appear; all six move issuance values and all 29 KR
  tax tag names are covered. `krIssuanceTagDomain` rebuilds a box from typed
  criteria and is tested against three source boxes.
- **aggregation** (88): `line_code.expression_label` terms parsed with
  `_get_aggregation_terms_details` semantics (account_report.py:972-995), 277
  distinct terms; every term resolves to an existing line and label.
- **tax_tags** (4): the tag name and the sign of its leading `-`
  (account_account_tag.py:87-95); the two `[매출] 공급가액 - 면세` uses are
  negated.
- **external** (127): formula `sum` with subformula `editable;rounding=0`
  (account_report.py:606-611).
- **text** (72): literal strings such as `10/100`, `0/100` and `(가)`.

The report header keeps `root_report_id ref account.generic_tax_report` and
`country_id ref base.kr`, the tax_units multi-company filter,
`allow_foreign_vat`, `previous_return_period`, `only_tax_exigible` and the
simplified report's `active_fallback = False`.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-kr/tests`: the bundle counts,
each tax/tag/group/position/depreciation detail listed above, every template
default target, the issuance selections and decisions, the KR address
rendering, the report counts, sequences and foldability, the domain literal
round-trip, the domain builder, aggregation-term resolution and the engine
totals.

Unknown or not implemented:

- Applying the bundle or template defaults to database rows (no loader).
- The report engine, formula evaluation, rendering and export.
- `account.move` copy/reverse behavior for the e-Document number.
- `.po` translations and all views/demo data.
- Whether Odoo computes other tax fields at load time (e.g. `use_in_tax_closing`
  from the account type) beyond the explicit CSV values recorded here.

Evidence: `odoo-old/addons/l10n_kr/`, the Odoo model code cited per row, and
the tests under `packages/addon-l10n-kr/tests/`.
