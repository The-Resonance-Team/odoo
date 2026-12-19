# Base setup

## Scope

Odoo 20 `base_setup` is the hidden, auto-installed addon that extends the
settings screen: company information and root-company computeds, the settings
window actions, the web user creation helper, the `show_effect` session flag
and the KPI provider hooks used by the database list.

The rewrite adds `packages/addon-base-setup`: one root entry point,
`packages/addon-base-setup/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-base-setup` sits in tier 2, above `addon-base` (tier 1).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_setup/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-base-setup` and unit-tested; it does
not mean the ORM wiring, views, data, controllers or DML around it are ported.

## Method mapping

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields, related fields and the `company_id` default | `11-43` | none | **Out of scope**: storage, related fields and module toggles; the settings form is a view. |
| `open_company` | `45-53` | `buildCompanyAction` | **Ported**: the window action values opening the current company form in the current target. No Odoo test; values transcribed from the source. |
| `open_new_user_default_groups` | `55-76` | `buildDefaultUserGroupsAction` | **Ported** for the action payload. The `base.default_user_group` lookup, the creation of the group (named "Default access for new users") and of its `ir.model.data` row are ORM writes left to the caller. `tests/test_default_group.py` only exercises the group's implied ids, which is out of scope. |
| `_prepare_report_view_action` | `78-86` | `buildReportViewAction` | **Ported**: the `ir.ui.view` form action given the resolved template id; `env.ref` is the caller's. |
| `edit_external_header` | `88-91` | `editExternalHeader` | **Ported**: `False` without an external report layout, otherwise the layout key resolved through the caller's resolver and the report view action. No Odoo test. |
| `_compute_company_count` | `95-99` | none | **Out of scope**: `search_count` on companies. |
| `_compute_active_user_count` | `101-105` | none | **Out of scope**: `search_count` on non-share users. |
| `_compute_language_count` | `107-111` | none | **Out of scope**: `res.lang.get_installed`. |
| `_compute_company_informations` | `113-128` | `computeCompanyInformations` | **Ported**: the exact address text block (street, street2, zip, city, state, country, then the vat label and vat). The related display names and the translated `_('VAT')` label are inputs. No Odoo test; values transcribed from the source expressions, including the double space before the VAT number. |
| `_compute_is_root_company` | `130-133` | `isRootCompany` | **Ported**: no parent company means root. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `web_create_users` | `12-37` | `planWebCreateUsers`, `buildDeactivatedUserDomain`, `DISCUSS_REQUIRED_ERROR` | **Ported** for the plan: the Discuss-field guard, the deactivated-user search domain, the reactivation ids, the done normalized emails, the raw-email set difference and the create values (login, name fallback, email, active). The search callback (run with `active_test=False`), the writes, the creates and the `signup_valid` context are the caller's; the email parser is caller-supplied (see Unknown). No direct Odoo test. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `session_info` | `9-14` | `showEffectSessionInfo`, `SHOW_EFFECT_PARAMETER` | **Ported** for the flag: a non-internal user adds nothing, an internal user gets the boolean of the `base_setup.show_effect` parameter. The `super()` payload, the group check and the sudo config lookup are the caller's. `data/base_setup_data.xml` seeds the parameter to `True`; a missing parameter reads as false. |

### `kpi.provider` (`models/kpi_provider.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_kpi_summary` | `8-25` | `defaultKpiSummary` | **Ported**: the base hook returns an empty list; other modules override it. |

### `KpiController` (`controllers/kpi.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_kpi_providers` | `20-71` | `planKpiProviders` | **Ported** for the hook parsing and filtering: split at the first colon, invalid path and empty function name and non-callable warnings in Odoo's order, import failures kept separate, valid providers in manifest order. The manifest scan, the imports and the `@cache` are the caller's. Odoo case: `test_kpi_controller.py` `TestKpiProviderLoading.test_get_kpi_providers_parsing_and_filtering`. |
| `_db_kpi_summary` version guard | `94-100` | `isDatabaseVersionCompatible` | **Ported**: the installed `base` version must start with the release series; a mismatched database behaves as if it did not exist. Odoo case: `KpiTest.test_get_kpi_summary_with_version_mismatch`. |
| `_db_kpi_summary` provider loop | `107-124` | `collectKpiProviderSummaries` | **Ported**: results are extended in provider order, and a raising provider records `{addon, kpi_provider, message}` without aborting the rest. The cursor rollback in the `finally` is the caller's. Odoo case: `KpiTest.test_get_kpi_summary_partial_provider_failure`. |
| `_db_kpi_summary` connection, version SQL, API key, users SQL and result | `74-93`, `95-106`, `126-145` | none | **Out of scope**: database connection, SQL, API-key check and the plain assembly of the ported parts. |
| `KpiController.kpi_summary` credential guard | `166-167` | `checkCredentialsLimit`, `MAX_KPI_CREDENTIALS` | **Ported**: more than 500 credentials is refused with "Too many credentials". Odoo case: `KpiTest.test_get_kpi_summary_limits_credentials_count`. |
| `KpiController.kpi_summary` route and fan-out | `148-165`, `169-177` | none | **Out of scope**: the HTTP route, the per-database exception logging and the result map. |

### `BaseSetup` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `base_setup_data` | `10-51` | none | **Out of scope**: the erp-manager access check belongs to the authorization layer; the counts are SQL and the pending-user action is ORM. |
| `base_setup_is_demo` | `53-59` | none | **Out of scope**: a `search_count` on demo modules; the return value is the boolean of the count. |

### Odoo tests

| Odoo 20 test | Rewrite evidence | Status |
| --- | --- | --- |
| `tests/test_kpi_controller.py` | `packages/addon-base-setup/tests/kpi.test.ts` | **Ported** for the provider parsing/filtering, partial provider failure, version mismatch and credential limit cases; the HTTP and database parts are out of scope. |
| `tests/test_res_config.py` | none | **Out of scope**: settings execution and module install/uninstall side effects. |
| `tests/test_default_group.py` | none | **Out of scope**: `res.groups` implied ids on user creation. |
| `tests/test_res_config_doc_links.py` | none | **Out of scope**: HTTP checks of documentation links in views. |

## Intentional differences

- Messages are English strings; Odoo translates with `_` and logs with
  Python `%r`, approximated here with single quotes. The KPI summary and its
  error entries keep Odoo's snake_case JSON keys.
- `planWebCreateUsers` walks the emails in input order instead of Python set
  order, so the created users are deterministic; each raw email still creates
  at most one user.
- `done` is `(string | null)[]`: `mapped('email_normalized')` keeps falsy
  values, null included.
- Functions return values and plans; writes, creates, user activation and the
  cursor rollback are caller-side.
- `editExternalHeader` takes the xml-id resolver as a callback instead of an
  external layout record.

## Unknown

- The exact behavior of `parse_contact_from_email` and `email_normalize`
  (odoo/tools/mail.py): the parser is caller-supplied and the tests use a
  simplified one.
- `ir.config_parameter.get_bool` semantics for a missing parameter are the
  caller's; the data file seeds `True`.
- The real KPI manifest scan, import mechanics and the release series value.
- Which deployed modules override `kpi.provider.get_kpi_summary`; only the
  base hook is ported.
