# Website mass mailing event

## Scope

Odoo 20 `website_mass_mailing_event` bridges `mass_mailing` and
`website_event`: it adds pre-filled mass-mailing builder snippets that
snapshot an `event.event` (cover, name, dates, address, register link) for
insertion in email campaigns. The addon has no Python models or controllers at
the pinned ref; its behavior lives in `__manifest__.py` and the
`static/src/` builder/snippet assets.

This slice ports the pure, DB-free decisions of that addon into
`packages/addon-website-mass-mailing-event`, a tier 5 addon. The package has
one public entry point, `index.ts`; its `lib/` is private and its tests
import `../index`. No workspace package dependency is required by the ported
code (the Odoo deps `mass_mailing` and `website_event` are recorded as
metadata; `addon-website-event` exists in the repo but is not imported).

Out of scope: the ORM reads (`getAddressData` reads `res.partner`,
`res.country`, `res.country.state`), the mass_mailing builder/record-snapshot
runtime and registry integration, QWeb template rendering, JS localization and
date/time formatting, asset bundling, i18n, and the HTTP/website editor.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/website_mass_mailing_event/`. The addon ships no
Python tests at the pin.

"Ported" means the pure decision is in `addon-website-mass-mailing-event` and
unit-tested; it does not mean the builder runtime is ported. Odoo `False` is
`null`.

## Method / item mapping

### Manifest (`__manifest__.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `depends` | `:9` | `ADDON_DEPENDS` | **Ported**: `['mass_mailing', 'website_event']`. Evidence: `tests/event-snapshot.test.ts`. |
| `auto_install` | `:16` | `ADDON_AUTO_INSTALL` | **Ported**: `true`. Evidence: same test. |
| builder asset bundle + globs | `:10-15` | `MASS_MAILING_BUILDER_ASSETS_BUNDLE`, `MASS_MAILING_BUILDER_ASSET_GLOBS` | **Ported** as the declared bundle/glob values. The asset bundling runtime is out of scope. |

### `event_snapshot_snippet_info.js`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `fields` | `:12-19` | `EVENT_SNAPSHOT_FIELDS` | **Ported**: the six fields in source order. |
| `modelDisplayName` | `:22-24` | `EVENT_SNAPSHOT_MODEL_DISPLAY_NAME` | **Ported**: the English source string `"Event"` (translation is out of scope). |
| `getSnippetName` | `:25-34` | `getEventSnapshotSnippetTemplate`, `EVENT_SNAPSHOT_FRAGMENT_TEMPLATES` | **Ported**: maps `columns`/`card`/`aside` to the three fragment templates; an unknown key returns `undefined` (the Odoo switch falls through). |
| `getEventCoverUrl` | `:8-15` | `getEventCoverUrl`, `extractBackgroundImageUrl`, `DEFAULT_EVENT_COVER_PLACEHOLDER` | **Ported**: parses `cover_properties` JSON, reads `background-image`, extracts a `url(...)` value (quotes stripped) and falls back to `/web/static/img/placeholder.png` when missing/empty/`none`. Invalid JSON returns the placeholder (defensive; Odoo's `JSON.parse` would throw) — **intentional difference**. |
| `getAddressData` | `:17-45` | `EVENT_ADDRESS_FIELDS`, `EVENT_COUNTRY_FIELDS`, `EVENT_STATE_FIELDS`, `EventAddressData` | **Partially ported**: the read field lists and the normalized data shape are captured. The ORM reads and async composition are out of scope. |
| `additionalRenderingContext` | `:47-69` | `formatEventAddress` / `formatEventAddressParts` / `buildEventRegisterUrl` + the field/shape constants | **Partially ported**: the address formatting decision and the register-link composition are ported as pure helpers. The ORM address load and the localized `date_begin` / `timeBegin` formatting (via `deserializeDateTime`, `formatDateTime`, `localization.dateTimeFormat`, `record.date_tz`) are runtime-coupled and out of scope. |
| registry registration | `:73-75` | `EVENT_SNAPSHOT_MODEL` | **Partially ported**: the model key is recorded; the mass_mailing registry wiring is out of scope. |

### `s_event_snapshot.xml` / `snippet_categories.xml`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| snippet registrations (`s_event_columns/card/aside`) | `s_event_snapshot.xml:2-70` | `EVENT_SNAPSHOT_SNIPPETS` | **Ported**: snippet key, display name, label `"Auto-filled from Event"`, group `website`, and fragment key. The QWeb templates and DOM are out of scope. |
| placeholder records / cover defaults | `s_event_snapshot.xml` | `DEFAULT_SINGLE_EVENT_PLACEHOLDER`, `defaultColumnsPlaceholder` | **Ported**: the default `name`/`display_name`/`subtitle`/`subtitle2`/`event_share_url` values (including `Example 1/2` for columns). |
| register link `{{record.event_share_url}}/register` | `snippet_categories.xml` | `buildEventRegisterUrl` | **Ported**: plain string composition. |
| `event_address_template` display rules | `snippet_categories.xml` (`event_address_template`) | `formatEventAddressParts`, `formatEventAddress` | **Ported**: city shown when truthy; a comma follows the city only when a country is linked; state code shown (with trailing comma) only when state exists AND country exists AND `country.state_required`; country name shown when present. |

## Unknown / not verified

- No Odoo Python/JS tests ship with the addon at the pin, and no differential run
  was made; expected values are transcribed from the source.
- The exact `getBgImageURLFromURL` contract for non-`url(...)` values beyond
  `"none"` is not fully established here; the port returns plain non-empty
  values as-is and treats `"none"` as missing (matches the observed
  `cover_properties` shape and the placeholder fallback).
- Localized date/time formatting depends on `localization.dateTimeFormat` and
  the mass_mailing formatter runtime; not ported.
- The mass_mailing builder's record-snapshot contract (how `fields`,
  `getSnippetName` and `additionalRenderingContext` are invoked) is assumed
  from the source but not runtime-verified.

## Intentional differences

- Odoo `False` is `null` in data shapes.
- `getEventCoverUrl` returns the placeholder on invalid JSON instead of throwing
  (defensive). Odoo's `JSON.parse` would throw on malformed
  `cover_properties`.
- The address formatter is exposed as pure functions (`formatEventAddressParts` /
  `formatEventAddress`) rather than a QWeb template render; the rendered text
  spacing follows the template's semantic parts.

## Evidence

- Source: `odoo-old/addons/website_mass_mailing_event/__manifest__.py`,
  `static/src/builder/options/event_snapshot_snippet_info.js`,
  `static/src/snippets/s_event_snapshot.xml`,
  `static/src/snippets/snippet_categories.xml` (pinned 67611077d3ee).
- Tests: `packages/addon-website-mass-mailing-event/tests/event-snapshot.test.ts`.
- `bun check` in the package: no type errors in 3 files.
- `bun test` in the package: 23 pass, 0 fail across 1 file.
