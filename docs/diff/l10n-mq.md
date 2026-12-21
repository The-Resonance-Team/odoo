# Martinique localization behavior

`packages/addon-l10n-mq` ports the pure behavior of Odoo 20's `l10n_mq`.
The pinned addon (`odoo-old/addons/l10n_mq`) contains only
`__manifest__.py`, an empty `__init__.py` and `i18n/`: no Python models, data
XML, views or reports. Its behavior is therefore what it activates: the `mq`
chart template declared in its `l10n_fr_account` dependency, plus the
France/DOM-TOM country decisions that read Martinique's `res.country` data.
The public entry point is `packages/addon-l10n-mq/index.ts`; `lib/` stays
private.

Status is per method, not general parity. "Ported, verified" means the listed
cases are checked against the Odoo method's output; "Gap" means the pure part
is ported but a dependency of it is not; "Out of scope" means the work belongs
to the ORM, the database or another addon.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| manifest declaration | `l10n_mq/__manifest__.py:1-16` | `MQ_MODULE_MANIFEST` | **Ported as data** (name, countries, depends, auto_install, category, license). The module loader's `auto_install` behavior is out of scope. |
| `_get_mq_template_data` | `l10n_fr_account/models/template_mq.py:8-13` | `mqChartTemplateData` | **Ported, verified**: exactly `{code_digits: '6', parent: 'fr_comp'}`. |
| `_get_parent_template` (mq) | `account/models/chart_template.py:1279-1285` | `parentTemplateChain`, `mqParentTemplateChain` | **Ported, verified**: `['mq', 'fr_comp', 'fr']`, the chain the loader merges in order (`chart_template.py:855-885`). |
| `_deref_account_tags` (mq rewrite) | `l10n_fr_account/models/template_mq.py:15-18` | `accountTagTemplateCode` | **Ported** for the code rewrite (`mq` -> `fr_comp`, every other code unchanged). The tag lookup itself is a **Gap**: it searches `account.account.tag` records by country (see below). |
| account-code padding (`code_digits`) | `account/models/chart_template.py:548-553`, `:461-462` | `padTemplateAccountCode` | **Ported, verified**: active codes are left-aligned and zero-filled to 6, inactive codes are untouched. |
| inherited `account_fiscal_country_id` | `l10n_fr_account/models/template_fr_comp.py:17-21`, `template_fr.py:17-21` | `mqFiscalCountry` | **Ported as the effective value** (`base.fr` / `FR`): the `mq` template sets no company data, both French parents set France. The rest of the French company defaults are out of scope. |
| `_compute_is_france_country` | `l10n_fr/models/res_company.py:18-20` | `isFranceCountry` | **Ported, verified**. |
| `_get_france_country_codes` | `l10n_fr/models/res_company.py:23-26` | `FRANCE_COUNTRY_CODES` | **Ported**: the 13 codes, transcribed. |
| `_is_accounting_unalterable` | `l10n_fr/models/res_company.py:28-31` | `isAccountingUnalterable` | **Ported, verified**. The no-gap sequence creation in `create`/`write` (`:34-53`) is out of scope. |
| `_compute_l10n_fr_is_french` | `l10n_fr/models/res_partner.py:15-17` | `isFranceCountry` | **Ported**: same membership test on the same code list. |
| `_l10n_fr_get_siren_from_vat` | `l10n_fr/models/res_partner.py:19-23` | `sirenFromVat` | **Ported, verified** for spaces, case, full match and non-matches. |
| `_compute_has_vat` | `odoo/addons/base/models/res_partner.py:941-945` | `computeHasVat` | **Ported, verified** for empty, `/`, `na`, `NA` and real VATs. |
| `_compute_country_group_codes` | `odoo/addons/base/models/res_country.py:187-194` | `countryGroupCodes` | **Ported, verified**: filtered codes, `['']` fallback. |
| `_get_company_legal_data` | `l10n_fr_account/wizard/account_fr_fec_export_wizard.py:79-97` | `companyLegalData` | **Ported** for the empty/no-VAT, DOM-TOM, SIREN-slice and whole-VAT branches. `stdnum.fr.siren.is_valid` is a **Gap**: it is an external library, injected as `isSirenValid`. |
| fiscal position template rows | `l10n_fr_account/data/template/account.fiscal.position-fr.csv:2,6` | `FR_MC_DROM_DOMESTIC_FISCAL_POSITION`, `MQ_DOMESTIC_FISCAL_POSITION` | **Ported as data** (sequence, names en/fr, auto_apply, vat_required, country/group, active). The CSV loader is out of scope. |

## Why the tag template is rewritten

`_get_chart_template_mapping` indexes each template by the country derived from
its code prefix (`account/models/ir_module.py:31-66`,
`chart_template.py:130-156`): `mq` is a Martinique template, while `fr_comp`
is French. The tax tags are French records, so `_deref_account_tags('mq', ...)`
would search Martinique tags and raise the "missing tax tag" redirect warning
(`chart_template.py:1287-1335`). The override swaps in `fr_comp` before the
search; only that swap is pure, the search and the warning are a Gap.

## Ported facts

- Martinique (`base.mq`) is Martinique, currency EUR, phone code 596
  (`odoo/addons/base/data/res_country_data.xml:1014-1019`).
- MQ belongs to the DOM-TOM country group
  (`res_country_data.xml:1781-1791`), to SEPA (`:1747-1762`) and to
  `l10n_fr.fr_and_mc_and_drom` (`l10n_fr/data/res_country_data.xml:10-24`).
- A company with an `mq` chart keeps `country_id = MQ` but gets
  `account_fiscal_country_id = FR` from the French parents. The FEC DOM-TOM
  test reads the fiscal country, not the company country
  (`account_fr_fec_export_wizard.py:90`), so it is not automatically true for
  a Martinique company.
- The Martinique-specific fiscal position (`base.mq`) is created inactive;
  the active France-Monaco-DROM group position covers Martinique.

## Out of scope

- Chart loading and the ORM/CSV/XML import: external ids, company defaults
  beyond the fiscal country, account/tax/tax-group/journal creation,
  translations, and the whole French chart data. That is `l10n_fr_account`'s
  behavior, not `l10n_mq`'s.
- `l10n_mq` views, reports and `i18n/` files.
- Partner identifier storage (`l10n_fr_siret`, `l10n_fr_siren`,
  `additional_identifiers`), routing identifier selection and the same-VAT
  partner compute.
- The `auto_install` module loader and the FEC file generation/stream.

## Evidence

`odoo-old/addons/l10n_mq/__manifest__.py`,
`odoo-old/addons/l10n_fr_account/models/template_mq.py`,
`template_fr_comp.py`, `template_fr.py`,
`odoo-old/addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py`,
`odoo-old/addons/l10n_fr_account/data/template/account.fiscal.position-fr.csv`,
`odoo-old/addons/l10n_fr/models/res_company.py`,
`odoo-old/addons/l10n_fr/models/res_partner.py`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/ir_module.py`,
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/addons/base/models/res_country.py`,
`odoo-old/odoo/addons/base/data/res_country_data.xml`,
`odoo-old/addons/l10n_fr/data/res_country_data.xml`, and the tests under
`packages/addon-l10n-mq/tests/`.