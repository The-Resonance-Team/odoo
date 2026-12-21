# Mexico localization behavior

## Scope

`packages/addon-l10n-mx` ports the pure part of Odoo 20's `l10n_mx` addon
(odoo-old @67611077d3ee, `addons/l10n_mx`). The public entry point is
`packages/addon-l10n-mx/index.ts`; the implementation stays in `lib/` and the
one-off data generators in `generate/`.

The package declares **tier 4** in `.dependency-cruiser.cjs`: Odoo's
`l10n_mx` depends on `account` (tier 3), and the tier records that direction
even though this port currently imports no other package. The chart, tax and
report bundles are plain generated JSON.

Recordsets, ORM fields and writes, views, security, assets, translations and
the report engine are not ported. Every function cites the Odoo file and line
range it mirrors.

## Account tagging and credit notes

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.account.create` (MX extension) | `models/account_account.py:8-23` | `mxBalanceTagForAccount` | **Ported, verified** for the three accounts of `test_account_account.py`: asset -> debit tag, liability -> credit tag, off-balance -> no tag. Also covers a non-MX company, a company list containing MX, an account that already has a balance tag, and the missing-tag early return. The ORM write and the tag records stay in the caller. |
| `_get_internal_group` / `_compute_internal_group` | `addons/account/models/account_account.py:716-722` | `mxAccountInternalGroup` | **Ported, verified** for all 20 account types plus the empty type. Odoo assigns `account_type.split('_', 1)[0]`; the empty case is Odoo's False and null here. |
| `account.move.line._compute_account_id` (MX extension) | `models/account_move_line.py:8-17` | `mxRefundProductAccountId` | **Ported, verified** for the MX customer-credit-note product line and each failing condition (other country, other move type, payment-term line, no company account, id 0). `move_id.country_code` is `company_id.account_fiscal_country_id.code` (`account_move.py:338`), so the caller passes it. |
| `res.company.l10n_mx_income_return_discount_account_id`, `l10n_mx_income_re_invoicing_account_id` | `models/res_company.py:9-15` | - | **Out of scope**: field storage only. The return/discount id is an input of `mxRefundProductAccountId` and a default in the chart template. |
| `res.config.settings.l10n_mx_account_income_return_discount_id` | `models/res_config_settings.py:9-14` | - | **Out of scope**: related-field storage and the settings view. |

## Tax selections

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_mx_factor_type` selection and default | `models/account_tax.py:8-16` | `MX_TAX_FACTOR_TYPES`, `MX_DEFAULT_TAX_FACTOR_TYPE` | **Ported as data**, in Odoo order with default `Tasa`. |
| `l10n_mx_tax_type` selection | `models/account_tax.py:18-30` | `MX_SAT_TAX_TYPES` | **Ported as data**. |
| `_compute_l10n_mx_tax_type` | `models/account_tax.py:32-34` | `mxSatTaxType` | **Ported, verified**: `iva` for a Mexican country, null (Odoo False) otherwise. The field is stored but `readonly=False`, so it is a default the user may override; that writability is not modelled. |

## Chart template data and defaults

`lib/chart-bundle.json` is generated from the template CSVs, the tag CSV and
the UoM XML by `generate/chart-bundle.ts`, following `_parse_csv`
(`account/models/chart_template.py:1347-1400`): 324 account rows, 2 account
tags, 14 tax groups, 5 fiscal positions, 33 taxes with 138 repartition lines,
45 repartition tag names, 15 fiscal-position links, 7 original-tax
alternatives, 9 assets, 5 depreciation models and 3 service units of measure.
`lib/bundle.ts` types it and exports `MX_ACCOUNTS`, `MX_ACCOUNT_TAGS`,
`MX_TAX_GROUPS`, `MX_FISCAL_POSITIONS`, `MX_TAXES`, `MX_ASSETS`,
`MX_DEPRECIATION_MODELS`, `MX_UOMS`, `MX_COUNTS` and `MX_PROVENANCE`.

| Odoo 20 | Source | Rewrite | Status |
| --- | --- | --- | --- |
| `_get_mx_template_data` | `models/template_mx.py:10-12` | `mxChartTemplateDefaults().codeDigits` | **Ported as data** (`'9'`). |
| `_get_account_parent_xmlid` (mx branch) | `models/template_mx.py:15-26` | `MX_ACCOUNT_PARENT_XMLIDS`, `mxAccountParentXmlid` | **Ported, verified** for the five prefixes; other templates return null because Odoo's super() mapping is account base data outside this addon. |
| `_get_mx_res_company` | `models/template_mx.py:28-56` | `mxChartTemplateDefaults().company` | **Ported as data**: all 23 field values, pinned by the test. Odoo keys the map by `self.env.company.id`; the id is not part of the pure port. |
| `_get_mx_account_journal` | `models/template_mx.py:58-71` | `mxChartTemplateDefaults().journals` | **Ported as data** for `cbmx` and `cash`. |
| `_get_accounts_data_values` (MX branch) | `models/template_mx.py:73-89` | `mxCashDifferenceAccountDefaults` | **Ported, verified** for MX (two accounts) and non-MX (none). The parent xmlid comes from the same prefix mapping as Odoo's `_get_account_parent_id` (`chart_template.py:893-896`). |
| `_get_mx_account_account` | `models/template_mx.py:91-104` | `mxChartTemplateDefaults().accounts` | **Ported as data**: 10 account template overrides. |
| Template CSV/XML loading | `data/template/*.csv`, `data/account.account.tag.csv`, `data/l10n_mx_uom.xml` | `lib/chart-bundle.json` | **Ported as data**; creating or updating account, tax, tag, asset and UoM records is out of scope. |
| Chart defaults applied to records | `account/models/chart_template.py` | - | **Out of scope**: no loader writes these values to a database. |
| Data migrations | `migrations/2.1/post-migrate.py`, `2.2/end-migrate.py`, `2.4/post-migrate.py` | - | **Out of scope**: ORM data fixes (a tag swap on `cuenta102_02`, a forced chart reload and an account-type correction). They run once on upgrade, not at runtime. |
| Views and settings UI | `views/*.xml` | - | **Out of scope**: XML views only. |

The defaults are fail-closed: `mxChartTemplateDefaults` checks every xmlid
reference against the bundle and throws `MxPortError` code
`unknown_template_default_target` for a missing account, tax, journal or
country.

## DIOT report structure

`lib/diot-bundle.json` is generated from `data/account_report_diot.xml` by
`generate/diot-bundle.ts`: one `account.report` (`diot_report`), 25 columns,
one line and 36 expressions (31 `tax_tags` and 5 `domain`).
`MX_DIOT_REPORT` in `lib/diot.ts` types it; `mxDiotTagReferences` derives the
tag name and sign of each `tax_tags` formula, the way
`_get_tax_tags_domain` strips a leading `-` (`account_account_tag.py:87-95`).

| Area | Status |
| --- | --- |
| Report header, columns, line and expressions | **Ported as data**, counts and header pinned by `tests/diot.test.ts` |
| Tax tag references | **Ported**, verified for refunds, withholdings and standard tags |
| Report-only tags | **Ported as evidence**: 10 tag names the report reads are carried by no l10n_mx tax |
| Domain expressions | **Ported verbatim** as Odoo domain literals (5 expressions); they are not executable TypeScript and no engine evaluates them |
| Database rows, report engine, rendering, PDF/XLSX and UI | **Out of scope** |

DIOT is the only SAT report in `l10n_mx`: `data/` contains
`account_report_diot.xml` and no other `account.report` data. The SAT
monthly/annual reports are not part of this addon, so they are **not ported**
and no parity is claimed.

## Items named by the task but absent from the reference

| Area | Status | Evidence |
| --- | --- | --- |
| RFC validation and check digit | **Out of scope / Gap**: `l10n_mx` has no RFC validator. Base only declares `MX_RFC` metadata (placeholder `GODE561231GR8`, no `validation_function`, `odoo/tools/partner_identifiers.py`); the CFDI/RFC constraints live in `l10n_mx_edi`, which is not in the pinned source. The placeholder and the MX country constants are carried in `lib/mexico.ts`; no check-digit algorithm is invented. |
| Partner/company country helpers | **Ported (partial)**: `isMexicoCountryCode`, `MX_COUNTRY_CODE`, `MX_COUNTRY_XMLID` and `MX_CHART_TEMPLATE_CODE`. There is no partner country method in `l10n_mx` beyond the base identifier metadata. |
| CFDI decisions | **Out of scope**: no CFDI code in `l10n_mx`; only the `l10n_mx_factor_type` help text mentions CFDI 4.0. The CFDI module (`l10n_mx_edi`) is absent. |
| Domain/context builders | **Not present**: `l10n_mx` defines no domains or record contexts. The DIOT domain expressions are carried verbatim with the report structure. |

## Verified versus unknown

Verified by `packages/addon-l10n-mx/tests/`: the three balance-tag cases of
`test_account_account.py`, the internal-group mapping for every account type,
every condition of the credit-note account override, the tax selections and
compute, every chart-template default with its reference closure, the
fail-closed missing-target cases, all bundle counts and cross-references, and
the DIOT counts, header, engines and tag references.

Unknown or not implemented:

- ORM fields, compute/store wiring, constraints, access rules, company
  context and the translation machinery (the `.po` files are not carried;
  template CSV translations are data, and the cash-difference names use the
  English msgid).
- Applying the chart defaults to account, tax, journal, asset and company
  records; the full chart is data, not a posting-ready chart.
- The DIOT report engine, evaluation, renderers and exports.
- RFC check digit and CFDI behavior, which Odoo keeps outside this addon.

Evidence: `odoo-old/addons/l10n_mx/{models,data,tests}`,
`odoo-old/addons/account/models/{account_account,account_move,chart_template}.py`,
`odoo-old/odoo/tools/partner_identifiers.py` and the tests under
`packages/addon-l10n-mx/tests/`.
