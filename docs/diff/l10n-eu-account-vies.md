# VAT VIES validation behavior

`packages/addon-l10n-eu-account-vies` ports the pure part of Odoo 20's
`l10n_eu_account_vies`. The public entry point is
`packages/addon-l10n-eu-account-vies/index.ts`; every module under `lib/` stays
private. The functions take plain values (VAT strings, flags, ids, IAP
responses) and return the decisions of Odoo's field computes, request builders
and data changes. Recordsets, ORM fields, HTTP calls, hash signing, views, cron
records and translations are not ported, so no database or network behavior is
claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's source or its tests; "Unknown" means no
evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_commercial_fields` | `models/res_partner.py:26-28` | `viesCommercialFields` | **Ported, verified**: appends `vies_valid` without mutating the base list. ORM propagation to contacts is a gap. |
| `_compute_perform_vies_validation` | `models/res_partner.py:30-41` | `performViesValidation` | **Ported, verified** for same/other country, case-insensitive prefix, no VAT, VIES disabled and no company fiscal country. The `company` context dependency is an input. |
| `_compute_vies_valid` | `models/res_partner.py:43-58` | `planViesValidity` | **Ported, verified** for the no-company guard, unusable VAT, parent/child inheritance in one batch (Odoo `test_vies_valid_child_computed_before_parent_in_batch`), parent outside the batch, different parent VAT and stable parent-first order. The IAP call and ORM assignment are inputs and outputs. |
| `_get_iap_vies_credentials` | `models/res_partner.py:60-96` | `planIapViesCredentials` | **Ported, verified** for dummy values in tests or without the cron, reuse, generation and the fresh-cursor recheck. `uuid`/`secrets` generation and the cursor are caller inputs. |
| `_get_iap_vies_endpoint` | `models/res_partner.py:98-105` | `resolveIapViesEndpoint` | **Ported, verified** for the demo default, production default, configured values, unknown and empty values. `get_str` default semantics are preserved; it throws an `Error` instead of `UserError`. |
| `_check_vies_validity_iap` request | `models/res_partner.py:107-125` | `buildViesValidityPayload` | **Ported, verified** for the six form values and the webhook URL. `requests.post`, the 20 s timeout, `raise_for_status` and the `hash_sign` token are **Gap** / out of scope. |
| `_check_vies_validity_iap` response | `models/res_partner.py:126-134` | `viesCheckStatus` | **Ported, verified** for a status, an empty status and a missing status. A request exception maps to `fault` in the caller. |
| `_cron_check_vies_validity_iap` | `models/res_partner.py:136-148` | `groupPartnersByVat`, `planViesUpdate` | **Ported** for grouping by the response VAT keys and applying the status to the group. `_read_group` row order is unspecified in Odoo; the port fixes response-key and input order. The cron record is out of scope. |
| `_check_vies_update_iap` | `models/res_partner.py:150-167` | `buildViesUpdatePayload`, `viesUpdateStatuses` | **Ported** for the three form values and the empty response on failure. The HTTP call and 10 s timeout are **Gap**. |
| `_update_vies_status` | `models/res_partner.py:169-180` | `viesStatusUpdate` | **Ported, verified** for `valid`, `unassigned`, `pending`, `fault` and an unknown status. `_message_log_batch` is a gap; the message is the English source of the translation. |
| `_get_vat_required_valid` | `models/res_partner.py:182-192` | `vatRequiredValid` | **Ported, verified** for an EU company, a foreign fiscal position, a non-EU company without one, a missing company country and VIES not applying. The base `has_vat` is an input. |
| `create`, `write` import guard | `models/res_partner.py:194-205` | `shouldResetViesOnImport` | **Ported** as the decision to skip the compute. `remove_to_compute` is a gap. |
| `_create_contact_parent_company` | `models/res_partner.py:207-212` | `planParentCompanyVies` | **Ported** as the copy plan. Parent creation and `remove_to_compute` are gaps. |
| `uninstall_hook` | `__init__.py:5-7` | `viesUninstallPlan` | **Ported** as the search domain and written values. Running the search and write is a gap. |
| `_compute_has_foreign_fiscal_position` | `models/res_country.py:9-17` | `companyDomain`, `hasForeignFiscalPositionDomain`, `HAS_FOREIGN_FISCAL_POSITION_LIMIT` | **Ported** as the `account.fiscal.position` domain, the company domain (`odoo/orm/models.py:3339-3349`) and `limit=1`. The search result and the technical field are gaps. |
| `webhook_update_vies` | `controllers/webhook.py:12-23` | `planViesWebhookUpdate`, `VIES_WEBHOOK_TOKEN_MISMATCH` | **Ported** as the search domain and status update after a verified token. Token verification (`verify_hash_signed`), superuser access and the HTTP route are **Out of scope** (framework crypto and HTTP). |
| `vies_valid`, `perform_vies_validation`, `has_foreign_fiscal_position` fields | `models/res_partner.py:17-24`, `models/res_country.py:7` | none | **Out of scope**: ORM storage, compute/store wiring, tracking and views. |
| `data/ir_cron.xml`, `data/neutralize.sql`, `views/`, `i18n/` | addon files | none | **Out of scope**: ORM data loading, SQL neutralization, views and translations. |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-eu-account-vies/tests/`:
the VIES applicability decision, the batch validity plan including the
parent-before-child case, the status-to-message mapping, the IAP credential
plan, the endpoint selection and its error, both request payloads, the
response status fallback, the cron grouping and update plan, the webhook
search plan, the uninstall plan and the foreign fiscal position domain.

Unknown or not implemented:

- The real IAP service: status vocabulary beyond the handled strings, retries,
  network errors and the JSON shape. `viesCheckStatus` follows Odoo's
  no-status fallback only.
- `hash_sign` / `verify_hash_signed` token generation and verification,
  `web.base.url` resolution, the HTTP controller and its CSRF/auth settings.
- ORM behavior: stored compute wiring, `remove_to_compute`,
  `_message_log_batch`, commercial-field propagation to contacts, the fresh
  cursor and concurrency.
- Parent chains deeper than one level: Odoo reads `parent_id.vies_valid`,
  which may recurse; the batch plan models one parent level with explicit
  current values.
- Translations and views.

Evidence: `odoo-old/addons/l10n_eu_account_vies/` (models, controller,
`__init__.py`, data and tests), `odoo-old/odoo/orm/models.py:3339-3349`,
`odoo-old/odoo/addons/base/models/res_partner.py:942-945` and the tests under
`packages/addon-l10n-eu-account-vies/tests/`.