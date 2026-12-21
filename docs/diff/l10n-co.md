# Colombia localization behavior

`packages/addon-l10n-co` ports the pure parts of Odoo 20's `l10n_co`
addon at commit 67611077d3ee. The public entry point is
`packages/addon-l10n-co/index.ts`; `lib/dian.ts`, `lib/template-defaults.ts`
and `lib/bundle.ts` stay private. The bundle is generated deployment data
from the addon's CSV templates. ORM loading is not ported, so no database or
endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's logic; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CO_DIAN_CODES`, `CO_NIT_DIAN_CODE`, `CO_FOREIGN_VAT_DIAN_CODE`, `CO_FOREIGN_ID_DIAN_CODE` | `l10n_co/tools/partner_identifiers.py:6-20` | `CO_DIAN_CODES`, `CO_NIT_DIAN_CODE`, `CO_FOREIGN_VAT_DIAN_CODE`, `CO_FOREIGN_ID_DIAN_CODE` | **Ported, verified**: all nine key/code pairs are pinned; the three fallback codes are pinned as 31/50/42. |
| `CO_ADDITIONAL_IDENTIFIERS_METADATA` | `l10n_co/tools/partner_identifiers.py:22-70` | `CO_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported, verified**: eight keys, each with category CN and countries CO; labels and helps keep the `en_US` source and the `es_419` translation from `l10n_co/i18n/es_419.po`. |
| `_get_all_additional_identifiers_metadata` | `l10n_co/models/res_partner.py:52-54` | `coAdditionalIdentifiersMetadata` | **Ported, verified**: `{**super(), **CO}` merge order, so a CO entry wins on a collision and base-only entries survive. |
| `_compute_l10n_co_dian_id` | `l10n_co/models/res_partner.py:31-50` | `coDianIdentification` | **Ported, verified** by a 16-case matrix: every `CO_DIAN_CODES` key, CO TIN/VAT (31), foreign TIN (50), a non-TIN category (42), no category (42), no identifier (null) and a known key with odd metadata (the key mapping wins). A `toString` key is treated like a missing dict entry, not like an inherited object property. The stored compute fields and their `@api.depends` wiring are not ported. |
| `_get_portal_additional_identifiers_whitelist` | `l10n_co/models/res_partner.py:56-63` | `coPortalAdditionalIdentifiersWhitelist` | **Ported, verified** for the empty base, a non-CO company, a CO company without a country, a CO company with a non-CO country, a CO company with CO and a pre-populated base set. Odoo mutates and returns the set from `super()`; the rewrite takes the base set and returns a new set, leaving the argument untouched (account's base implementation returns an empty set, `account/models/partner.py:840-846`). |
| `_get_co_template_data` | `l10n_co/models/template_co.py:9-13` | `coChartTemplateDefaults().codeDigits` | **Ported, verified**: `'0'`; CO account codes are full PUC codes. |
| `_get_co_res_company` | `l10n_co/models/template_co.py:15-45` | `coChartTemplateDefaults().company` | **Ported as data, verified**: all 25 fields pinned with their literal or xmlid target. Keys are Prisma field names of CompanyAccount or the owning sidecar (`downpaymentAccountId` sale, `withholdingTaxBaseAccountId` withholding tax, the two production WIP fields stock). `deferredExpenseAccountId`/`deferredRevenueAccountId` have no column in the pinned schema. Applying the mapping to rows is not ported. |
| `_get_co_account_account` | `l10n_co/models/template_co.py:47-62` | `coChartTemplateDefaults().accounts` | **Ported as data, verified**: nine accounts and their stock/depreciation/expense targets pinned. Applying the mapping to rows is not ported. |
| Chart template CSVs | `l10n_co/data/template/account.account-co.csv`, `account.tax-co.csv`, `account.tax.group-co.csv`, `account.depreciation.model-co.csv` | `CO_ACCOUNTS`, `CO_TAXES`, `CO_TAX_GROUPS`, `CO_DEPRECIATION_MODELS` | **Ported as data, verified**: 801 accounts, 71 taxes, 45 tax groups and 5 depreciation models; all references resolve inside the bundle. Exact CSV decimal text is kept. Odoo model defaults for absent cells (amount 0.0, amount_type percent, active true, factor 100, reconcile false) are documented, not materialized. |
| NIT/VAT validation | not in `l10n_co`: base `res.partner._check_vat_number` (`odoo/addons/base/models/res_partner.py:1509-1512`) uses stdnum's `co.vat`; formatting is `format_vat_co` (`:2403-2409`) | - | **Out of scope**: base-addon behavior, not this localization. The addon itself validates no NIT. |
| Tax report structure | `l10n_co/data/account_chart_template_data.xml:3` is a single menuitem; the addon ships no `account.report` data | - | **Out of scope**: there is no report structure to port. |
| E-invoice export decisions | none in `l10n_co`; `l10n_co_pos/models/pos_order.py:9-14` only sets `l10n_co_edi_description_code_credit` when `l10n_co_edi` is installed, and that module is not in the pinned tree | - | **Out of scope**. |
| Domain/context builders | none in the addon | - | **Out of scope**. |
| ORM loading, views, demo data, translations, migration | `account.chart.template.try_loading`, `demo/demo_company.xml`, `i18n/`, `migrations/1.0/end-migrate_update_taxes.py` | - | **Out of scope**: data loading and migration are ORM work. |

## What the bundle represents

| Source records | Count | Bundle representation |
| --- | --- | --- |
| `account.account` | 801 | `accounts`: xmlid, en_US/es_419 name and description, code, account type, reconcile, active, parent, tax ids, depreciation model |
| `account.tax` | 71 (65 percent + 6 group) | `taxes`: xmlid, names, amount text, amount type, tax use, group, sequence, active, price-include override, children and 262 repartition lines (type, document type, factor, account) |
| `account.tax.group` | 45 | `taxGroups`: xmlid, name, country code (all CO) |
| `account.depreciation.model` | 5 | `depreciationModels`: method, number, period, progress factor |

The tax CSV has no `tag_ids` column, so the bundle carries no tax tag, and
`fiscal_position_ids`/`original_tax_ids` are empty on every row. The six group
taxes have no template repartition lines; Odoo adds four default lines when it
loads them (`account/models/chart_template.py:1347-1400`).

## Verified versus unknown

Verified by `packages/addon-l10n-co/tests/bundle.test.ts`,
`tests/dian.test.ts` and `tests/template-defaults.test.ts`: the counts and
reference closure above, the DIAN decision matrix, the metadata merge, the
portal whitelist, every chart-template default, and the fail-closed error for a
missing account, tax or country target.

Unknown or not implemented:

- Applying the bundle or the template mapping to database rows (the loader,
  company sidecars, journals, account defaults outside the bundle).
- Runtime tax computation on these 71 taxes, and the four default repartition
  lines Odoo adds for group taxes.
- Parent-template data: `co` declares no parent in `template_co.py`.
- Translations other than the CSV `@es` values and the `es_419.po` strings
  carried with the identifier metadata.

## Evidence

`odoo-old/addons/l10n_co` (models, tools and data/template) at commit
67611077d3ee, `odoo/tools/partner_identifiers.py`,
`odoo/addons/base/models/res_partner.py`,
`account/models/chart_template.py`, and the tests under
`packages/addon-l10n-co/tests/`. The bundle is reproducible with
`bun run packages/addon-l10n-co/generate/bundle.ts` against the pinned
checkout (`ODOO_OLD` overrides its location).
