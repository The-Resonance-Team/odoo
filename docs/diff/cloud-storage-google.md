# Cloud storage Google

## Scope

Odoo 20 `cloud_storage_google` is the Google Cloud Storage provider of
`cloud_storage`: attachments keep a
`https://storage.googleapis.com/{bucket}/{blob}` URL, downloads and uploads are
authorized with V4 signed URLs, and `res.config.settings` stores the bucket name
and the service-account JSON. This addon ports the pure behavior: URL parsing
and generation, the V4 signed URL construction up to the signature, the
credential cache decision, the settings values, the provider configuration,
the bucket setup decisions and the uninstall decisions. The google-auth client,
the HTTP requests, the ORM writes, the SQL, the views, the data files and the
web assets are not ported.

The rewrite adds `packages/addon-cloud-storage-google`: one root entry point,
`packages/addon-cloud-storage-google/index.ts`, with `lib/` private. Tests
import only that root file. It depends on `addon-cloud-storage` (tier 3) for
`CLOUD_STORAGE_UPLOAD_URL_TIME_TO_EXPIRY` and sits in tier 4 of
`.dependency-cruiser.cjs`, as the Odoo addon depends on `cloud_storage`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/cloud_storage_google/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-cloud-storage-google` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or DML
around it are ported. Network clients, ORM writes and controllers are out of
scope.

## Method mapping

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CloudStorageGoogleCredentials` cache | `15` | `planGoogleCredential` | **Ported** as the cache decision: reuse the cached credential when the parsed account info equals the cached account info, create otherwise. The cache dict keyed by database name and the credential object are the caller's. Evidence: `tests/credentials.test.ts`. |
| `get_cloud_storage_google_credential` | `18-28` | `parseGoogleAccountInfo`, `planGoogleCredential` | **Ported** for the `json.loads` of the parameter and the equality decision. `service_account.Credentials.from_service_account_info`, the `sudo()` read and the caching are the caller's. Evidence: `tests/credentials.test.ts` (key order does not matter, like Python dict equality). |
| `_cloud_storage_google_url_pattern` | `33` | `parseGoogleCloudStorageUrl` | **Ported**: a full match of `https://storage.googleapis.com/{bucket}/{blob}` where the bucket is Python `[\w\-.]+` (Unicode letters/digits/underscore, dot and dash) and the blob is `[^?]+`. Evidence: `tests/storage-url.test.ts` vectors from the same pattern in Python `re`. |
| `_get_cloud_storage_google_info` | `35-42` | `parseGoogleCloudStorageUrl` | **Ported**: `self.url or ''` (an unset url is invalid), the blob name is `unquote`d, and an invalid URL returns `invalid` instead of raising. The ValidationError text is `INVALID_GOOGLE_CLOUD_STORAGE_URL_MESSAGE`; the caller raises it. Evidence: `tests/storage-url.test.ts`. |
| `_generate_cloud_storage_google_url` | `44-46` | `generateGoogleCloudStorageUrl` | **Ported**: the endpoint, bucket and `quote(blob_name)` with Python's default `safe='/'`. The bucket parameter read is the caller's. Evidence: `tests/storage-url.test.ts`, including the Unicode file name of Odoo's `test_generate_signed_url`. |
| `_generate_cloud_storage_google_signed_url` | `48-54` | `generateGoogleCloudStorageResource`, `generateSignedUrlV4` | **Ported** for the resource `/{bucket}/{quoted blob}` and the signing algorithm. The credential is a caller-supplied `SignedUrlSigner` (signer email and raw signer). |
| `_generate_cloud_storage_url` | `57-61` | `planGoogleCloudStorageUrl` | **Ported** for the provider dispatch: another provider returns `super` and the caller runs the base hook. The blob name comes from the base `generateCloudStorageBlobName`. Evidence: `tests/attachment.test.ts`. |
| `_generate_cloud_storage_download_info` | `63-77` | `planGoogleCloudStorageDownloadInfo` | **Ported** for the request values: GET, the download expiry, the mimetype or null as response type, the disposition only when `download_attachments` is in the context. The expiry helper, `content_disposition(name)`, the signing and the HTTP redirect are the caller's. Evidence: `tests/attachment.test.ts`. |
| `_generate_cloud_storage_upload_info` | `79-87` | `planGoogleCloudStorageUploadInfo` | **Ported** for the values: PUT, the upload expiry (300, from `addon-cloud-storage`), `response_status` 200 and the `Content-Type` header only when a mimetype is set. The signing is the caller's. Evidence: `tests/attachment.test.ts`. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and provider selection | `25-40` | `GOOGLE_CLOUD_STORAGE_PROVIDER`, parameter and field name constants | **Ported** for the names: `google`, `cloud_storage_google_bucket_name`, `cloud_storage_google_account_info` and `cloud_storage_google_service_account_key`. The fields themselves are storage. |
| `get_values` | `42-47` | `getGoogleSettingsValues` | **Ported**: a stored account info becomes the raw UTF-8 bytes of the key file, otherwise nothing is added. The transient record is the caller's. Evidence: `tests/settings.test.ts`. |
| `_compute_cloud_storage_google_account_info` | `49-53` | `computeGoogleAccountInfo` | **Ported**: the uploaded JSON key decoded as UTF-8, or `false` when absent. The binary widget is the caller's. Evidence: `tests/settings.test.ts` (Odoo's `test_cloud_storage_google_config_encoding`). |
| `_setup_cloud_storage_provider` | `55-96` | `planGoogleBucketSetup`, `googleSetupBlobName`, `buildGoogleBucketCorsRule`, `buildGoogleBucketCorsPayload`, `classifyGoogleBucketSetupResponse`, `GOOGLE_BUCKET_SETUP_ERROR_MESSAGES` | **Ported** for the provider dispatch, the test blob name `0/{datetime.now(UTC)}.txt`, the CORS rule and payload, the per-step status classification and the error texts. **Out of scope**: the signed URL HTTP PUT/GET, the credential scope and refresh, the bearer token and the PATCH request. Evidence: `tests/configuration.test.ts`. |
| `_get_cloud_storage_configuration` | `98-106` | `selectGoogleCloudStorageConfiguration` | **Ported**: Google returns `{bucket_name, account_info}` only when both are set, else `{}`; another provider returns `undefined`, meaning the caller runs super. The parameter reads are the caller's. Evidence: `tests/configuration.test.ts`. |
| `_check_cloud_storage_uninstallable` | `108-122` | `isGoogleCloudAttachment`, `planCloudStorageUninstallableCheck`, `GOOGLE_ATTACHMENTS_IN_USE_MESSAGE` | **Ported** for the SQL predicate (`type = 'cloud_storage'` and the URL on the Google endpoint) and the decision: another provider delegates, Google with attachments is an error. The query and the UserError are the caller's. Evidence: `tests/configuration.test.ts`. |

### Uninstall hook (`__init__.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `uninstall_hook` | `6-13` | `planGoogleUninstallHook` | **Ported** as an ordered plan: with Google selected, check uninstallable first (an error stops everything), then clear the provider, then remove the bucket and account parameters. Another provider only removes the parameters. The `ir.config_parameter` writes and unlink are the caller's. Evidence: `tests/configuration.test.ts` (Odoo's `test_uninstall_fail` and `test_uninstall_success`). |

### Signed URL utility (`utils/cloud_storage_google_utils.py`)

| Odoo 20 function or constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_ENDPOINT` | `19` | `GOOGLE_CLOUD_STORAGE_ENDPOINT` | **Ported** as one constant shared with the attachment endpoint (the two Odoo constants have the same value). |
| `SEVEN_DAYS` | `20` | `SEVEN_DAYS_IN_SECONDS` | **Ported**: 604800. |
| `_EXPIRATION_TYPES` | `21` | `SignedUrlExpiration` | **Ported** as `number | Date`: an int is a number of seconds, a datetime is a `Date`, a timedelta is its number of seconds. |
| `get_expiration_seconds_v4` | `24-60` | `getExpirationSecondsV4` | **Ported**: a number is the value, a Date is `int((expiration - now).total_seconds())` (truncated toward zero), more than seven days raises a RangeError (Python `ValueError`) and any other type a TypeError. `now` is an input. Evidence: `tests/signed-url.test.ts` vectors from the Odoo function with a fixed clock. |
| `get_v4_now_dtstamps` | `63-72` | `getV4NowDtstamps` | **Ported**: `YYYYMMDDTHHMMSSZ` and `YYYYMMDD` in UTC; `now` is an input. Evidence: `tests/signed-url.test.ts`. |
| `get_canonical_headers` | `75-109` | `getCanonicalHeaders` | **Ported**: lowercase/strip names, collapse value whitespace, join repeated names with commas and sort. Accepts a map or a list of pairs. Evidence: `tests/signed-url.test.ts`. |
| `generate_signed_url_v4` | `112-290` | `generateSignedUrlV4` | **Ported** through the signature: the canonical query string (sorted, `quote` with `safe=''`), the canonical request, its SHA-256 and the string to sign. The google-auth credential is a `SignedUrlSigner`; SHA-256 is `node:crypto` like `addon-iap`. Evidence: `tests/signed-url.test.ts` asserts the exact URLs and strings to sign produced by the Odoo function with a fixed clock and a fake credential. |

### Other files

| Odoo 20 file or member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `utils/cleanup_cloud_storage_google.py` | whole file | none | **Out of scope**: a manual maintenance script (XML-RPC to a live Odoo, HTTP blob listing and deletion, thread pool). |
| `data/neutralize.sql` | `1-5` | `planGoogleUninstallHook` parameters | **Out of scope** as data: the SQL deletes the same two parameters the uninstall plan names. |
| `views/settings.xml` | whole file | none | **Out of scope**: view. |
| `static/src` assets and `i18n` | whole directories | none | **Out of scope**: web assets and translations. |
| `tests/*` | whole directory | tests | Reference only: the file name of `test_generate_signed_url`, the encoding case of `test_res_config_settings`, and the uninstall cases of `test_cloud_storage_google` are mirrored in `tests/`. The controller test is out of scope (HTTP controller). |

## Intentional differences

- The functions return plans, values and error codes instead of writing,
  raising or calling `super`. The caller performs the writes, the HTTP calls
  and the exceptions, in Odoo's order.
- Error codes and English message constants replace translated exceptions;
  the caller renders them in the user language.
- `now` is a parameter of the expiration, timestamp and blob-name helpers;
  Python reads `datetime.now` internally.
- `getExpirationSecondsV4` maps Python's `int` and `timedelta` to one
  `number` type; both branches only differ for non-integers, which are
  truncated like `int(total_seconds())`.
- `generateSignedUrlV4` does not mutate the headers or query parameters it is
  given (Python's `generate_signed_url_v4` adds `Host`, `Content-Type` and the
  `X-Goog-*` entries to the caller's dicts), and hashes a non-ASCII canonical
  request as UTF-8 where Python raises an `UnicodeEncodeError`.
- The Odoo download-permission check (`res_config_settings.py:76`) appends the
  upload response text to its error; only the message itself is ported.
- The provider hooks return `super` instead of calling it, since the base
  `addon-cloud-storage` plans are separate.

## Unknown

- The google-auth behavior: `from_service_account_info`, `signer_email`,
  `sign_bytes`, `with_scopes` and `refresh`.
- The bucket permission responses of the setup checks and the PATCH response.
- `content_disposition(name)` exact output (it lives in `odoo.http.stream`).
- The base `cloud_storage` download expiry helper and blob name (ported by
  `addon-cloud-storage`).
