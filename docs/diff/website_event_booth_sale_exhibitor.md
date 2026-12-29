# Website event booth sale exhibitor

## Scope

Odoo 20 `website_event_booth_sale_exhibitor` is a small bridge between
`website_event_exhibitor` and `website_event_booth_sale`: it adds sponsor
fields to `event.booth.registration` and copies them to the booth when a paid
booth registration is confirmed.

The rewrite adds `packages/addon-website-event-booth-sale-exhibitor`: one
root entry point, `packages/addon-website-event-booth-sale-exhibitor/index.ts`,
with `lib/` private. Tests import only that root file. The addon tier order
is declared in `.dependency-cruiser.cjs`: the package sits in tier 6, above
`addon-event-booth-sale` (tier 5, the sale confirmation it extends).

The package has no runtime addon dependency: it takes plain data and composes
with the sale confirmation values at the caller. The ORM field storage, HTML
sanitization, mail, views and the frontend tour stay with the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_booth_sale_exhibitor/`). Line numbers
are that checkout's. This addon ships a website tour JS test but no Python
test; evidence is the source.

"Ported" means the pure body is in
`addon-website-event-booth-sale-exhibitor` and unit-tested; it does not mean
the ORM wiring, views, assets or tour are ported.

## Method mapping

### `event.booth.registration` (`models/event_booth_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Sponsor fields (`sponsor_name`, `sponsor_email`, `sponsor_phone`, `sponsor_subtitle`, `sponsor_website_description`, `sponsor_image_512`) | `10-15` | `SPONSOR_CONFIRMATION_FIELDS`, `SponsorBoothRegistrationSource`, `SponsorConfirmationValues` | **Ported** as the typed sponsor field contract and confirmation-value shape. The ORM field storage is in the database schema; `sponsor_website_description` is `Html(sanitize_overridable=True)` in Odoo and the runtime sanitizer is not ported (the pure port carries the value as-is). |
| `_get_fields_for_booth_confirmation` | `17-21` | `getBoothConfirmationFields` | **Ported**: the base sale confirmation fields extended with the six sponsor fields, in Odoo order. The `super()` base is supplied by the caller (normally `addon-event-booth-sale`'s `BOOTH_CONFIRMATION_FIELDS`). |
| Sponsor confirmation value copy | `event_booth_sale` `action_confirm` :50-57 (generic copy over the field list) | `sponsorConfirmationValues`, `withSponsorConfirmationValues` | **Ported** for the sponsor fields: each non-relational field is copied as-is. `withSponsorConfirmationValues` merges the base sale confirmation values with the sponsor values, mirroring the values written to the booth. The booth write, `action_confirm` control flow and pending-registration cancellation remain in the caller. |

### Manifest, assets and tour

| Odoo 20 item | Source | Status and evidence |
| --- | --- | --- |
| `__manifest__.py` (`auto_install: True`, depends on `website_event_exhibitor`, `website_event_booth_sale`) | `__manifest__.py` | **Out of scope**: module metadata and install wiring. The declared deps are verified against the manifest; the matching repo packages `addon-website-event-exhibitor` and `addon-website-event-booth-sale` are not present in this workspace, so no import dependency is declared. The tier placement respects `addon-event-booth-sale` (tier 5) and records the missing website bridge/exhibitor packages as a repo gap. |
| Website tour `website_event_booth_sale_exhibitor.js` | `static/tests/tours/website_event_booth_sale_exhibitor.js` | **Out of scope**: frontend tour/JS test asset (patches exhibitor tour steps to go through checkout/payment). |

## Gaps

- The ORM model extension, field storage and the booth write are not ported;
  this package carries only the pure confirmation-field extension and value
  mapping.
- `sponsor_website_description` is HTML with `sanitize_overridable=True` in
  Odoo; sanitization is a runtime concern and is not ported.
- The Odoo addon depends on `website_event_exhibitor` and
  `website_event_booth_sale`; neither has a package in this repo, so the dep
  is recorded but not import-enforced. `addon-event-booth-sale` exists and the
  tier placement is above it.
- No Odoo Python test exists for this addon (only a frontend tour). The port
  is derived from the source and unit-tested.
