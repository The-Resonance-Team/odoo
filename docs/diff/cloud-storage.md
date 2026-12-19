# Cloud storage

## Scope

Odoo 20 `cloud_storage` moves chatter attachments out of the database: an
attachment of type `cloud_storage` keeps only a blob URL, the web client
uploads the file directly to the provider with a signed upload info, and the
server redirects downloads to a signed URL. The addon itself is the shared
layer: `ir.attachment` metadata and migration, the `res.config.settings` save
flow, the session payload, the recording feature flag and the web-client
upload/text decisions. The providers are separate addons (`cloud_storage_azure`,
`cloud_storage_google`) and are not ported here.

The rewrite adds `packages/addon-cloud-storage`: one root entry point,
`packages/addon-cloud-storage/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-cloud-storage` sits in tier 3, above `addon-mail` (tier 2) and
`addon-base` (tier 1), which is where the Odoo addon's dependencies
(`base_setup`, `mail`) put it; it currently imports no addon package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/cloud_storage/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-cloud-storage` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. Network clients, ORM writes and controllers are out of scope.

## Method mapping

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Expiry attributes | `17-18` | `CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY`, `CLOUD_STORAGE_DOWNLOAD_URL_TIME_TO_EXPIRY` | **Ported** as constants: both 300 seconds. |
| `type` selection | `20-23` | none | **Out of scope**: storage; the `set url` ondelete is ORM behavior. |
| `_to_http_stream` | `25-44` | `planCloudStorageHttpStream`, `computeDownloadStreamMaxAge` | **Ported** for the decision: no download info falls back to the super stream; a forced download is a fetch of the bytes; otherwise a redirect cached until ten seconds before expiry, only when the provider reports a `time_to_expiry` (a present zero is kept). The HTTP request and the `Stream` construction are the caller's. |
| `_get_download_info` | `46-50` | `shouldGenerateCloudStorageDownloadInfo` | **Ported**: only a cloud storage attachment with a usable configuration generates download info. `ensure_one` and the provider call are the caller's. |
| `_post_add_create` | `52-64` | `planPostAddCreateAttachment` | **Ported** for the values: no flag does nothing, a missing provider raises, otherwise the write preserves the mimetype, clears the raw data, sets the cloud storage type and the generated URL. Odoo case: `tests/test_ir_attachment.py` `test_post_add_create_preserves_mimetype`. |
| `_migrate_remote_to_local` | `66-83` | `planMigrateRemoteToLocal`, `formatCloudStorageMigrationError` | **Ported** for the decision: a non-cloud attachment delegates to the super migration; a non-200 response is a validation error carrying the id, code and reason; a 200 response becomes a binary attachment without URL. The HTTP request, `raise_for_status` and the raw write are the caller's. |
| `_generate_cloud_storage_blob_name` | `85-91` | `generateCloudStorageBlobName` | **Ported**: `{id}/{uuid}/{name}`; the UUID (`uuid.uuid4()`) is the caller's. |
| `_generate_cloud_storage_url` | `94-101` | none | **Out of scope**: provider hook raising `NotImplementedError`; implemented by the provider addons. |
| `_get_cloud_storage_download_url_time_to_expiry` | `103-107` | `getCloudStorageDownloadUrlTimeToExpiry` | **Ported**: the context override wins, else the record default. |
| `_generate_cloud_storage_download_info` | `109-121` | none | **Out of scope**: provider hook (signed URL generation). |
| `_generate_cloud_storage_upload_info` | `123-139` | none | **Out of scope**: provider hook. |
| `_get_cloud_storage_unsupported_models` | `141-148` | `collectUnsupportedAttachmentModels` | **Ported** for the set logic: the mail main attachment descendants always, the documents mixin descendants and `documents.document` when documents is installed. The registry descendant lookups are the caller's; order is not significant (`list(set)`). |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and `DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE` | `22-39`, `6` | `DEFAULT_CLOUD_STORAGE_MIN_FILE_SIZE` | **Ported** for the constant (20MB); the fields are storage. |
| `_setup_cloud_storage_provider` | `41-47` | `planSetCloudStorageValues` (`setupProvider`) | **Ported** as the decision only: the base method does nothing, and the provider overrides make HTTP requests. |
| `_get_cloud_storage_configuration` | `49-55` | `selectProviderConfiguration` | **Ported** for the dispatch: the base returns `{}`; each provider returns its values only when all are set (`cloud_storage_azure/models/res_config_settings.py:45-56`, `cloud_storage_google/models/res_config_settings.py:98-107`). The provider implementations are out of scope. |
| `_check_cloud_storage_uninstallable` | `57-62` | `planSetCloudStorageValues` (`checkUninstallable`) | **Ported** as the trigger decision; the SQL and the UserError are the caller's. |
| `get_values` | `65-69` | `minFileSizeMegabytes` | **Ported**: the stored bytes shown in MB, with the 20MB default. |
| `set_values` | `71-85` | `planSetCloudStorageValues`, `minFileSizeBytes`, `SET_CLOUD_STORAGE_VALUES_ERROR_MESSAGES` | **Ported** as an ordered plan: uninstall check, byte-size write, the configure error that stops the save, provider setup, upload-flag clear. The `ir.config_parameter` writes and the raise are the caller's. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `session_info` | `10-16` | `computeCloudStorageSessionInfo` | **Ported**: both keys only with a configured provider and the upload flag; the minimum size defaults to 20MB and a configured zero is kept; the unsupported models come from the attachment helper. The parameter reads and the JSON payload are the caller's. |

### `discuss.channel` (`models/discuss_channel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_has_recording_feature` | `9-12` | `hasRecordingFeature` | **Ported**: the super value or a non-empty configuration. Odoo case: `tests/test_rtc.py` `test_recording_requires_cloud_storage_configuration`. The super implementations are the caller's. |

### Web client (`static/src`)

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TEXT_THUMBNAIL_SIZE` and the range header | `core/common/attachment_model_patch.js:5`, `82-93` | `TEXT_THUMBNAIL_SIZE`, `getCloudTextFetchHeaders` | **Ported**: 4096 bytes; a thumbnail asks for `bytes=0-4095`. The fetch and the blob URL are the caller's. |
| `isCloudText` | `core/common/attachment_model_patch.js:15-18` | `isCloudText` | **Ported**: a text attachment in the cloud, except HTML. Odoo case: `static/tests/attachment_list.test.js`. |
| `isCloudTextInViewer` | `core/common/attachment_model_patch.js:19-22` | `isCloudTextInViewer` | **Ported**: cloud text in the viewer, except JSON. |
| `defaultSource`, `textThumbnailUrl` | `core/common/attachment_model_patch.js:23-34` | none | **Out of scope**: the blob URL lifecycle; the predicates they branch on are ported. |
| `_fetchCloudText`, `loadCloudText*`, `unloadCloudText`, `delete` | `core/common/attachment_model_patch.js:35-98` | none | **Out of scope**: fetch, blob slicing and object URL lifecycle. |
| Upload response handler | `core/public_web/attachment_upload_service_patch.js:37-60` | `classifyCloudUploadResponse`, `CLOUD_UPLOAD_RESPONSE_MESSAGES` | **Ported** for the branching: 403 first (expired token or not allowed), then the provider expected status (Google 200, Azure 201). The XHR and notifications are the caller's. |
| `_upload` cloud decision | `core/public_web/attachment_upload_service_patch.js:86-101` | `shouldUploadToCloudStorage` | **Ported**: no AI agent, a session minimum size, a strictly larger file and a supported thread model. |
| `_buildFormData` | `core/public_web/attachment_upload_service_patch.js:103-109` | none | **Out of scope**: appends `cloud_storage` to the form data; the transport is the caller's. |

### Controllers

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_make_zip`, `mail_attachment_upload` | `controllers/attachment.py:10-35` | none | **Out of scope**: controller; forces the download context for ZIP files and appends the upload info to the JSON response. |
| Recording routing and completion | `controllers/rtc.py` | none | **Out of scope**: controller; SFU JWT checks, artifact creation and upload confirmation. |

## Intentional differences

- The functions return plans (values to write, branches to take) instead of
  writing or raising. The caller performs the writes, the HTTP calls and the
  exceptions, in Odoo's order.
- Error codes and English message constants replace translated exceptions;
  the caller renders them in the user language.
- Provider configuration selection is a flat map lookup. Odoo's override
  chain goes through `super`, and the Azure override
  (`cloud_storage_azure/models/res_config_settings.py:45-48`) is missing the
  call parentheses, so it returns the bound method (truthy) when another
  provider is selected. The helper returns the intended value, like the
  Google override (`cloud_storage_google/models/res_config_settings.py:98-101`).
- `collectUnsupportedAttachmentModels` returns insertion order; Odoo's
  `list(set)` order is arbitrary. Both are order-insignificant.
- The migration plan is computed after `raise_for_status`; an HTTP error
  response is raised by the caller, not modelled as a plan branch.
- The blob UUID and the downloaded bytes are caller inputs.
- The JavaScript getters become predicates; the blob URL lifecycle stays in
  the web client.

## Unknown

- The super implementations of `discuss.channel._has_recording_feature`
  (mail and others).
- Provider URL formats, signing and any configuration completeness beyond
  the Azure and Google overrides read here.
- The recording controller behavior (JWT validation, artifact and attachment
  creation) beyond what `tests/test_rtc.py` shows.
- The web client's blob fetching, viewer rendering and thumbnail slicing
  beyond the pure predicates.