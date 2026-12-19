# Cloud storage Azure

## Scope

Odoo 20 `cloud_storage_azure` is the Azure Blob Storage provider of
`cloud_storage`: chatter attachments become blobs, the web client uploads
directly with a signed upload info, downloads are redirected to a signed URL,
and the addon validates the Azure settings, caches a user delegation key and
guards uninstall while Azure attachments remain. It also ships a manual blob
cleanup script.

The rewrite adds `packages/addon-cloud-storage-azure`: one root entry point,
`packages/addon-cloud-storage-azure/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-cloud-storage-azure` sits in tier 4, above
`addon-cloud-storage` (tier 3), matching the Odoo manifest
(`"depends": ["cloud_storage"]`). It imports `@odoo/addon-cloud-storage` for
the shared expiry constants, blob name and download expiry context helper.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/cloud_storage_azure/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-cloud-storage-azure` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or HTTP
calls around it are ported. Network clients, ORM writes and controllers are out
of scope.

## Method mapping

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CloudStorageAzureUserDelegationKeys` | `13` | `CachedUserDelegationKeyValue`, `CachedUserDelegationKeyError` | **Ported** as the cache value types: a key or a cached error. The module-level dict is the caller's. |
| `get_cloud_storage_azure_user_delegation_key` | `16-59` | `planUserDelegationKeyCache`, `buildUserDelegationKeyConfig`, `planUserDelegationKeyInvalidation` | **Ported** for the cache decisions: the config is the provider configuration without `container_name` plus the sequence (`:32-35`); a cached error is raised first (`:37-38`); a key more than a day from expiry is reused (`:39-42`); otherwise a key is fetched for seven days (`:43-44`). Odoo cases: `tests/test_cloud_storage_azure.py` `test_get_user_delegation_key_success` (the key is reused after `invalidate_all` and the ORM cache invalidation, and refetched when the account changes) and `test_get_user_delegation_key_wrong_secret` (a 401 is cached). The `ir.config_parameter` reads and the raise are the caller's. |
| URL pattern | `65-67` | `AZURE_BLOB_URL_PATTERN` | **Ported**: the 3-24 character account name and 3-63 character container name rules, and a blob name without `?`. Odoo case: `test_azure_url_validation`. |
| `_get_cloud_storage_azure_info` | `69-77` | `parseAzureBlobUrl`, `formatAzureBlobUrlError` | **Ported**: fullmatch and `unquote` the blob name; `null` replaces the ValidationError, whose message is the second helper. Odoo case: `test_azure_url_validation`. |
| `_generate_cloud_storage_azure_url` | `79-83` | `generateAzureBlobUrl` | **Ported**: `https://{account}.blob.core.windows.net/{container}/{quote(blob)}`, slashes kept. The `ir.config_parameter` reads are the caller's. |
| `_generate_cloud_storage_azure_sas_url` | `85-87` | `generateAzureSasUrl` plus the SAS in `planAzureDownloadInfo`/`planAzureUploadInfo` | **Ported** for the URL composition; the user delegation key fetch is the caller's. |
| `_generate_cloud_storage_url` | `90-94` | `planAzureCloudStorageUrl` | **Ported** as a plan: another provider delegates to the super hook, Azure generates the blob name then the URL. |
| `_generate_cloud_storage_download_info` | `96-112` | `planAzureDownloadInfo` | **Ported** as a plan: the read SAS carries `cache_control='private, max-age={t}'`, the mimetype as content type when set, and the content disposition only in the `download_attachments` context. Odoo case: `test_generate_sas_url`. |
| `_generate_cloud_storage_upload_info` | `114-127` | `planAzureUploadInfo` | **Ported** as a plan: the create SAS, a `PUT` of a `BlockBlob` with the mimetype as `Content-Type` when set, expected status 201. Odoo case: `tests/test_cloud_storage_azure_attachment_controller.py` asserts the upload info headers and status. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Provider selection and Azure fields | `23-43` | `AZURE_CONFIGURATION_PARAMETERS`, `AzureConfigurationValues` | **Ported** for the `config_parameter` mapping and the invalidate flag input; the fields and the view are storage. |
| `_get_cloud_storage_configuration` | `45-56` | `planAzureConfiguration` | **Ported** as a plan: another provider delegates to `super()`, Azure returns its five values only when all are set. |
| `_setup_cloud_storage_provider` | `58-82` | `buildSetupBlobInfo`, `planSetupProviderResponses` | **Ported** for the unique `0/{datetime}.txt` blob name and the response checks (upload 201, download 200, else a ValidationError with the response text). The HTTP requests are the caller's. |
| `_check_cloud_storage_uninstallable` | `84-98` | `planUninstallableCheck`, `AZURE_ATTACHMENT_URL_LIKE_PATTERN` | **Ported** for the decision and the SQL URL pattern; the query and the UserError are the caller's. |
| `set_values` | `100-105` | `planUserDelegationKeyInvalidation` | **Ported**: the checkbox increments `cloud_storage_azure_user_delegation_key_sequence`. The `ir.config_parameter` write is the caller's. |

### SAS utilities (`utils/cloud_storage_azure_utils.py`)

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `X_MS_VERSION` | `18` | `X_MS_VERSION` | **Ported** constant. |
| `sign_string` | `21-27` | `signString` | **Ported**: base64-decode the key, HMAC-SHA256, base64-encode. |
| `_to_utc_datetime` | `30-31` | `formatUtcDatetime` | **Ported**: `%Y-%m-%dT%H:%M:%SZ`. |
| `QueryStringConstants` | `34-60` | `QUERY_STRING_CONSTANTS` | **Ported** constant object. |
| `BlobQueryStringConstants` | `63-64` | `BLOB_QUERY_STRING_CONSTANTS` | **Ported** constant object. |
| `_BlobSharedAccessHelper` | `67-171` | internal `BlobSharedAccessHelper` in `lib/sas-query.ts` | **Ported**: insertion-ordered query parameters, the exact string-to-sign order, and `quote` on serialization. Private to the package. |
| `UserDelegationKey` | `174-204` | `UserDelegationKey`, `createUserDelegationKey` | **Ported** as a plain object type with all fields `null` initially. |
| `generate_blob_sas` | `207-324` | `generateBlobSas`, `BlobSasError`, `BLOB_SAS_ERROR_MESSAGES` | **Ported**: the argument validation texts, the policy id shortcut, the account key or user delegation key signature, and the token. Expected tokens were produced by running the Odoo helpers. |
| `ClientAuthenticationError` | `327-328` | `AzureAuthResponse` kind `client-authentication-error` | **Ported** as a response kind; the caller raises the ValidationError. |
| `get_user_delegation_key` | `331-415` | `buildUserDelegationKeyRequests`, `classifyAccessTokenResponse`, `classifyUserDelegationKeyResponse`, `parseUserDelegationKeyXml`, `planDelegationKeyCacheUpdate` | **Ported** for the request descriptors (OAuth client credentials token, user delegation key XML) and response classification: 401/403 is a client authentication error, other non-200 is a validation error, a connection error blames the account name, 200 parses the key. Only a success or a client authentication error is cached (`ir_attachment.py:54-58`). Odoo cases: `test_get_user_delegation_key_wrong_info` (a 400 is not cached) and `test_get_user_delegation_key_wrong_secret` (a 401 is). The HTTP calls are the caller's. |

### Uninstall and data

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `uninstall_hook` | `__init__.py:6-17` | `planUninstall` | **Ported**: when the provider is Azure, check for remaining attachments then clear it; the five Azure parameters are always removed. Odoo cases: `test_uninstall_fail`, `test_uninstall_success`. The unlink and the writes are the caller's. |
| `neutralize.sql` | `data/neutralize.sql:1-7` | `AZURE_UNINSTALL_PARAMETER_KEYS` | **Ported** as the parameter list (the same five); the SQL is the caller's. |
| Settings view | `views/settings.xml` | none | **Out of scope**: view XML. |
| Translations | `i18n/` | none | **Out of scope**: translations; the English message constants are exported instead. |

### Cleanup script (`utils/cleanup_cloud_storage_azure.py`)

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `list_blob_urls` URL and pagination | `61-84` | `blobUrlFromName`, `hasNextBlobPage` | **Ported** for the quoted blob URL and the `NextMarker is None` stop condition (an empty marker keeps going). The HTTP listing and XML parsing are the caller's. |
| `split_every` | `87-92` | `chunkEvery` | **Ported**. |
| `get_blobs_to_be_deleted` | `95-108` | `collectUnusedBlobUrls` | **Ported** for the set difference in listing order; the XML-RPC search is the caller's. |
| `delete_blobs` response handling | `111-133` | `planDeleteBlobResponse` | **Ported**: 202 is a deletion (info), 404 already deleted (debug), anything else a warning. The threaded HTTP deletes and logging are the caller's. |

## Intentional differences

- The functions return plans (values to write, branches to take) instead of
  writing or raising. The caller performs the writes, the HTTP calls and the
  exceptions, in Odoo's order.
- Error codes and English message constants replace translated exceptions;
  the caller renders them in the user language. The SAS `ValueError` texts are
  preserved verbatim in `BLOB_SAS_ERROR_MESSAGES`.
- `_get_cloud_storage_configuration` returns `super()._get_cloud_storage_configuration`
  without calling it (`res_config_settings.py:48`), a bound method instead of
  a dict. `planAzureConfiguration` returns a `delegate` plan expressing the
  intended dispatch.
- A cached signed expiry that does not parse refetches the key instead of
  raising `ValueError` like `datetime.strptime`.
- `UserDelegationKey` snake_case attributes become camelCase fields; the XML
  parser reads the element names unchanged.
- The key XML is parsed with regular expressions instead of `lxml`; entity
  references are not decoded, which the Azure id/date/base64 values do not
  need.
- HTTP responses are caller-supplied status and text; a connection error is an
  input flag instead of a caught `requests.exceptions.ConnectionError`.
- `quote`/`unquote` are reimplemented with Python's semantics (UTF-8,
  uppercase escapes, `/` safe by default, replacement on invalid UTF-8).
- The upload info is camelCased (`responseStatus`); the caller maps it to the
  wire key `response_status`.
- `hasNextBlobPage` takes the marker text; Odoo reads `.text` from the
  `NextMarker` element and would raise if the element were missing.
- The URL pattern matches ASCII digits only, like the Azure naming rules;
  Python's `\d` also matches other Unicode decimal digits.

## Unknown

- Azure server behavior: blob permissions, SAS acceptance and the user
  delegation key response beyond the fields read here.
- The real Azure credential lifecycle: tenant/client validity and secret
  rotation.
- The settings view behavior and the translations.
- The cleanup script's behavior against a live Odoo and container beyond the
  source read here.
