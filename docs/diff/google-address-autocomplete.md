# Google address autocomplete

## Scope

Odoo 20 `google_address_autocomplete` adds a Google Places address
autocomplete widget to partner forms, a controller that proxies the Places
autocomplete and details calls, and a settings field for the API key. This
slice adds the pure behavior in `packages/addon-google-address-autocomplete`:
one root entry point,
`packages/addon-google-address-autocomplete/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-google-address-autocomplete` sits in tier 1
and imports no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-google-address-autocomplete` and
unit-tested; it does not mean the network call, ORM search, access rules, RPC
wiring or UI around it are ported.

## Method mapping

### `AutoCompleteController` (`controllers/google_address_autocomplete.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `FIELDS_MAPPING`, `FIELDS_PRIORITY` | `23-37` | `FIELDS_MAPPING`, `FIELDS_PRIORITY`, `getStandardFields`, `addressComponentPriority` | **Ported** as-is. |
| `GOOGLE_PLACES_ENDPOINT`, `TIMEOUT` | `38-39` | `GOOGLE_PLACES_ENDPOINT`, `GOOGLE_PLACES_TIMEOUT_SECONDS`, `buildGooglePlacesUrl` | **Ported** constants; the request is the caller's. |
| `_translate_google_to_standard` | `44-81` | `translateGoogleToStandard` | **Ported** for the assignment decisions: first occurrence wins (`:51`), country always assigns its key (`:54-55`), state only after a country key and only on exactly one match (`:56-71`), city derivation and state fallback (`:77-80`). The three ORM searches are the caller-supplied `AddressResolvers`; the `_logger.warning` is the caller's. |
| `_guess_number_from_input` | `83-95` | `guessNumberFromInput` | **Ported**, including Python's replace-all order zip, street, city and the comma split. |
| `_perform_place_search` | `97-140` | `shouldSearchPartialAddress`, `buildPlaceSearchParams`, `normalizePlaceSearchResponse`, `performPlaceSearch` | **Ported** for the size guard and default 5 (`:98-103`), the parameters in order (`:105-117`), the caught-error empty result (`:119-126`), and the prediction normalization (`:131-139`). HTTP is caller-supplied; failures must be wrapped in `PlacesRequestError`; `error_message` logging goes through `logError`. |
| `_perform_complete_place_search` | `142-191` | `buildPlaceDetailsParams`, `normalizeAddressComponents`, `firstAddressSegment`, `formatStreetNumber`, `chooseFormattedStreetNumber`, `normalizePlaceDetails`, `performPlaceDetails` | **Ported** for the parameters (`:143-152`), the caught-error null result (`:154-158`), the missing-key guard (`:163-167`), first-known-type selection (`:169-173`), priority sort (`:174-175`), translation (`:177`), number guessing (`:179-181`) and the abbreviation guard (`:182-190`). `html2plaintext` is caller-supplied (a generic Odoo tool, not this addon); HTTP is caller-supplied. |
| `_call_google_route` | `193-194` | none | **Out of scope**: network request. Its URL and timeout constants are ported. |
| `_get_api_key` | `196-198` | none | **Out of scope**: access assertion and `ir.config_parameter` read. |
| `_autocomplete_address` | `200-211` | none | **Out of scope**: controller, access fallback and RPC. The empty result shape is `PlaceSearchResult`. |
| `_autocomplete_address_full` | `213-220` | none | **Out of scope**: controller and `AccessError`. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_view` | `8-15` | none | **Out of scope**: injects the widget into the form view arch. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `google_places_api_key` | `9-12` | none | **Out of scope**: schema and config parameter; the key is an input of the ported request builders. |

### Web client (`static/src/`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `standardAddressFields` | `address_autocomplete/google_address_autocomplete.js:9-38` | `STANDARD_ADDRESS_FIELDS`, `ADDRESS_FIELD_TO_DETAIL` | **Ported** as the field list, order and details mapping. The labels and `availableTypes` are UI metadata, out of scope. |
| `sources.options` size check | `...google_address_autocomplete.js:62-81` | `shouldSearchPartialAddress` | **Ported** for the strict `length > 5` guard; the RPC, dropdown and Google credits are out of scope. |
| `selectAddressProposition` | `...google_address_autocomplete.js:89-130` | `planAddressFieldUpdate` | **Ported** for the value assembly: many2one pairs, array unwrapping, falsy to false, leftovers joined into the current field. `record.update` and the RPC are the caller's. |
| `extractProps` option collection | `...google_address_autocomplete.js:154-166` | `extractAddressFieldMap` | **Ported**; `supportedOptions` and the registry are UI metadata, out of scope. |
| Template and readonly rendering | `address_autocomplete/google_address_autocomplete.xml` | none | **Out of scope**: view layer. |
| `generateUUID` | `google_places_session.js:16-22` | `generateSessionToken` | **Ported**, with `random` injectable. |
| `getAddressPropositions`, `getAddressDetails` | `google_places_session.js:24-39` | `createPlacesSession` | **Ported** as the token lifecycle (reuse, then conclude on details). The `rpc` is caller-supplied; params are copied instead of mutated. |

### Manifest, data and assets

`__manifest__.py`, `views/*`, `data/neutralize.sql`, `i18n/*` and the
SCSS/images are **Out of scope**: assets and view layer.

## Verified versus unknown

**Verified** by `packages/addon-google-address-autocomplete/tests/` (60 tests
across seven files): the Australia and incomplete Ramillies details mocks with
the expected values of `test_google_api_calls` and `test_google_api_calls2`,
the five Paris predictions of `test_google_api_calls`, the parameters those
tests assert, the partner update vectors of the JavaScript unit tests, the
field mapping and priority order, the number guessing, the session token
lifecycle and the error branches. Expected values are transcribed from the
Odoo source and its tests; no differential run against a live Odoo is
included.

**Unknown**: the real `res.country` / `res.country.state` / `res.city`
searches behind the resolvers (`=ilike` and recordset semantics),
`html2plaintext` output for arbitrary markup, the mapping from HTTP/JSON
failures to `TimeoutError`/`ValueError`, translations of component names,
the UI behavior of the widget, and access control.

## Intentional differences

- Odoo's `False` is `null`; record ids are `bigint` inputs supplied by the
  caller (repo convention).
- An unresolved country is `null` instead of Odoo's `[false, false]` pair.
  Both mean no country and clear the field in the widget.
- `normalizePlaceDetails` returns `null` where Odoo returns
  `{'address': None}`; the caller wraps it.
- `createPlacesSession` does not mutate the caller's params object, and
  `sessionToken` is `undefined` after a details call instead of JavaScript's
  `null` (both are falsy and the Odoo code only tests truthiness).
- `pickAddressComponentType` throws a `RangeError` on an empty type list,
  mirroring Python's eager `types[0]` `IndexError`.
- The HTTP call, the ORM searches, `html2plaintext` and logging are injected
  rather than performed.

## Evidence

`odoo-old/addons/google_address_autocomplete/` (`controllers/google_address_autocomplete.py`,
`models/res_partner.py`, `models/res_config_settings.py`,
`static/src/address_autocomplete/google_address_autocomplete.js`,
`static/src/google_places_session.js`,
`static/tests/google_address_autocomplete.test.js`, `tests/test_ui.py`,
`tests/mock_google_places.py`) and the tests under
`packages/addon-google-address-autocomplete/tests/`.
