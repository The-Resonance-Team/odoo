# Poland KSeF batch download behavior

## KSeF batch download lifecycle

`packages/addon-l10n-pl-edi-batch` ports the pure part of Odoo 20's
`l10n_pl_edi_batch`: the batch state machine, the today and historic request
windows, the status-check and download retries, the import planning, the
per-company cron orchestration, the KSeF export payloads and the part
decryption. The public entry point is `packages/addon-l10n-pl-edi-batch/index.ts`;
everything under `lib/` stays private.

The decisions take plain values (`BatchSnapshot`, `BatchContent`,
`BatchPartSnapshot`, `BillSnapshot`) instead of recordsets, and return
decisions instead of writing records or triggering crons. The ORM, the HTTP
client, attachments, PDF rendering, views, reports and the cron data are not
ported, so no database or endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ksef_midnight` | `l10n_pl_edi_batch/models/batch_download.py:58-64` | `ksefMidnight` | **Ported, verified** for winter, summer and both DST-change days (Europe/Warsaw offset resolved with `Intl`). |
| `ksef_datetime_to_utc` | `batch_download.py:67-68` | `ksefDatetimeToUtc` | **Ported**, verified for offset, `Z`, space-separated and fractional values. **Gap**: an ISO parser instead of `dateutil.parse`, and a value without an offset is read as UTC where Python reads the server's local zone. |
| `exp_backoff_delay` | `batch_download.py:71-73` | `expBackoffDelay` | **Ported**, verified for retries 0, 1 and 9 and a custom base. Returns milliseconds where Odoo returns a `timedelta`. |
| `_compute_error` | `batch_download.py:121-131` | `batchError` | **Ported, verified** for no code, 100, 200, an error with details and an error without description. Returns `null` for Odoo's `False`. |
| `_get_kind` | `batch_download.py:133-140` | `batchKind` | **Ported, verified** for a window ending 2 days before creation, at creation and exactly 24 hours before (historic, `<=`). |
| `_get_package` | `batch_download.py:153-155` | `batchPackage` | **Ported**, verified for a missing content and a present package. |
| `_get_state_by_code` | `batch_download.py:157-171` | `stateByCode` | **Ported, verified** against the `test_state_field` matrix: no code, 415, 999, 10 retries, expired missing part, downloading, downloaded, expired-but-downloaded, done without parts, empty export and 420. |
| `_compute_state` | `batch_download.py:173-177` | `stateFromContent` | **Ported, verified**: a missing code reads as 100. |
| `_compute_date_expiry` | `batch_download.py:185-189` | `batchDateExpiry` | **Ported, verified** with the `+01:00` to UTC conversion of `test_date_expiry_and_is_expired_fields` and a missing value. |
| `_compute_is_expired` | `batch_download.py:191-198` | `batchIsExpired` | **Ported, verified** for a future and a past expiration, 9 retries and 10 retries. |
| `_gc_batch_downloads` | `batch_download.py:207-215` | `shouldGcBatch`, `gcBatchesDomain` | **Ported, verified** for done/failed at 31 days, done at 29 days, exactly 30 days (kept) and a requested batch. The unlink and its parts are out of scope. |
| `_get_company_batches` | `batch_download.py:226-228` | `companyBatchesDomain`, `latestBatchByDateTo` | **Ported**, verified for the `date_to desc` order. |
| `_run_for_all_companies` | `batch_download.py:250-291` | `runForAllCompanies`, `companiesToDownloadDomain` | **Ported, verified** for per-company commit/rollback, the earliest rate-limit retry (30 s out of 30 and 60), the 60 s default and the done/remaining progress. The transaction, cron trigger and progress commit are returned as decisions, not executed. |
| `_get_today_in_progress` | `batch_download.py:297-303` | `todayInProgress`, `todayInProgressDomain` | **Ported, verified** for requested/downloading/downloaded today batches, a historic batch and a failed today batch. |
| `_request_today` | `batch_download.py:305-344` | `requestTodayDecision` | **Ported, verified** for the first request (yesterday midnight Warsaw time), the in-progress skip, restart after failures, high-water-mark start after done, truncated `lastPermanentStorageDate`, empty 420 export, latest-done selection, and the first-request historic date + 5 minute trigger. |
| `request_historic` (`_cron_request_historic`) | `batch_download.py:354-371` | `historicWindowDecision`, `lastHistoricBatch`, `pendingHistoricCompanyIds`, `historicCompaniesDomain` | **Ported, verified** for the first 7-day window, the last window clamped to 2026-01-31, idle at the first day, same-window retry below 9 attempts, and the walk continuing with the failed-window report at 9. |
| `check_status` (`_cron_check_status`) | `batch_download.py:392-420` | `checkStatusDecision` | **Ported, verified** for the download trigger and retry reset, the historic trigger on done and failed, the retry increment with `10 * 2**retry_count` (0 and 9), and the next requested batch check. |
| `do_download` (`_cron_download`) | `batch_download.py:426-437` | `downloadRunDecision`, `missingPartIndexes` | **Ported, verified** for idle without a batch, one part per run with the parts left, import trigger when the batch left downloading, and the failed-part retry. |
| `_retry_download` | `batch_download.py:561-570` | `retryDownload` | **Ported, verified** for the backoff of a retry, the historic re-request after a final failure and the failure of an expired package. |
| `_raise_retry_count` | `batch_download.py:572-584` | `raiseRetryCount` | **Ported, verified**: the count is incremented, the state recomputed, and a failed batch gets the 999 "Odoo Error" content with the error in details. |
| `_cron_import` | `batch_download.py:444-554` | `ksefNumbersFromZipNames`, `existingImportedNumbers`, `newKsefNumbers`, `halfFetchedBills`, `importTarget`, `ksefXmlAttachmentValues`, `truncatedRestRequest`, `postImportDecision`, `importTimeBudgetReached`, `importRemaining` | **Ported**, verified for the XML number extraction, the skip of imported bills (a null status is kept), the half-fetched grouping and fill, the create values, the attachment values, the truncated rest window, the historic trigger and the time budget. Creating/writing bills, attaching, posting, rendering the PDF and committing are out of scope. |
| `_search_kind`, `_search_state` | `batch_download.py:147-151, 179-183` | `inSearchDomain` | **Ported** for `in`. **Gap**: Odoo returns `NotImplemented` for `not in` and the ORM negates the `in` branch; this port returns the negated domain directly. Any other operator returns `null`. |
| `_unlink_parts` | `batch_download.py:200-205` | none | **Out of scope**: ORM unlink and attachments. |
| `_commit`, `_rollback` | `batch_download.py:218-224` | `runForAllCompanies` result | **Out of scope**: the transaction stays with the caller; the `_can_commit` guard is not modelled. |
| `_create_batch_download` | `batch_download.py:231-248` | `ksefBatchExportPayload` | **Out of scope** except the request payload: the KSeF service call, the record creation and the cron trigger are not ported. |
| `_trigger_delayed` | `batch_download.py:556-559` | `*InMs` fields of the decisions | **Out of scope**: the cron trigger; the delays are returned. |
| `_decrypt_stream` | `batch_part.py:38-48` | `decryptKsefBatchPart` | **Ported, verified** by an AES-256-CBC/PKCS7 round trip. **Gap**: Odoo decrypts and unpads chunk by chunk; this port decrypts the whole buffer, the same final bytes. The HTTP stream is out of scope. |
| `_store_decrypted_file` | `batch_part.py:50-65` | `partAttachmentName`, `ksefPartAttachmentValues` | **Ported** values; the attachment creation and record invalidation are out of scope. |
| `_download` | `batch_part.py:67-90` | `downloadFailureMessage` | **Out of scope**: HTTP request, streaming and error classes; only the user error text is ported. |
| `action_l10n_pl_edi_import_from_ksef` | `models/account_move.py:9-36` | `importFromKsefNotification`, `recentlyRequested`, `recentlyRequestedDomain` | **Ported, verified** for the busy cases (no lock, cooldown, today in progress) and the success case. The client action wrapper, the cron row lock and the batch creation are out of scope. |
| `b64`, `u64`, `pretty_json` | `tools/ksef_api_service.py:38-55` | `b64`, `u64`, `prettyJson` | **Ported**, verified for text, bytes and empty. **Gaps**: `Buffer` accepts malformed base64 where Python raises; `JSON.stringify` does not escape non-ASCII where `json.dumps` does. |
| `download_batch_status` | `tools/ksef_api_service.py:70-86` | `ksefBatchStatusValues` | **Ported**, verified for two parts (lower-case and missing method) and an answer without package. `Command.create` tuples become plain values. |
| `download_batch_request` | `tools/ksef_api_service.py:88-111` | `ksefBatchExportPayload`, `formatKsefRequestDate`, `KSEF_BATCH_ROLES` | **Ported, verified** against the exact body of `test_request_date_types` and the seller role. The HTTP call is out of scope. |
| `_create_encryption_data` | `tools/ksef_api_service.py:57-68` | `b64` | **Out of scope**: randomness and RSA encryption with KSeF's public key. |

### Verified versus unknown

Verified by `packages/addon-l10n-pl-edi-batch/tests/`: the state and error
matrix of `test_state_field`, `test_error_field`, `test_date_expiry_and_is_expired_fields`,
`test_kind_field` and `test_autovacuum`; the windows of `test_cron_today_windows`,
`test_cron_today_from_last_storage_date`, `test_first_today_request_sets_historic_date`,
`test_cron_historic_windows`, `test_cron_historic_last_window_failed` and
`test_cron_request_historic_failed_window`; the status and download decisions of
`test_cron_check_status`, `test_cron_check_status_next_requested_batch`,
`test_cron_check_status_retries`, `test_cron_check_status_ksef_error`,
`test_cron_check_status_nothing_new`, `test_cron_download` and
`test_cron_download_failures`; the import planning of `test_import_bills`,
`test_import_bills_fills_half_fetched_bills`, `test_import_bills_corrupt_zip`,
`test_cron_import_truncated_batch_rest` and `test_cron_import_time_budget`; the
payload of `test_request_date_types`; and the notification of
`test_import_from_ksef_requests_today_batch`, `test_import_from_ksef_while_cron_runs`
and `test_import_from_ksef_cooldown`.

Unknown or not implemented:

- ORM fields, computes and search methods, `res.company.l10n_pl_edi_batch_historic_date`,
  `res.config.settings`, access rules and translations.
- Recordsets, relational writes, the attachment store, the chatter, PDF
  rendering, views, reports, cron records, the install/uninstall data and hook.
- The real KSeF service: HTTP client, authentication, token refresh, RSA
  encryption of the symmetric key, rate-limit answers, streaming decryption and
  the ZIP reader.
- The transaction: row locks, commit/rollback, `_can_commit`, progress
  notification and cron triggers.
- `fields.Date.today()` and `fields.Datetime.now()` are caller-provided dates;
  their server timezone is not modelled.
- Python set iteration order in the import loop: this port keeps the ZIP order,
  so which bill is imported first is deterministic here but unspecified in
  Odoo.
- Several half-fetched bills for one KSeF number: Odoo groups a recordset and
  would fail on `move.id`; this port returns every id.

Evidence: `odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py`,
`models/batch_part.py`, `models/account_move.py`,
`tools/ksef_api_service.py`, `tests/test_l10n_pl_edi_batch.py`, and the tests
under `packages/addon-l10n-pl-edi-batch/tests/`.
