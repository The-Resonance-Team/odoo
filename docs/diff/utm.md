# UTM

Status of the `utm` slice: the UTM mixin, the name uniqueness helpers, the model defaults and checks, and the cookie dispatch decision. Reference: Odoo 20.0 at `67611077d3ee`.

The behavior lives in `packages/addon-utm` (entry point `index.ts`, implementation private under `lib/`). The addon tier is declared in `.dependency-cruiser.cjs` (tier 2, a peer of `addon-hr`; the package imports no addon today).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

## utm.mixin (`utm_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `40-72` | `planUtmDefaults` | **Ported**: the campaign/source/medium defaults are resolved per field with their fallbacks. The ORM default mechanism is the caller's. |
| `tracking_fields` | `74-87` | `trackingFields` | **Ported**: the tracked field names per model. |
| `_tracking_models` | `89-95` | `trackingModels` | **Ported**: the model names that carry tracking fields. |
| `_get_unique_names` | `132-191` | `getUniqueNames` | **Ported**: the per-model name suffixing keeps names unique. Searches are the caller's. |
| `_split_name_and_count` | `193-207` | `splitNameAndCount` | **Ported**: trailing count parsing. |
| `_find_or_create_record` | the mixin create helper | `planFindOrCreateRecord` | **Ported** as a plan; the ORM search/create is the caller's. |

## utm models (`utm_source.py`, `utm_medium.py`, `utm_campaign.py`, `utm_tag.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_generate_name` | `utm_source.py:25-41` | `generateSourceName` | **Ported**: the source name from the request/website context. |
| `_unlink_except_utm_source_record` | `utm_source.py:43-59` | `checkProtectedUtmUnlink` | **Ported**: the unlink of a protected source is refused. |
| `_unlink_except_utm_medium_record` | `utm_medium.py:29-45` | `checkProtectedUtmUnlink` | **Ported** through the same check. |
| defaults and tag colors | various | `campaignDefaults`, `tagColorFromDraw`, `UTM_*_DEFAULTS` | **Ported**: the stage/medium defaults and the tag color bounds. The random draw stays the caller's. |

## ir.http (`ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_utm_domain_cookies` / `_set_utm` | `10-21` | `planUtmRef` | **Ported** as the cookie dispatch decision. `Response.load`, `set_cookie` and the request object stay in the caller. |

## Unknown

- Runtime parity with Odoo: no differential run against a live Odoo.
- Translations, the session/request objects, the cookie serialization and the HTTP layer.
- ORM searches, creates and writes: every plan takes the resolved rows.
- Multi-company and multi-website contexts beyond the plain values.

## Intentional differences

- Odoo's `False` is `null`; ids are `bigint`.
- Plans return plain values instead of writing records.
- The random draw and the request/website context are inputs.

Evidence: `odoo-old/addons/utm/models/`, `odoo-old/addons/utm/tests/`.