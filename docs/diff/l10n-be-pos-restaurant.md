# Belgian POS restaurant localization behavior

`packages/addon-l10n-be-pos-restaurant` ports the pure part of Odoo 20's
`l10n_be_pos_restaurant`, whose Python is two small model extensions:
`pos.config` (`_create_takeaway_fiscal_position`, `_load_bar_demo_data`,
`load_onboarding_restaurant_scenario`) and `account.chart.template`
(`_get_be_pos_restaurant_account_tax`), plus one tax CSV row. The public entry
point is `packages/addon-l10n-be-pos-restaurant/index.ts`; the modules under
`lib/` stay private. ORM calls are replaced by plain values: the caller passes
the refs and records it has, and gets back the decisions Odoo would take.
Recordsets, fields, record rules, data loading, assets and translations are not
ported, so no database or endpoint behavior is claimed.

This addon carries no receipt/layout, rounding or POS field-mapping code of its
own; those live in `pos_restaurant` and `l10n_be` and are outside this port.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosConfig._create_takeaway_fiscal_position` | `l10n_be_pos_restaurant/models/pos_config.py:7-40` | `beTakeoutFiscalPositionPlan` | **Ported, verified** for all three taxes present or any one missing, an existing or missing fiscal position, an existing or missing takeaway tax, preset targets present/missing/duplicated, root-company fallback and the 12-before-21 original-tax order. The `config` argument is never read by Odoo, so the port takes none. Creating the records, `_update_xmlids` and `presets.write` stay with the caller. |
| `ChartTemplate.ref` and `company_xmlid` | `account/models/chart_template.py:1267-1277` | `chartTemplateRef`, `companyXmlid`, `recordRef` | **Ported, verified** for the company-suffixed first lookup, the root-company fallback, tolerant and raising misses, dotted xmlids and bare xmlids. The ref map stands in for `env.ref`; the raising message is Odoo's `External ID not found in the system: <xmlid>` (`base/models/ir_model.py:2368`). |
| `pos.config._get_suffixed_ref_name` | `point_of_sale/models/pos_config.py:1422-1427` | `suffixedRefName` | **Ported, verified** for the main company, another company and a missing `base.main_company`. |
| `PosConfig._load_bar_demo_data` (Belgian branch) | `l10n_be_pos_restaurant/models/pos_config.py:42-51` | `beBarDemoTaxPlan` | **Ported, verified** for a Belgian and non-Belgian chart, a missing cocktails category, a missing alcohol tax (raises like `ChartTemplate.ref`), multi-category products and root-company fallback. The `super()` conversion of the bar categories/demo data (`pos_restaurant/models/pos_config.py:84-96`) stays with the loader; `product.template` `_order` is not modelled. |
| `PosConfig.load_onboarding_restaurant_scenario` (Belgian branch) | `l10n_be_pos_restaurant/models/pos_config.py:53-60` | `beRestaurantOnboardingPlan` | **Ported, verified** for the plain and suffixed config ref, a missing config, a non-Belgian chart and delegation to the takeout plan. The `super()` onboarding (`pos_restaurant/models/pos_config.py:98-135`) stays with the loader. |
| `AccountChartTemplate._get_be_pos_restaurant_account_tax` | `l10n_be_pos_restaurant/models/template_be.py:9-17` | `bePosRestaurantAccountTax` | **Ported, verified**: existing-name filtering, keeping a different name, dereferencing before filtering (a filtered tax with a missing tag still raises) and a tax without a base name (Odoo KeyErrors; the port raises `missing_tax_name`). The company-tree search and translated names are the caller's. |
| `_parse_csv` (account.tax) | `account/models/chart_template.py:1346-1400` | `parseTemplateCsv` | **Ported, verified** on the addon's four CSV rows plus repeated ids, new id rows, empty/unknown cells, `@` translations, literal evaluation of boolean/integer/float cells, char stripping and continuation-row commands. Reading the file and merging parent templates are the caller's; an orphan continuation row raises instead of Odoo's NameError. |
| `_get_tag_mapper` | `account/models/chart_template.py:1287-1335` | `createTagMapper` | **Ported, verified** for normalized names, whitespace collapsing, duplicate preservation, module-xmlid pass-through, a dotted name with an unknown module, a missing tag raising, and `ignore_missing_tags` skipping and reporting. The tag search (taxes applicability, country, `active_test=False`, `lang='en_US'`) is the caller's; the RedirectWarning UI is replaced by `BePosRestaurantError('missing_tax_tag')`. |
| `_deref_account_tags` | `account/models/chart_template.py:1337-1344` | `derefAccountTags` | **Ported, verified** for the three repartition fields, `\|\|` splitting, non-create commands, non-string tags and input immutability. Odoo mutates in place; the port returns new values. |
| Tax CSV data | `l10n_be_pos_restaurant/data/template/account.tax-be.csv:1-5` | test fixture in `tests/fixtures/tax-csv.ts` | **Out of scope** as deployment data: the row is transcribed in tests to verify the parser, not shipped. Its ORM loading, translations and the 21% alcohol/luxury tax record are the loader's. |
| Assets, views, i18n, manifest | the addon has no assets/views; `i18n/*.po` and `__manifest__.py` | none | **Out of scope**: translations and module metadata. |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-be-pos-restaurant/tests/`:
the takeout plan branches, the ref resolution order, the bar and onboarding
gates, the full parse of the addon's tax row, and the tag dereference and
name filter.

Unknown or not implemented:

- The ORM `create`, `copy`, `write` and `_update_xmlids` calls and the records
  they return; the plan names the records and their xmlids instead.
- Record rules, multi-company context beyond the passed ref map, and
  translated field values: names are whatever the caller supplies for the
  current language.
- `tax_6.copy` copies the whole tax (repartition lines, tags, accounts,
  children); the plan carries only the three overridden values (name,
  fiscal position, original taxes).
- `product.template.search` `_order` and the full domain engine; the port
  filters on `pos_categ_ids` membership only, in the caller's order.
- The `super()` onboarding and bar demo conversions, floors, sessions,
  journals, payment methods and preset creation.
- `_load_data` after the template method: comma-split many2many strings,
  translation extraction, xmlid dereference, delay and record creation.
- `ast.literal_eval` forms beyond booleans and decimal numbers (quoted
  strings, `None`, containers, numeric underscores); the port raises
  `invalid_csv_literal` for anything else.
- `i18n/*.po` translations, manifest metadata (`depends`, `auto_install`) and
  the POS/restaurant UI behavior.

Evidence: `odoo-old/addons/l10n_be_pos_restaurant/models/pos_config.py`,
`odoo-old/addons/l10n_be_pos_restaurant/models/template_be.py`,
`odoo-old/addons/l10n_be_pos_restaurant/data/template/account.tax-be.csv`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/point_of_sale/models/pos_config.py`,
`odoo-old/addons/pos_restaurant/models/pos_config.py` and the tests under
`packages/addon-l10n-be-pos-restaurant/tests/`.
