# Malaysia localization behavior

`packages/addon-l10n-my` ports the pure, database-free behavior of Odoo 20's
`l10n_my` addon at commit `67611077d3ee`. The public entry point is
`packages/addon-l10n-my/index.ts`; every implementation file under `lib/` is
private. Chart and tax CSV data is carried as generated data in
`lib/bundle.json`, typed by `lib/bundle.ts`; the SST-02 report XML is carried
as `lib/report.json`, typed by `lib/report.ts`.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior by the package tests.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner._compute_is_company` override | `l10n_my/models/res_partner.py:7-11` | `myComputeIsCompany` | **Ported, verified** for both Odoo test partners (`IG115002000` → individual, `C20880050010` → company), lowercase `ig`, a non-MY country, an existing individual and a null Tax ID. The base compute it overrides (`odoo/addons/base/models/res_partner.py:951-960`) is `addon-base` behavior and is an input, not re-ported. |
| `_get_my_template_data` | `l10n_my/models/template_my.py:9-13` | `myChartTemplateDefaults().codeDigits` | **Ported** (`'6'`). |
| `_get_my_res_company` | `template_my.py:15-44` | `myChartTemplateDefaults().company` | **Ported as data**: all 23 defaults with Prisma field names. `deferredExpenseAccountId` and `deferredRevenueAccountId` have no column in the pinned schema (the values are still recorded). |
| `_get_my_account_journal` | `template_my.py:45-51` | `myChartTemplateDefaults().journals.bank` | **Ported as data** (bank default account `l10n_my_210100`). |
| `_get_account_parent_xmlid` | `template_my.py:53-60` | `myAccountParentXmlid` | **Ported, verified**: the three prefixes `21010`/`21020`/`21070` → `l10n_my_210000`; another MY prefix → no parent; another template → `super` (the caller `_get_account_parent_id` is `addons/account/models/chart_template.py:889-896`). |
| `_get_my_account_account` | `template_my.py:62-80` | `myChartTemplateDefaults().accounts` | **Ported as data**: all 15 account entries. `assetDepreciationAccountId` and `assetExpenseAccountId` have no column in the pinned schema (`account_asset` is not ported); `accountStockVariationId` exists. |
| `product.template.l10n_my_tax_classification_code` | `models/product_template.py:7-10`, `views/product_template_view.xml` | none | **Out of scope**: an ORM field and a view; it has no pure decision of its own. |
| Migration 1.1 | `migrations/1.1/end-migrate_update_taxes.py:5-9` | `companiesToReloadMyTaxes` | **Partially ported**: the `chart_template = 'my'` filter and `parent_path` ordering. `try_loading` (the actual reload) is ORM work and is out of scope. |
| Chart template data | `data/template/*.csv` | `MY_ACCOUNTS`, `MY_TAXES`, `MY_TAX_GROUPS`, `MY_FISCAL_POSITIONS`, `MY_DEPRECIATION_MODELS` | **Ported as data**; loading the rows is out of scope. |
| Account tags | `data/account.account.tag.csv` | `MY_ACCOUNT_TAGS` | **Ported as data**. |
| SST-02 tax report | `data/account_tax_report_data.xml` | `MY_TAX_REPORTS`, `myReport*` helpers | **Ported as structure**; evaluation, rendering and export are not built. |
| Demo company | `demo/demo_company.xml` | none | **Out of scope** (demo data loading). |
| Views | `views/product_template_view.xml` | none | **Out of scope**. |
| Translations | `i18n/` | none | **Out of scope**; `ms_MY` names present in the report XML are kept, the bundle CSVs carry no translations. |
| Tax ID / fiscal code validation | none | none | **Not applicable**: `l10n_my` defines no Tax ID validator; the only fiscal-code decision is the `IG` prefix classification in `myComputeIsCompany`. |
| Export decisions, domain/context builders | none | none | **Not applicable**: the addon has no export code and no domain or context builder. |

## Chart and tax bundle

`lib/bundle.json` is generated once from the pinned CSVs by
`generate/bundle.ts` (the generator asserts the counts and every cross
reference). It contains:

| Data | Count |
| --- | --- |
| `account.account` rows | 239 |
| `account.tax` rows | 35 (32 percent + 3 code) |
| Repartition lines | 140 |
| Distinct tax tag names | 38 |
| `account.tax.group` rows | 10 |
| `account.fiscal.position` rows | 5 |
| `account.depreciation.model` rows | 6 |
| `account.account.tag` rows | 7 |

`myChartTemplateDefaults` fails closed: a default that references an account,
tax or country absent from the bundle throws `MyDataError` with code
`unknown_template_default_target` instead of returning a dangling reference.
Every target of the pinned data resolves.

Tax tags are the raw CSV names (for example `SST02_11A_C`); account tag ids
are the raw template ids, which Odoo prefixes with `l10n_my` at load time
(`account_tag_oci` is written `l10n_my.account_tag_oci` inside the account
CSV). Fiscal positions define no sequence and no `vat_required` in this CSV,
so the bundle records neither.

## SST-02 report structure

`lib/report.json` is generated once from `account_tax_report_data.xml` by
`generate/report.ts`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 2 | Report header (name en/ms, country ref, root report ref, foreign VAT, availability, sequence) |
| `account.report.column` | 6 | `columns` (name en/ms, expression label, figure type) |
| `account.report.line` | 43 | `lines` (code, name en/ms, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 47 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets sequence once (the second report is `2`); everything else takes
Odoo's XML-loader `auto_sequence` counter, one counter shared across all four
models in document order, so the 98 records have 98 distinct sequences
between 2 and 970. Foldability is `_compute_foldability` for this data (no
groupby): a line with children is `always_unfolded`, an external or
aggregation expression makes it `never_unfolded`, otherwise
`always_unfolded`.

The report reads 35 distinct tax tag names and 17 aggregation terms (16
distinct line codes, `SST02_SAD` is read twice by its own formula). Every tax
tag read by a formula exists in the MY tax bundle, every aggregation term
resolves to a report line, and three bundle tags (`SST02_8`, `SST02_9`,
`SST02_10`) are not read by any report formula.

### Status

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows / report loader | **Not built** (out of scope) |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML | **Unknown**: left at the Odoo default, no parity claimed |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-my/tests/`: the partner
classification vectors, every chart-template default value, the account
parent prefix mapping, bundle counts and cross references, and the report
counts, sequences, foldability and references.

Unknown or not implemented:

- ORM recordsets, field storage, compute/store wiring, access rules and the
  company-by-company application order of the chart template (Odoo writes
  company defaults in a delayed second pass).
- Chart-data loading, tax computation (including the `amount_type=code`
  formulas, which belong to `account_tax_python`), asset depreciation.
- Report evaluation, rendering, exports and the report UI.
- `ms_MY` translations of the chart and tax bundle, and the i18n files.
- `product.template`'s Customs Tariff / Service Type Code field and its view.

Evidence: `odoo-old/addons/l10n_my/` at commit `67611077d3ee` (models,
data, demo, views, tests, migrations), `odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/odoo/tools/convert.py`, and the generators, tests and generated data
under `packages/addon-l10n-my/`.
