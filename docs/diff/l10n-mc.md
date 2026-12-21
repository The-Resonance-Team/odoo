# Monaco localization

## Scope

Odoo 20 `l10n_mc` at the pin has no Python models or data of its own. Its
whole tree (`odoo-old/addons/l10n_mc/`) is `__init__.py` (the license header
only), `__manifest__.py` and `i18n/`. Monaco's chart is registered by its
dependency `l10n_fr_account`: `models/template_mc.py` declares the `mc`
chart template as a child of the French company plan `fr_comp` and
redirects tax-tag dereferencing to `fr_comp`.

This slice creates `packages/addon-l10n-mc` with one root entry point,
`packages/addon-l10n-mc/index.ts`. It ports the pure Monaco-specific
decisions: the manifest fields that select and install the localization
(`L10N_MC_MODULE`) and the two chart-template decisions
(`mcChartTemplateData`, `mcDerefAccountTagsTemplate`). It does not access a
database, load a chart, or port tax data, views or reports.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

## Method mapping

Status is per item, not general parity. "Verified" means the listed behavior
is checked against the Odoo source by the rewrite tests.

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_mc_template_data` (`@template('mc')`) | `l10n_fr_account/models/template_mc.py:9-15` | `mcChartTemplateData` | **Ported, verified**: returns `code_digits '6'` and `parent 'fr_comp'`. `tests/template.test.ts` pins both values, the parent constant, and a fresh object per call. The parent merge itself (`_get_chart_template_data`, `account/models/chart_template.py:855-886`) is not reimplemented. |
| `_deref_account_tags` template-code rewrite | `l10n_fr_account/models/template_mc.py:17-21` | `mcDerefAccountTagsTemplate` | **Ported, verified** for `mc` -> `fr_comp` and unchanged pass-through of other codes (the `super()` call on line 21). The rewrite keeps the code, not the mutation of `tax_data`. |
| `_deref_account_tags` tag mapping / `_get_tag_mapper` | `account/models/chart_template.py:1287-1335`, `:1337-1344` | none | **Gap**: maps tax repartition-line tag names to `account.account.tag` ids read from a database. Needs loaded tag rows; no pure equivalent is claimed. |
| manifest | `l10n_mc/__manifest__.py:3-18` | `L10N_MC_MODULE` | **Ported** as data: `name`, `countries`, `depends`, `auto_install`, `category` and `license`. Odoo stores `countries ['mc']`; the rewrite uses uppercase ISO codes, so it is `['MC']`. The module registry, dependency resolution and auto-install execution are not ported. |
| `__init__.py` | `l10n_mc/__init__.py` | none | **Out of scope**: license header only, no code. |
| translations | `l10n_mc/i18n/fr.po`, `l10n_mc/i18n/l10n_mc.pot` | none | **Out of scope**: i18n data (the French short description and module description); no behavior. |
| French company chart data (accounts, taxes, groups, fiscal positions, tax report) | `l10n_fr_account/data/template/`, `l10n_fr_account/data/tax_report_data.xml` | none | **Out of scope for this package**: the parent chart belongs to the French localization, which has no package in this rewrite. The Monaco-specific rows inside it (the `Domestic - Monaco` fiscal position and tax-report line 18, VAT on transactions to Monaco) are France chart data, not `l10n_mc` code. |

## Dependency observations

These Odoo base/account facts concern Monaco but are not `l10n_mc` behavior, so
they are recorded rather than ported:

- `res.country` record `base.mc`: name Monaco, currency EUR, phone code 377
  (`odoo/addons/base/data/res_country_data.xml:940-945`).
- Monaco's VAT identifier placeholder is a French number,
  `'mc': 'FR53000004605'` (`odoo/addons/base/models/res_partner.py:101`).
- Monaco's IBAN format `MCkk BBBB BSSS SSCC CCCC CCCC CKK`
  (`odoo/tools/bank_account_number.py:164`).
- `base.mc` is a member of the `account.europe_vat` country group
  (`account/data/res_country_group.xml:13`).

## Verified versus unknown

**Verified** by `packages/addon-l10n-mc/tests/` (9 tests, 17 expects): the
exact `mc` template data, the `fr_comp` parent and tag namespace, pass-through
of other template codes, and every ported manifest field including
`auto_install` being a subset of `depends`.

**Unknown** or not implemented:

- The tax-tag mapping and any chart loading: no `fr_comp` chart, tag rows or
  fiscal positions exist in the rewrite.
- Whether a full French/Monaco chart would load in the rewrite; there is no
  `addon-l10n-fr` package.
- Module-registry effects of the manifest (auto-install, country-based
  localization selection) and the translations.

## Evidence

- `odoo-old/addons/l10n_mc/__manifest__.py`, `__init__.py`, `i18n/`
- `odoo-old/addons/l10n_fr_account/models/template_mc.py`
- `odoo-old/addons/account/models/chart_template.py`
- `packages/addon-l10n-mc/index.ts`, `lib/template.ts`, `lib/module.ts`
- `packages/addon-l10n-mc/tests/template.test.ts`,
  `packages/addon-l10n-mc/tests/module.test.ts`
