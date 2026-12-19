# Base geolocalize

## Scope

Odoo 20 `base_geolocalize` turns partner addresses into GPS coordinates through
a configurable geocoding provider (OpenStreetMap Nominatim by default, Google
Maps optionally), and turns coordinates back into a display localisation. This
slice adds the pure behavior in `packages/addon-base-geolocalize`: one root
entry point, `packages/addon-base-geolocalize/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-base-geolocalize` sits in tier 1 next to
`addon-base`; Odoo's manifest depends on `base_setup`, and the package imports
no addon at all.

The HTTP transport is not ported. The request builders return what to send
(`GeoHttpRequest`) and the response parsers take the already-fetched JSON;
the caller performs the request. Provider-specific calls are supplied through
`geoFind`'s call table, mirroring Odoo's `_call_<provider>` extension point.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_geolocalize/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-base-geolocalize` and
unit-tested; it does not mean the ORM compute, the writes, the bus
notification, the cron, the views, the access rules or the network calls
around it are ported.

## Method mapping

### `base.geo_provider` and configuration (`lib/provider.ts`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `base.geo_provider` fields | `models/base_geocoder.py:17-22` | `GeoProvider` | **Ported** as the record shape (`id`, `techName`, `name`); the schema is out of scope. |
| `_get_provider` | `models/base_geocoder.py:33-40` | `getGeoProvider` | **Ported** for the selection: the configured id wins, otherwise the first provider; an empty provider set is null. The `ir.config_parameter` read and the browse/search are the caller's. |
| `get_google_map_api_key` | `models/base_geocoder.py:13-14` | `getGoogleMapApiKey` | **Ported** for the truthiness decision (an empty key is null). The parameter read is the caller's. |
| `geoloc_provider_id`, `geoloc_provider_techname`, `geoloc_provider_googlemap_key` | `models/res_config_settings.py:10-21` | `GEO_PROVIDER_PARAM`, `GOOGLE_MAP_API_KEY_PARAM` | **Out of scope** for the fields; the two parameter keys are exported, and the field default is `getGeoProvider`. |
| `set_values` | `models/res_config_settings.py:23-27` | `planProviderConfigWrite` | **Ported** for the decision: with no provider selected, clear the parameter so the default shows next time. The write is the caller's. |
| provider data records | `data/data.xml:1-12` | `DEFAULT_GEO_PROVIDERS` | **Ported** values (`openstreetmap` / Open Street Map, `googlemap` / Google Place Map) in creation order; the database ids are the caller's. |

### `base.geocoder` (`lib/address.ts`, `lib/geocoder.ts`, `lib/requests.ts`, `lib/responses.ts`, `lib/localisation.ts`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `geo_query_address` | `models/base_geocoder.py:42-59` | `geoQueryAddress` | **Ported**: a provider-specific formatter when one exists for the technical name, the default join otherwise. Verified for `googlemap`, an unknown provider, a missing provider and an inherited object property. |
| `_geo_query_address_default` | `210-218` | `geoQueryAddressDefault` | **Ported**, verified for every field, the trimmed "zip city" pair, empty filtering and a whitespace-only street (kept, like Python truthiness). |
| `_geo_query_address_googlemap` | `220-227` | `geoQueryAddressGoogleMap` | **Ported**, verified for the Congo example of the source comment, the ` of` suffix, first-comma-only splitting and untouched countries. |
| `geo_find` | `61-81` | `geoFind` | **Ported** for the dispatch: the call named after the provider, the `UserError` for an unimplemented provider, the `UserError` re-raise and the swallowed other failures. The provider call is caller-supplied. |
| `_call_openstreetmap` | `83-105` | `buildOpenStreetMapSearchRequest`, `parseOpenStreetMapSearchResponse`, `openStreetMapDelaySeconds` | **Ported** for the empty-address guard, the request (URL, user agent, `format=json&q`), the delay decision and the first-result `lat`/`lon` floats. The HTTP call is out of scope. |
| `_call_openstreetmap_reverse` | `107-141` | `buildOpenStreetMapReverseRequest`, `checkOpenStreetMapReverseAllowed`, `parseOpenStreetMapReverseResponse` | **Ported** for the zero-coordinate guard, the test-environment refusal, the request with its 10 second timeout and the `address` extraction. The HTTP call is out of scope. |
| `_call_googlemap` | `143-180` | `buildGoogleMapSearchRequest`, `parseGoogleMapSearchResponse`, `googleMapStatusError` | **Ported** for the required API key, the params (`sensor`, `address`, `key`, forced-country component), the ZERO_RESULTS / non-OK / OK / malformed branches and the exact error message. The HTTP call is out of scope. |
| `_call_googlemap_reverse` | `182-208` | `buildGoogleMapReverseRequest`, `parseGoogleMapReverseResponse` | **Ported** for the no-key null, the `latlng`/`key` params with timeout, and the OK-first-result address components. The HTTP call is out of scope. |
| `_raise_query_error` | `229-230` | `raiseQueryError` | **Ported** as `GeoLocalizationError` code `query-error` with the English source message. |
| `_get_localisation` | `232-266` | `getLocalisation`, `resolveLocalisationValues`, `formatLocalisation` | **Ported** for the merge and format: geoip starting values, Google component overrides, OpenStreetMap fallback only when city or country is missing, upper-cased country lookup and the "postcode city, country" string (or "Unknown"). The geoip values, the provider results and the country name lookup are inputs; the provider calls and the `res.country` search are the caller's. |

### `res.partner` (`lib/partner.ts`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_geolocalized` (base) | `odoo/addons/base/models/res_partner.py:1802-1804` | `isGeolocalized` | **Ported**: latitude or longitude; zeros are falsy. |
| `date_localization`, `should_be_geolocalized` fields | `models/res_partner.py:8-11` | none | **Out of scope**: schema. |
| `_compute_should_be_geolocalized` | `13-16` | `computeShouldBeGeolocalized` | **Ported**: the flag stays set or is set by coordinates. The `@api.depends` wiring is out of scope. |
| `_is_geolocalized` (override) | `18-20` | `isGeolocalizedWithFlag` | **Ported**; `ensure_one` is the caller's. |
| `_geo_localize` | `22-30` | `planGeoLocalizeQueries`, `selectGeoLocalizeResult`, `geoAddressFromPartner` | **Ported** for the two-query plan (full address, then city/state/country, both forcing the country) and the "fallback only on None" selection. The provider calls are the caller's. |
| `geo_localize` | `32-67` | `shouldSkipGeoLocalize`, `planPartnerGeoLocalizeWrite`, `buildGeoLocalizeNotification`, `shouldNotifyGeoLocalizeFailure` | **Ported** for the context guard, the write values (coordinates, today, flag cleared) and the failure notification payload. The record loop, the writes and the bus send are out of scope. |
| `write` | `69-77` | `shouldTriggerRegeolocalizeOnWrite` | **Ported** for the decision: an address-dependent field changed on a flagged partner and the cron exists. The write and the cron trigger are the caller's. |
| `_cron_geolocalize` | `79-86` | `cronProgressRemaining` | **Ported** for the remaining count; the search, the `_commit_progress` calls and the per-partner loop are out of scope. |

### Views, data, security

| Odoo 20 file | Status |
| --- | --- |
| `data/ir_cron.xml` | **Out of scope**: cron record and its trigger are the scheduler's. |
| `security/ir.access.csv` | **Out of scope**: access rules. |
| `views/*.xml` | **Out of scope**: UI. |

## Verified versus unknown

**Verified** by `packages/addon-base-geolocalize/tests/` (95 tests across
eight files): the default address join, the Google country rewrite and its
first-comma split, provider dispatch including inherited object properties;
provider selection and config write plans; the Nominatim and Google request
descriptors, coordinate formatting and delay; the OpenStreetMap and Google
search/reverse parsers and their malformed-answer branches; the localisation
merge and format; the partner flag computes, query plan, write values,
notification text (transcribed from `test_geo_localization_notification`),
write-trigger decision (transcribed from
`test_write_triggers_regeolocalization_on_address_change` and
`test_write_address_change_without_coordinates_does_not_flag`), context
guard and cron progress. Expected values are transcribed from the Odoo source
and the named Odoo tests; no differential run against a live Odoo is included.

**Unknown**: live Nominatim and Google responses (Odoo's
`test_default_openstreetmap` is tagged external and not ported), the exact
translated `UserError` texts, `request.geoip` availability, HTTP error and
timeout behavior, ORM compute/store/depends wiring and recompute triggers,
record rules and access rights, the bus notification delivery, the cron
scheduling, and the views. The `res.country` lookup by code is a callback.

## Intentional differences

- Odoo's `False` is `null` (or `undefined` for absent JSON keys).
- `UserError` becomes `GeoLocalizationError` with a stable code and the
  English source message; callers translate. `geoFind` still renders a
  missing provider as Python's `False` in the message, as Odoo does.
- `_get_localisation` takes the geoip values, the Google components, the
  Nominatim address and a country-name resolver as inputs instead of calling
  the providers and the ORM itself.
- Google reverse address components are normalized to `types`,
  `long_name` and `short_name`, the only fields Odoo reads.
- Coordinates are JavaScript numbers; `formatCoordinate` reproduces Python's
  float formatting for integers, infinities and NaN, but exponent formatting
  of extreme magnitudes differs between the two languages (unknown).
- In Odoo an `AttributeError` raised inside a provider call is reported as an
  unimplemented provider; here only a missing call is, and any other error
  from a call becomes no result.
- A non-object Google reverse payload raises `TypeError` in Odoo (not caught)
  and returns null here; malformed payloads generally return null.

## Evidence

`odoo-old/addons/base_geolocalize/models/base_geocoder.py`,
`res_partner.py`, `res_config_settings.py`, `data/data.xml`,
`odoo-old/addons/base_geolocalize/tests/test_geolocalize.py`,
`odoo-old/odoo/addons/base/models/res_partner.py:1802-1804`, and the tests
under `packages/addon-base-geolocalize/tests/`.
