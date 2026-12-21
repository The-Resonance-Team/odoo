# Guyana localization

## Scope

Odoo 20 `l10n_gf` (Guyana - Accounting) is a metadata addon. At the pin its
whole tree is `__init__.py` (empty), `__manifest__.py` and `i18n/`: it defines
no model, field, method or data file of its own. Its manifest declares country
`gf`, depends on `l10n_fr_account` and `account`, and auto-installs with
`account`. The chart it activates is Odoo's `gf` chart template, implemented
by the dependency `l10n_fr_account` in `models/template_gf.py`: Guyana reuses
the French company chart (`fr_comp`) with six code digits and dereferences tax
tags against the `fr_comp` template.

The rewrite lives in `packages/addon-l10n-gf`: one root entry point,
`index.ts`, with `lib/manifest.ts` (the manifest descriptor) and
`lib/template.ts` (the two `gf` template decisions) private. Tests import only
the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; line numbers are that checkout's. "Ported" means the pure value
or decision is in `addon-l10n-gf` and unit-tested; it does not mean the ORM
loading, the chart data or the translation around it is ported.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| module metadata (`name`, `icon`, `countries`, `author`, `category`, `description`, `depends`, `auto_install`, `license`) | `l10n_gf/__manifest__.py:1-16` | `L10N_GF_MANIFEST`, `L10N_GF_MODULE`, `GF_COUNTRY_CODE` | **Ported**: every value transcribed, including the description's leading and trailing newlines and `auto_install` as a list. Evidence `tests/manifest.test.ts`. |
| `__init__.py` | `l10n_gf/__init__.py` | none | **Out of scope**: the file is empty. |
| translations | `l10n_gf/i18n/fr.po`, `l10n_gf.pot` | none | **Out of scope**: i18n. The French short description is "Guyana - Comptabilité"; no translated string is ported. |
| `_get_gf_template_data` | `l10n_fr_account/models/template_gf.py:8-13` | `GF_CHART_TEMPLATE_DATA`, `gfChartTemplateData` | **Ported**: `code_digits` is the string `'6'` (not an int) and `parent` is `fr_comp`. Evidence `tests/template.test.ts`. |
| `_deref_account_tags` | `l10n_fr_account/models/template_gf.py:15-18` | `gfAccountTagTemplateCode` | **Ported** as the template-code decision: `gf` becomes `fr_comp`, every other code is unchanged before `super()` (`account/models/chart_template.py:1337-1344`). Mapping tag names to `account.account.tag` records needs the chart's tag data and is not modelled. |
| `fr_comp` and `fr` template data | `l10n_fr_account/models/template_fr_comp.py:8-15`, `template_fr.py:9-15` | none | **Gap**: the parent chain `gf -> fr_comp -> fr` and the French company/journal defaults are not ported. No `addon-l10n-fr` package exists in this repo. |
| French chart data (accounts, taxes, tax groups, fiscal positions) | `l10n_fr_account/data/template/*.csv`, `data/account_data.xml` | none | **Gap**: not ported. The Guyana row among it is the inactive fiscal position "Domestic - Guyana" with country `base.gf` (`account.fiscal.position-fr.csv:4`). |
| tax report structure | `l10n_fr_account/data/tax_report_data.xml` | none | **Out of scope** for this addon: it is the French chart's report and reports are not ported. |
| company/partner country helpers | `l10n_fr/models/res_company.py:12-31`, `models/res_partner.py:12-17` | none | **Gap**: `_get_france_country_codes` (which contains `GF`), `is_france_country` and `l10n_fr_is_french` belong to `l10n_fr`, not `l10n_gf`; no package ports them. |
| SIRET/SIREN and VAT/SIREN helpers | `l10n_fr_account/models/res_partner.py:7-35`, `l10n_fr/models/res_partner.py:6-23` | none | **Gap**: French identifier storage and validation belong to the French localizations and are not ported. |
| FEC export decisions | `l10n_fr_account/wizard/account_fr_fec_export_wizard.py` | none | **Out of scope**: a report/export wizard, not pure chart behavior. Its DOM-TOM exclusion is documented in the file's `_get_company_legal_data`. |
| views and invoice report | `l10n_fr_account/views/`, `wizard/account_fr_fec_export_wizard_view.xml` | none | **Out of scope**. |
| chart template country fallback (`gf -> fr`) | `account/models/chart_template.py:38-54` | none | **Gap**: the fallback map is account core behavior; `addon-account` does not port the chart template mapping. |

## Verified versus unknown

**Verified** by `packages/addon-l10n-gf/tests/` (9 tests in two files, 24
expects): the manifest descriptor and the two `gf` template decisions.

**Unknown**:

- Whether the full `gf` chart loads in the rewrite: there is no chart loader and
  no French chart data, so no loading behavior is claimed.
- The `_deref_account_tags` mapping result: it depends on the French chart's tax
  tag records, which are not ported.
- Any other `fr_comp`/`fr` template data merged into `gf`.

## Intentional differences

- Odoo's template dict uses snake_case keys; the port returns `codeDigits` and
  `parent`. The doc comment names the Odoo key.
- `gfChartTemplateData()` returns a mutable copy on each call, like the Python
  dict, while the exported constant is frozen.
- No ORM recordsets, no translated strings and no company context are modelled.

## Evidence

- `odoo-old/addons/l10n_gf/__manifest__.py`, `__init__.py`, `i18n/`
- `odoo-old/addons/l10n_fr_account/models/template_gf.py`,
  `template_fr_comp.py`, `template_fr.py`, `models/res_partner.py`,
  `data/template/account.fiscal.position-fr.csv`
- `odoo-old/addons/l10n_fr/models/res_company.py`, `models/res_partner.py`
- `odoo-old/addons/account/models/chart_template.py`
- `packages/addon-l10n-gf/tests/manifest.test.ts`,
  `packages/addon-l10n-gf/tests/template.test.ts`