# Website Google Map

## Scope

Odoo 20 `website_google_map` (Google Maps) is a website addon with no model of
its own. Its only Python code is the `GoogleMap` HTTP controller, which builds
partner map data and renders the `google_map` QWeb template; the rest is the
template, the Google Maps frontend JS, CSS, images and translations. The
manifest depends on `base_geolocalize` (the partner latitude/longitude fields
and their geocoding cron) and `website_partner`.

The rewrite adds `packages/addon-website-google-map`: one root entry point,
`packages/addon-website-google-map/index.ts`, with `lib/` private. Tests
import only that root file. The tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-google-map` sits in tier 6, the top
tier. None of its Odoo dependencies is ported yet, so it declares no
workspace dependency; the top tier lets the later `website` and
`base_geolocalize` ports sit below it without re-ranking this package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_google_map/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-google-map` and unit-tested;
it does not mean the HTTP route, ORM search, QWeb rendering, Google Maps calls
or frontend JS around it are ported. The addon has no tests at the pin, so
expected values are transcribed from the source.

## Method mapping

### `controllers/main.py`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `GoogleMap` class documentation | `11-25` | none | **Out of scope**: prose describing the `/google_map` iframe. |
| `_get_gmap_domains` | `27-28` | `getGmapDomains` | **Ported**: the default always-true leaf `(0, '=', 1)`. The hook exists for other addons to extend; the default is the only implementation at the pin. |
| Route decorator | `30` | none | **Out of scope**: HTTP routing, public auth and website context. |
| `google_map` entry | `31-74` | the pure helpers below | **Ported in parts**: request parsing, payload assembly and template values; the ORM and render calls stay out. |
| `PartnerSudo = request.env['res.partner'].sudo()` | `32` | none | **Out of scope**: ORM recordset and access rights. |
| `clean_ids`/`domain` initialisation | `33-34` | `parsePartnerIds`, `buildPartnerMapDomain` | **Ported**: empty list and empty domain defaults. |
| `partner_ids` branch | `35-39` | `parsePartnerIds`, `buildPartnerMapDomain` | **Ported**: comma split, `int()` with `ValueError` suppressed, order and duplicates preserved, then the `id in ids` and `is_company = True` leaves. |
| `dom` branch | `40-41` | `buildPartnerMapDomain` | **Ported**: `partner_ids` wins over `dom`, and `dom` only selects `_get_gmap_domains`; its value is never parsed. |
| `limit` | `43` | `resolvePartnerLimit` | **Ported**: `post['limit'] and int(...) or 80`; absent, empty and `'0'` give 80, an invalid value raises like the Python `ValueError`. |
| Published filter and `search` | `45-49` | `buildPartnerMapDomain` | **Ported** for the filter: appended only when a domain was built (`[] is not allowed`). The `search(domain, limit=limit)` is the caller's. |
| `partner_data` initialisation | `51-54` | `buildPartnerMapData` | **Ported**: `counter` is `len(partners)` after the search limit, and `partners` starts empty. |
| Partner loop and `with_context(show_address=True)` | `55` | `formatPartnerMapEntry` | **Ported** for the context decision: the display name is expected to carry the address; the ORM context itself is the caller's. |
| Per-partner values | `56-62` | `formatPartnerMapEntry` | **Ported**: id, name (False when absent), address as the display name without its first line, and latitude/longitude as `str(float)` when truthy, else False. |
| `partner_url` | `63-66` | `selectPartnerUrl` | **Ported**: any value containing `customers` gives `/customers/`, otherwise `/partners/`. |
| `google_maps_api_key` | `68` | `buildGoogleMapPageValues` input | **Caller-supplied**: the website setting and its configuration UI are not ported. |
| `values` dictionary | `69-73` | `buildGoogleMapPageValues` | **Ported**: partner URL, script-safe partner JSON and the API key. |
| `request.render` | `74` | none | **Out of scope**: QWeb rendering and the HTTP response. |

### `odoo/tools/json.py` (used at `controllers/main.py:71`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `JSON_SCRIPTSAFE_MAPPER`, `_ScriptSafe.__html__` | `10-25` | `dumpScriptSafe` | **Ported**: `<`, `>`, `&`, U+2028 and U+2029 are unicode-escaped in the serialised JSON. |
| `JSON.dumps` | `27-58` | `dumpScriptSafe` | **Ported** for the escaping and `ensure_ascii=True` (non-ASCII becomes `\uXXXX`). The markupsafe wrapper is not ported: the function returns a plain string. |

### Template, assets and metadata

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `google_map` template | `views/google_map_templates.xml:3-28` | none | **Out of scope**: QWeb/HTML output, the `data-partner-url` attribute, the API key script choice and asset tags. The values it consumes are ported. |
| Frontend map JS | `static/src/js/website_google_map.js` | none | **Out of scope**: Google Maps SDK, geocoder, markers, MarkerClusterer and DOM work. |
| CSS and images | `static/src/css/`, `static/src/img/`, `static/src/lib/` | none | **Out of scope**: presentation and vendored assets. |
| Translations | `i18n/` | none | **Out of scope**: i18n. |
| Manifest | `__manifest__.py:2-15` | none | **Out of scope**: metadata; the `base_geolocalize`/`website_partner` dependencies are represented by the tier placement. |
| `__init__.py` | `1-3` | none | **Out of scope**: import of the controller. |

### Dependencies

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.partner.partner_latitude`/`partner_longitude` | `base_geolocalize/models/res_partner.py` | `GoogleMapPartnerInput` fields | **Storage only**: the columns belong to the database schema; the port takes the already-read values. |
| `_geo_localize`/`geo_localize` | `base_geolocalize/models/res_partner.py:23-86` | none | **Out of scope**: the geocoder is a network service and the writes are ORM DML. |
| Website API key setting | `website` | none | **Out of scope**: the caller passes the key. |

## Verified versus unknown

**Verified** by `packages/addon-website-google-map/tests/` (35 tests in 4
files): the default hook domain, partner id parsing (invalid parts, whitespace,
signs, digit separators, duplicates, empty), the domain branches and their
precedence, the 80 limit default and its zero/negative/invalid cases, address
extraction, per-partner values including Python float notation thresholds and
zero coordinates, the counter, the customer/partner URL choice, script-safe
JSON escaping (HTML-unsafe characters, line separators, non-ASCII, surrogate
pairs), and the assembled template values.

**Unknown**:

- The effective `website_published` filter and website context: the port only
  builds the domain; the ORM search and the website access layer own it.
- Whether a partner `name` can be False in practice: the port keeps the
  `name ?? false` mapping of the controller's raw field access.
- QWeb rendering details of the template beyond the values it reads.

## Intentional differences

- The port takes plain values instead of ORM recordsets and returns plain
  objects instead of rendering a response.
- `dumpScriptSafe` uses `JSON.stringify`'s compact separators; `json.dumps`
  writes `", "` and `": "`. The whitespace does not change the parsed value.
- `googleMapsApiKey` normalises an empty string to `false`; the template's
  `t-if` treats both the same.
- `parsePythonInt` accepts only ASCII decimal digits (Python `int()` also
  accepts other Unicode decimal digits) and loses precision above 2^53
  (Python integers are arbitrary precision). Neither is reachable for Odoo
  partner ids or map limits.

## Evidence

- `odoo-old/addons/website_google_map/controllers/main.py`,
  `views/google_map_templates.xml`, `__manifest__.py`,
  `static/src/js/website_google_map.js`
- `odoo-old/odoo/tools/json.py`
- `odoo-old/addons/base_geolocalize/models/res_partner.py`
- `packages/addon-website-google-map/tests/` (4 files, 35 tests)
- `bun check` in the package: no type errors in 10 files
