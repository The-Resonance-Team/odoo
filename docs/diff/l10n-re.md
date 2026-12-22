# Réunion localization behavior

## What Odoo 20's l10n_re is

Odoo 20's `l10n_re` addon is manifest-only: `__init__.py` is empty, the
manifest declares `countries: ['re']`, dependencies on `l10n_fr_account` and
`account`, and `auto_install: ['account']`, and there are no models, data,
views or reports of its own (only `i18n/fr.po`). Everything it does is
inherited from the French localization:

- the Réunion chart template `re` is registered in
  `l10n_fr_account/models/template_re.py` as a child of `fr_comp` with
  six-digit account codes;
- its tax tags are dereferenced with the `fr_comp` country tag mapper;
- chart selection maps the country code `RE` to the French template
  (`CHART_TEMPLATE_COUNTRY_FALLBACK`);
- Réunion is one of the France/DOM-TOM country codes that the French helpers
  treat as France (`_get_france_country_codes`), and `RE` is *not* the exact
  string `FR` where a helper tests equality.

`packages/addon-l10n-re` ports those pure decisions. The French chart data
(accounts, taxes, tax groups, fiscal positions such as the `base.re`
"Domestic - Reunion" position), the tax report, views, reports and the ORM
loading are out of scope: `l10n_fr_account` is not ported, and this package
ships no chart rows.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's semantics by tests in
`packages/addon-l10n-re/tests/`; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Manifest metadata | `l10n_re/__manifest__.py:1-16` | `L10N_RE_MANIFEST` | **Ported** as data: name, countries, depends and auto-install. The description and icon are not modelled. |
| `_get_re_template_data` | `l10n_fr_account/models/template_re.py:8-13` | `reTemplateData` | **Ported, verified**: `code_digits` is `'6'` and `parent` is `'fr_comp'`. |
| `_deref_account_tags` (`re` override) | `template_re.py:15-18` | `derefAccountTagsTemplateCode` | **Ported, verified**: `re` becomes `fr_comp`, other codes are unchanged, and the comparison is exact (`RE` is unchanged). The country tag mapper and the repartition `tag_ids` rewrite (`account/models/chart_template.py:1337-1344`) are database-bound and not ported. |
| `_get_parent_template` | `account/models/chart_template.py:1279-1285` | `parentTemplateChain` | **Ported** as the generic walk. The real French mapping (`re` -> `fr_comp` -> `fr`, from `template_re.py:8-13`, `template_fr_comp.py:8-15` and `template_fr.py:9-15`) is exercised in the test but not shipped as data. |
| `CHART_TEMPLATE_COUNTRY_FALLBACK` and the fallback in `_select_chart_template` | `chart_template.py:41-54,152-156` | `CHART_TEMPLATE_COUNTRY_FALLBACK`, `chartTemplateCountryFallback`, `chartTemplateSelectionCountry` | **Ported, verified** for `RE`/`re` -> `fr` and for a country without an entry. The table has 13 French-territory entries; only `re` is this package's behavior, the rest is copied shared data. The rest of `_select_chart_template` (template mapping, country refs, sorting) is not ported. |
| `_get_france_country_codes` | `l10n_fr/models/res_company.py:22-26` | `FRANCE_COUNTRY_CODES`, `isFranceCountryCode` | **Ported, verified**: the exact 13-code list including `RE`; membership is case-sensitive so `re` is not `RE`. |
| `_compute_is_france_country` | `res_company.py:17-20` | `isFranceCountryCode` | **Ported** as the membership decision; the stored boolean field is not modelled. |
| `_is_accounting_unalterable` | `res_company.py:28-31` | `isAccountingUnalterable` | **Ported, verified**: no VAT and no country is false; a French/DOM-TOM country is true; a non-French country or a lower-case code is false. The secure-sequence creation side effect is out of scope. |
| `_compute_l10n_fr_is_french` | `l10n_fr/models/res_partner.py:14-17` | `isFranceCountryCode` | **Ported** as the membership decision; the compute field is not modelled. |
| `_l10n_fr_get_siren_from_vat` | `l10n_fr/models/res_partner.py:19-23` | `sirenFromVat`, `VAT_SIREN_RE` | **Ported, verified**: ASCII spaces removed, case-insensitive full match of `FR[A-Z0-9]{2}([0-9]{9})`, SIREN returned; null when there is no match (Odoo returns `False`). |
| `_get_identifier_fields` | `l10n_fr_account/models/res_partner.py:39-44` | `extendIdentifierFields` | **Ported**: `FR_SIRET` then `FR_SIREN` appended after the base fields. |
| `_get_preferred_routing_identifier_vals` | `l10n_fr_account/models/res_partner.py:46-54` | `preferredRoutingIdentifier` | **Ported, verified** for the FR_CTC decision: country exactly `FR` and key `FR_VAT` with a parseable VAT becomes `{scheme: '0225', value: SIREN, key: 'FR_CTC'}`; `RE` keeps the identifier. The `super()` identifier picking is not ported. |
| `_compute_same_vat_partner_id` (`l10n_fr_account` override) | `l10n_fr_account/models/res_partner.py:29-37` | `shouldClearSameVatPartner` | **Ported, verified**: clears only for a French partner with a candidate and two unequal non-empty SIRETs. The base compute is not ported. |
| `_compute_l10n_fr_siret`, `_inverse_l10n_fr_siret`, `_compute_l10n_fr_siren`, `_inverse_l10n_fr_siren` | `l10n_fr_account/models/res_partner.py:7-27` | none | **Gap**: they read and write the ORM `additional_identifiers` JSON. The SIREN-from-SIRET deduction uses stdnum's validated `fr_siret.to_siren` (`odoo/tools/partner_identifiers.py:1032`), which is not vendored. |
| `_get_view` (shipping field xpath) | `l10n_fr_account/models/account_move.py:8-16` | none | **Out of scope**: view architecture. |
| `_compute_l10n_fr_is_company_french` | `account_move.py:18-22` | none | **Out of scope**: `account.move` field compute; its country membership is `isFranceCountryCode`. |
| `_compute_show_delivery_date` | `account_move.py:24-28` | none | **Out of scope**: `account.move` display compute. |
| `_default_report_footer` (SIRET footer) | `l10n_fr_account/models/base_document_layout.py:10-14` | none | **Out of scope**: report layout. Note it tests `country_code == 'FR'` exactly, so a Réunion company gets no SIRET footer despite being French. |
| Chart data: `fiscal_position_template_domestic_re` (country `base.re`) and the whole `fr_comp` account/tax/group set | `l10n_fr_account/data/template/*.csv` | none | **Out of scope**: `l10n_fr_account` is not ported; `l10n_re` contributes no rows of its own. |
| French tax report structure | `l10n_fr_account/data/tax_report_data.xml` | none | **Out of scope**: no report engine consumes it here. |
| Views, reports, FEC export | `l10n_fr_account/views`, `wizard`, `tests` | none | **Out of scope**. |
| `i18n/fr.po` translations | `l10n_re/i18n/fr.po` | none | **Out of scope**: translations are not modelled. |

## Verified versus unknown

Verified by `packages/addon-l10n-re/tests/`: the manifest values; the template
data (`'6'`, `'fr_comp'`); the exact template-code comparison for tag
dereferencing; the parent-chain walk; all 13 country-fallback entries, with
`RE`/`re` resolving to `fr`; the exact France/DOM-TOM code list and its
case-sensitive membership; the unalterability decision for no VAT/country,
`RE`, `FR`, `US` and `re`; the VAT -> SIREN extraction including spaces,
case, malformed values and non-FR prefixes; the identifier field order; the
FR_CTC routing decision for `FR` versus `RE`; and the same-VAT partner
decision for unequal, equal and missing SIRETs.

Unknown or not implemented:

- Every ORM field, compute/store wiring, recordset iteration, access rule,
  company context and translation.
- The French chart rows themselves and their loading; no account, tax, group
  or fiscal-position parity is claimed.
- The country tag mapper and tax repartition rewriting.
- The base routing-identifier picker and base same-VAT compute that the French
  overrides extend.
- SIRET/SIREN validation and deduction through stdnum.

Evidence: `odoo-old/addons/l10n_re/__manifest__.py`,
`odoo-old/addons/l10n_fr_account/models/template_re.py`,
`odoo-old/addons/l10n_fr_account/models/res_partner.py`,
`odoo-old/addons/l10n_fr/models/res_company.py`,
`odoo-old/addons/l10n_fr/models/res_partner.py`,
`odoo-old/addons/account/models/chart_template.py`, and the tests under
`packages/addon-l10n-re/tests/`.
