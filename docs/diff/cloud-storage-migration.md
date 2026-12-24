# Cloud storage migration

## Scope

Odoo 20 `cloud_storage_migration` extends `ir.attachment` and
`res.config.settings` to migrate locally stored attachment binaries to a cloud
storage provider, and adds a SQL-view report of attachment sizes per model.
This slice adds the pure behavior in `packages/addon-cloud-storage-migration`:
one root entry point, `packages/addon-cloud-storage-migration/index.ts`, with
`lib/` private. Tests import only that root file. The package imports no other
package, so it sits in tier 1 of `.dependency-cruiser.cjs`.

The addon depends on `cloud_storage` (not in this repo). Its provider hooks
(`_generate_cloud_storage_url`, `_generate_cloud_storage_upload_info`,
`_get_cloud_storage_unsupported_models`) stay with the caller; the port takes
their results as plain inputs.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/cloud_storage_migration/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-cloud-storage-migration` and
unit-tested; it does not mean the ORM wiring, SQL, HTTP upload or DML around it
is ported.

## Method mapping

### `cloud.storage.migration.report` (`models/cloud_storage_migration_report.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `init` (SQL view) | `30-66` | none | **Out of scope**: DDL over `ir_attachment`, `message_attachment_rel` and `ir_model`. |
| `_compute_res_model_name` | `68-73` | `computeResModelName` | **Ported, verified** for a known model name and the `unknown` fallback. |
| `_compute_has_attachment_rel` | `75-80` | `hasAttachmentRelation` | **Ported, verified** for a relational field to `ir.attachment`, a relational field to another model, a non-relational field and no fields. The registry lookup is the caller's. |
| `_compute_all_to_migrate` | `82-86` | `isModelToMigrate`, `parseModelNames` | **Ported, verified** for a configured known model and an unconfigured or unknown one. The `ir.config_parameter` read is the caller's. |
| `_compute_message_to_migrate` | `88-92` | `isModelToMigrate`, `parseModelNames` | **Ported, verified** by the same tests; the parameter read is the caller's. |
| `get_progress` | `94-98` | `computeMigrationProgress` | **Ported, verified** for zero, percentages, the maximum fallback to 1, and a minimum above the maximum (100). The SQL read is the caller's. |

### `ir.attachment` migration (`models/ir_attachment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_migrate_local_to_cloud_storage` validation | `24-29` | `validateAttachmentMigration` | **Ported, verified** for a migratable attachment, a non-binary type (checked first) and a missing stored file name. |
| `_migrate_local_to_cloud_storage` upload status | `30-39` | `checkUploadStatus` | **Ported, verified** for the expected status and a failure carrying the HTTP code. The provider URL/upload info and the HTTP request are gaps. |
| `_migrate_local_to_cloud_storage` write | `40-44` | `getMigrationWriteValues` | **Ported, verified** for the cloud storage type, the kept mimetype and `raw: false`. The ORM write is the caller's. |
| `_cron_migrate_local_to_cloud_storage` configuration | `53-72` | `resolveMigrationConfiguration`, `resolveMaxAttachmentId` | **Ported, verified** for the required provider, the size defaults, configured sizes, trimmed/known model lists, the no-model error and the maximum-id fallback. The ICP reads and `set_int` are gaps. |
| `_cron_migrate_local_to_cloud_storage` time budget | `79-91` | `computeMigrationTimeLimit` | **Ported, verified** for the 120 fallback, the HTTP limit, a cron worker's positive `limit_time_real_cron`, and zero or negative cron limits. The clock and logging are gaps. |
| `_cron_migrate_local_to_cloud_storage` model clause | `93-98`, `126` | `matchesModelSelection` | **Ported, verified** for a message model with and without a mail message, an all-attachments model, and a model in neither list. SQL building is a gap. |
| `_cron_migrate_local_to_cloud_storage` documents clause | `100-105`, `130` | none (`usedByDocuments` input) | **Gap**: the `documents.document` registry check and its NOT EXISTS subquery. |
| `_cron_migrate_local_to_cloud_storage` attachment query | `107-145` | `isMigrationCandidate`, `isOlderThanMinAge` | **Ported in part**, verified for the WHERE decisions: id range, binary/stored/no-url/no-res-field, unsupported models, file size range, the strict seven-day age cutoff, the documents flag and the model selection. SQL execution and the registry descendants lookup are gaps. |
| `_cron_migrate_local_to_cloud_storage` batch loop | `147-186` | `planBatchFile` | **Ported in part**, verified for the unlimited batch, accumulating under the maximum, stopping at the maximum, and committing a too-large first attachment. The requests session, upload, cron progress commits, timeout break and `cron._trigger()` are gaps. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_values` | `36-40` | `computeMigrationProgress` | **Ported** for the progress value (verified through `get_progress`); the `super()` values are the caller's. |
| `_compute_cloud_storage_migration_message_model_ids` | `42-48` | `computeMessageModelIds` | **Ported, verified** for an empty value (null), trimmed known models, and a non-empty value with no known model (empty selection, not null). The `ir.model` search is the caller's. |
| `_inverse_cloud_storage_migration_message_model_ids` | `50-51` | `joinModelNames` | **Ported, verified** against the expectation of `test_remove_message_model_from_settings`: both selected models join, and the link-command remainder joins to `res.partner`. The x2many command execution is the ORM's. |
| `_compute_cloud_storage_migration_all_model_ids` | `53-59` | `computeAllModelIds` | **Ported, verified** for an empty value and the raw-split search names. Odoo filters a tuple on :58 but searches the unfiltered split on :59; the port reproduces the search input. |
| `_inverse_cloud_storage_migration_all_model_ids` | `61-62` | `joinModelNames` | **Ported, verified** against the expectation of `test_remove_all_model_from_settings`. |
| `action_open_cloud_storage_migration_configurations` | `64-79` | `buildConfigurationAction`, `CONFIGURATION_PARAMETER_KEYS` | **Ported, verified** for the action type, model, view mode, target and the exact key domain. |

### Defaults

| Odoo 20 source | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `cloud_storage_migration_max_file_size` default | `data/data.xml` | `DEFAULT_MIGRATION_MAX_FILE_SIZE` | **Ported, verified** (1GB). |
| `cloud_storage_migration_max_batch_file_size` default | `data/data.xml` | `DEFAULT_MIGRATION_MAX_BATCH_FILE_SIZE` | **Ported, verified** (1GB). |
| `cloud_storage_min_file_size` default | `cloud_storage/models/res_config_settings.py:8` | `DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE` | **Ported, verified** (20MB). |
| `limit_time_real` fallback | `models/ir_attachment.py:79` | `DEFAULT_MIGRATION_TIME_LIMIT` | **Ported, verified** (120). |
| minimum attachment age | `models/ir_attachment.py:142` | `ATTACHMENT_MIN_AGE_DAYS` | **Ported, verified** (7, strict cutoff). |

## Gaps

- The report SQL view (`init`) is DDL and aggregation over storage tables.
- `_migrate_local_to_cloud_storage`: reading the stored file, the
  `cloud_storage` provider URL and upload info, the HTTP session upload and
  the final ORM write. The port returns the validation error, the upload
  status decision and the write values.
- `_cron_migrate_local_to_cloud_storage`: the I/O loop around the ported
  decisions: SQL execution, record browsing, the `requests` session, writing
  `cloud_storage_migration_min_attachment_id`, cron progress commits and
  rollback, the wall-clock timeout break and `cron._trigger()`.
- `_get_cloud_storage_unsupported_models` (from `cloud_storage`) is a
  registry descendants lookup; the port receives `unsupportedModels`.
- The `documents.document` registry check and the documents NOT EXISTS
  subquery; the port receives `usedByDocuments`.
- `assert_log_admin_access` on the cron and the report access rule
  (`security/ir.access.csv`): authorization layer.
- Views, menus, actions, cron XML, translations and the report security row:
  UI and data.
- `res.config.settings` field definitions, x2many compute/inverse/store
  plumbing, `ir.model` searches and config parameter writes: schema and ORM.

## Verified versus unknown

**Verified** by `packages/addon-cloud-storage-migration/tests/` (67 tests
across six files): model-list split/parse/join and membership, report model
name and attachment-relation computes and the migration progress arithmetic,
attachment validation, upload status and write values, the migration
configuration and its defaults, maximum attachment id resolution, the time
budget, batch decisions, model selection, the minimum-age cutoff, the full
candidate predicate with each exclusion, settings model computes, the inverse
joins of the Odoo settings tests and the configuration action. Expected values
are transcribed from the Odoo source and the named Odoo tests; no differential
run against a live Odoo is included.

**Unknown**: the exact `ir.config_parameter.get_int`/`get_str` coercions,
recordset ordering of `mapped('model')`, the real provider upload behavior,
the SQL view aggregation, the `documents` registry state, and the Odoo
web_save x2many command resolution (the port tests the inverse join the
commands end in).

## Intentional differences

- Odoo's `False` is `null` or an empty list; errors are returned as data
  (`{ code, attachmentId, status }`) instead of raising `ValidationError` or
  `UserError`, so the caller raises and translates.
- `parseModelNames` keeps first-seen order; Odoo collects a set.
- `computeAllModelIds` returns the raw split, including the empty string, to
  reproduce the all-model compute's search input.
- `isMigrationCandidate` takes the SQL's registry and date inputs as plain
  values instead of executing the query.

## Evidence

`odoo-old/addons/cloud_storage_migration/models/cloud_storage_migration_report.py`,
`ir_attachment.py`, `res_config_settings.py`, `data/data.xml`,
`tests/test_res_config_settings.py`, and the tests under
`packages/addon-cloud-storage-migration/tests/`.
