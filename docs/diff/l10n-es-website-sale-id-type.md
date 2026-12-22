# Spain eCommerce ID types

`packages/addon-l10n-es-website-sale-id-type` ports the pure part of Odoo 20's
`l10n_es_website_sale_id_type` addon. The public entry point is
`packages/addon-l10n-es-website-sale-id-type/index.ts`; `lib/id-type.ts`,
`lib/identification.ts`, `lib/partner-address.ts`, `lib/address-form.ts` and
`lib/address-submit.ts` stay private. The package takes plain values (country
and state codes, country-group codes, amount totals, the
`l10n_es_simplified_invoice_limit` number, identifier maps, installed module
names) and returns the decision, form values or validation result Odoo would
produce. Recordsets, ORM fields, database searches, views, assets and
translations are not ported, so no database or endpoint behavior is claimed.

The simplified-invoice limit is `res.company.l10n_es_simplified_invoice_limit`,
a field owned by `l10n_es` (default 400), and enters as an input. The base
`website_sale`/`portal` address rules and `l10n_es_website_sale`'s own VAT
override are caller-provided inputs; the sibling
`packages/addon-l10n-es-website-sale` ports the latter independently.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner._l10n_es_ecommerce_is_eu_oss_installed` | `models/res_partner.py:8-10` | `esIsEuOssInstalled` | **Ported, verified** that `l10n_eu_oss` among the installed module names is the only thing that matters. The `ir.module.module` registry lookup is ORM work; the caller passes the installed names. |
| `res.partner._l10n_es_ecommerce_identification_required` | `models/res_partner.py:12-32` | `esEcommerceIdentificationRequired` | **Ported, verified** for a missing order, above/at/below the limit, a zero total, no country, Spain mainland/no state/other state, the four TAI exclusions (GC, TF, CE, ME), non-EU countries with and without OSS, EU countries with and without OSS, no country groups and non-EU groups. `country_group_codes` is Odoo 20's JSON list (`res_country.py:91,188-194`). Recordsets become plain values. |
| `res.partner._get_mandatory_billing_address_fields` | `models/res_partner.py:34-40` | `esIdTypeMandatoryBillingAddressFields` | **Ported, verified** that a Spanish company discards `vat`, a non-Spanish one keeps the base set, and the input set is not mutated. The `super()` chain (`l10n_es_website_sale` then `portal`) is a gap owned by those modules: its result is an input. |
| `res.partner._check_billing_address` | `models/res_partner.py:42-52` | `esIdTypeCheckBillingAddress`, `esHasIdentification` | **Ported, verified** for a failed base check, a non-Spanish company, identification not required, required with/without an identifier, EU with/without OSS and Spain above the limit with an alternative document. The base `portal` check is an input; `_l10n_es_has_identification` (`l10n_es/models/res_partner.py:75-82`) is modelled from the four ES document keys. |
| `L10N_ES_ID_TYPE_KEYS`, `L10N_ES_ID_TYPE_SELECTOR_KEYS` | `controllers/main.py:4-7` | `L10N_ES_ID_TYPE_KEYS`, `L10N_ES_ID_TYPE_SELECTOR_KEYS`, `esIsIdTypeKey`, `esIsIdTypeSelectorKey` | **Ported, verified** for the tuple contents and order (VAT first) and membership. |
| `WebsiteSale._prepare_address_form_values` | `controllers/main.py:12-46` | `esIdTypeAddressFormValues` | **Ported, verified** for the billing-only/Spanish-company gate, VAT folded in first with its label fallback, selector-ordered metadata filtered to available keys, first stored identifier in selector order, VAT default, current value, and removal of the selector's identifiers from the hidden inputs. The view template and `self.env._` translation are out of scope. |
| `WebsiteSale._create_or_update_address` | `controllers/main.py:48-55` | `esIdTypeCreateOrUpdateAddressFormData` | **Ported, verified** for the selector gate, `setdefault` semantics (a submitted key, even empty, wins), no partner, and input immutability. `_parse_form_data` and the ORM write are out of scope. |
| `WebsiteSale._validate_address_values` | `controllers/main.py:57-98` | `esIdTypeValidateAddressValues` | **Ported, verified** for the identification flag computed before withholding, the unchanged-identifier partition and restore, company/billing/delivery-as-billing gate, country/state/limit/OSS requirement, selected-key fallback to `vat`, unknown selector keys, and preservation of super's invalid/missing/messages. The base portal validation and its in-place mutations are a gap owned by `portal`; the partition is returned instead. |
| `L10nEsIdType` interaction | `static/src/interactions/l10n_es_id_type.js` | — | **Out of scope**: browser DOM interaction (renames the value input, updates the label). |
| `address_form_l10n_es_id_type` template | `views/address_form_templates.xml` | — | **Out of scope**: a UI view inheritance. |
| `i18n/l10n_es_website_sale_id_type.pot` | `i18n/` | — | **Out of scope**: translations; the English source strings are returned. |
| `__manifest__.py` | `__manifest__.py` | `package.json` | **Out of scope**: Odoo module loading metadata (`depends`, `data`, `assets`, `auto_install`). |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-es-website-sale-id-type/tests/`:

- The identification matrix: order missing or above the limit always requires an
  identifier; at the limit it does not; non-EU countries always do; EU countries
  only with EU OSS installed; Spain only for the TAI exclusions (GC, TF, CE, ME),
  never for mainland states or no state.
- Identification presence from a VAT or any of the four ES documents, and the
  billing-address composition: base failure wins, non-Spanish companies add
  nothing, and a required identifier is the only extra condition.
- The selector form values: VAT folded in first, selector order, stored
  identifier priority, VAT fallback, hidden-input filtering.
- Stored-identifier resubmission with `setdefault` semantics, so switching type
  keeps the previously stored documents.
- Address validation: blocked/allowed cases from the Odoo test suite, selected
  key versus `vat` fallback, unchanged-identifier withholding/restore, and
  non-mutation of the inputs.

Unknown or not implemented:

- ORM recordsets, `sudo()`, company context, the module registry, access rules
  and translations.
- The `portal`/`website_sale` base address rules and validation, and
  `l10n_es_website_sale`'s VAT-limit override; only this addon's override of
  their results is modelled.
- The DOM interaction and the view template.
- Float edge cases (NaN, infinity): Odoo compares raw monetary floats, and so
  does the port.

Evidence: `odoo-old/addons/l10n_es_website_sale_id_type/` (Odoo 20 @
67611077d3ee), `odoo-old/addons/l10n_es/models/res_partner.py:75-82`,
`odoo-old/addons/portal/models/res_partner.py:69-81,111-126`,
`odoo-old/odoo/addons/base/models/res_country.py:91,188-194`, and the tests
under `packages/addon-l10n-es-website-sale-id-type/tests/`.
