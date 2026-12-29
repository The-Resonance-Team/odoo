# Website address autocomplete

## Scope

Odoo 20 `website_address_autocomplete` bridges `website` and
`google_address_autocomplete`: it stores a Google Places API key per website,
exposes it in website settings, makes the public address form use that website
key instead of the global employees key, and neutralizes the key on demo data.
This slice adds the pure behavior in
`packages/addon-website-address-autocomplete`: one root entry point,
`packages/addon-website-address-autocomplete/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-address-autocomplete` sits in tier 6
(top tier), above its Odoo deps `website` and `google_address_autocomplete`
(neither is currently tiered).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_address_autocomplete/` unless stated
otherwise). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-website-address-autocomplete` and
unit-tested; it does not mean the ORM field, settings view, template rendering,
HTTP controller, frontend DOM interaction, assets or tour are ported.

## Method mapping

### `website` (`models/website.py`)

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `google_places_api_key` | `12-14` | none | **Out of scope**: Char field with `base.group_system` group; schema. |
| `has_google_places_api_key` | `15-16` | `hasGooglePlacesApiKey`, `autocompleteEnabledAttrValue` | **Ported** for the truthiness decision (`bool(self.sudo().google_places_api_key)`). The `sudo()` and ORM read are the caller's. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `website_google_places_api_key` | `9-12` | none | **Out of scope**: related field on the settings transient model. |

### `WebsiteAddressAutoCompleteController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_api_key` | `8-11` | `selectPlacesApiKey` | **Ported** for the key-source decision: public/frontend requests (`use_employees_key` false) select the website key as-is, with no config-parameter fallback; employee requests delegate to the parent `google_address_autocomplete` controller path. The website/env lookup, `sudo()`, and the parent controller's config-parameter fallback/access error are out of scope. |

### Portal address form (`static/src/interactions/address_form.js`, `views/templates.xml`)

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `address_form_autocomplete_enabled` template | `templates.xml:5-13` | `autocompleteEnabledAttrValue`, `PORTAL_AUTOCOMPLETE_SELECTOR` | **Ported** for the enabled attribute value (`1`/`0`) and selector. QWeb rendering is out of scope. |
| selector / trigger inputs / debounce | `address_form.js:9-16` | `PORTAL_AUTOCOMPLETE_SELECTOR`, `PORTAL_AUTOCOMPLETE_TRIGGER_INPUTS`, `PORTAL_AUTOCOMPLETE_DEBOUNCE_MS` | **Ported** as constants. The Interaction wiring is out of scope. |
| street input length gate | `address_form.js:38` | `PORTAL_AUTOCOMPLETE_MIN_LENGTH`, `shouldTriggerPortalAutocomplete` | **Ported**. The portal gate is `length >= 5` (`:38`); this differs from the backend widget's strict `length > 5` in `google_address_autocomplete` (kept as-is, verified by source). |
| `onStreetInput` | `address_form.js:36-55` | `shouldTriggerPortalAutocomplete` | **Ported** for the length decision. The RPC call, KeepLast concurrency, dropdown render/removal and DOM are out of scope. |
| `onClickAutocompleteResult` | `address_form.js:60-128` | `planPortalAddressFormUpdate` | **Ported** for the field-application decisions: `formatted_street_number` gates `street`; `street`/`number` gate split inputs; `zip`/`city`/`street2` are always set and cleared to `""` when missing; country/state/city ids are exposed when present. DOM presence checks, MutationObserver waits, change events, spinner/dropdown lifecycle and the RPC are out of scope. |
| `autocomplete.xml` dropdown template | `static/src/xml/autocomplete.xml` | none | **Out of scope**: OWL template/UI. |

### Data / manifest / assets / tests

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `data/neutralize.sql` | `data/neutralize.sql:2-3` | `NEUTRALIZED_GOOGLE_PLACES_API_KEY` | **Ported** as the neutralized value constant. The SQL migration/data command is out of scope. |
| `__manifest__.py` | `__manifest__.py` | none | **Out of scope**: module metadata/assets/auto_install. |
| `static/tests/autocomplete_tour.js`, `tests/test_ui.py` | tests | none | **Out of scope**: browser tour/HttpCase (depends on website_sale, controller patches, live UI). |

## Verified versus unknown

**Verified** by `packages/addon-website-address-autocomplete/tests/` (2 test
files): key enablement truthiness (including the neutralized `dummy` value),
the template enabled attribute value, the controller key-source selection for
public vs employee requests (including the no-fallback passthrough of falsy
website keys), the portal input gate at `length >= 5`, the debounce/selector
constants, and the portal details-to-form plan (full mapping, missing-field
clearing, JS-truthy gates for street/split fields, and country/state/city id
extraction).

**Unknown / not ported**: the per-website `google_places_api_key` field storage
and `base.group_system` ACL, the settings related field and view, the
controller's `sudo()` website lookup and the parent
`google_address_autocomplete` config-parameter fallback/access errors, the
portal template/QWeb rendering, the frontend Interaction/DOM behavior
(MutationObserver waits, change dispatch, KeepLast, spinner/dropdown), the
assets bundle, and the HttpCase/tour. The Odoo JS applies state/city after a
`MutationObserver` childList change; the plan exposes the ids but not the DOM
timing, which remains UI-coupled.

## Divergences from Odoo

None intentional in the ported slice. The portal autocomplete length gate is
ported as `>= 5` to match `address_form.js:38` (the backend widget uses
`> 5`; both are preserved in their respective packages).
