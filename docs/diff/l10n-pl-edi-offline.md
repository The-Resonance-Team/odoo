# Poland KSeF Offline24 behavior

`packages/addon-l10n-pl-edi-offline` ports the pure part of Odoo 20's
`l10n_pl_edi_offline` addon. The public entry point is
`packages/addon-l10n-pl-edi-offline/index.ts`; the modules under `lib/` stay
private. The port covers the decisions and payload values the addon computes
from plain data: working-day deadline arithmetic, Warsaw calendar dates, KSeF
Latarnia announcement reconciliation, the offline submission queue and retry
plans, the KSeF status mapping, the Offline24 preparation validation and
written values, and the offline submission decisions.

The parent addon `l10n_pl_edi` is a separate package (`addon-l10n-pl-edi`)
that is not a workspace dependency here, so the KSeF status mapping is carried
locally instead of imported. It is the parent's data, repeated verbatim.

Recordsets, ORM fields, cron triggers, HTTP calls, X.509 parsing, private-key
signatures, PDF rendering, views and reports are not ported; no database or
endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_pl_edi_add_working_days` | `models/account_move.py:49-74` | `addWorkingDays` | **Ported, verified** for Odoo's three deadline vectors (`2026-04-03`→`2026-04-07`, `2026-12-23`→`2026-12-28`, `2026-12-31`→`2027-01-04`), the holiday set, a year crossing, zero days and malformed input. A negative count is rejected with `RangeError`; Odoo would loop forever, so callers must not pass one. |
| `_l10n_pl_edi_get_offline_deadline` | `models/account_move.py:76-77` | `offlineDeadline` | **Ported, verified**: one working day after the invoice date. |
| `_l10n_pl_edi_parse_latarnia_datetime` | `models/account_move.py:80-86` | `parseLatarniaDatetime` | **Ported, verified** for missing, empty and unparseable values, for UTC and `+01:00` offsets and for an offset-less value. Returns the Date instant where Odoo returns a naive UTC datetime. **Gap**: Odoo's `astimezone` interprets an offset-less value in the server timezone; this port assumes UTC, Odoo's datetime storage convention. |
| `_l10n_pl_edi_get_warsaw_date` | `models/account_move.py:89-90` | `warsawDate` | **Ported, verified** for the `23:30 UTC` next-day edge and for winter (UTC+1) and summer (UTC+2). Returns an ISO `YYYY-MM-DD` string instead of a `date`. |
| `_l10n_pl_edi_get_latarnia_data` | `models/account_move.py:93-95` | `latarniaStatus`, `latarniaMessages` | **Ported** as the service answer split: the `include_messages` flag is the caller's. The HTTP calls stay out of scope. |
| `_l10n_pl_edi_event_overlaps_submission_period` | `models/account_move.py:98-102` | `eventOverlapsSubmissionPeriod` | **Ported, verified** through the reconciliation cases. |
| `_l10n_pl_edi_apply_deadline_event` | `models/account_move.py:104-129` | `applyDeadlineEvent` | **Ported, verified** for maintenance matching a preparation inside the event, failure overlap, never shortening a deadline and skipping an event without start or end. **Gap**: Odoo posts the message and formats the deadline with the user's locale; this port returns the body with the ISO date. A missing `eventId` is tolerated (Odoo raises `KeyError`). |
| `_l10n_pl_edi_reconcile_latarnia` | `models/account_move.py:131-156` | `reconcileLatarnia` | **Ported, verified** for the highest version per `(eventId, type)`, equal-version last-wins, ordering by the raw `end`, skipping unended or future announcements, the seven-day failure extension, the one-day maintenance extension, the latest-announcement deadline and the active message of the current category. Returns a plan of deadline updates and `null` instead of Odoo's `{}` active message. |
| `_l10n_pl_edi_generate_certificate_qr_link` | `models/account_move.py:158-187` | `certificateQrPath` | **Partially ported, verified** for the guards (no certificate, no private key, no hash, no seller NIP), the path and the 16-digit uppercase hexadecimal serial. The private-key signature, the RSA-PSS/ECDSA choice and the `https://` URL suffix are **out of scope** (crypto). The host and hash come from the parent port. |
| `_l10n_pl_edi_generate_certificate_qr` | `models/account_move.py:189-194` | - | **Out of scope**: barcode/QR image rendering. |
| `_l10n_pl_edi_check_mandatory_fields` | `models/account_move.py:196-212` | `correctedInvoiceWaiting`, `offlineCorrectedInvoiceError` | **Ported, verified** for the waiting selection (no status yet, reversed invoice offline) and the joined `danger` message with duplicate names collapsed. The parent's error dictionary is merged by the caller. |
| `_l10n_pl_edi_store_offline_xml` | `models/account_move.py:214-229` | `offlineXmlAttachment` | **Ported** for the attachment metadata: FA3 name with `/` escaped, XML mimetype, description, model and field. Creating the attachment, invalidating the recordset and posting the message are out of scope. |
| `_l10n_pl_edi_handle_ksef_unavailable` | `models/account_move.py:231-241` | `shouldIssueOffline`, `ksefUnavailableMessage` | **Ported, verified** for the fallback predicate (customer invoice or credit note with an offline certificate) and the posted message. The parent's error path and the preparation side effects are out of scope. |
| `_l10n_pl_edi_prepare_offline` | `models/account_move.py:243-301` | `offlinePreparationError`, `offlinePreparationValues` | **Ported, verified** for the validation order and each `UserError` message (unsupported invoice first, then certificate/key/validity, key usage, frozen XML), and for the written values: `offline_pending`, the kept session or `false`, the statutory deadline, both attempt dates and the cleared error. X.509 parsing, key-usage inspection, XML rendering, attachment creation, the optional PDF refresh and the cron trigger are out of scope. |
| `_compute_show_reset_to_draft_button` | `models/account_move.py:303-307` | `showResetToDraftButton` | **Ported, verified**: an offline invoice hides the button, otherwise the parent value is kept. |
| `button_draft` | `models/account_move.py:309-317` | `offlineResetError` | **Ported, verified** for the predicate over several moves and the exact message. Raising the `UserError` and the parent call are the caller's. |
| `_l10n_pl_edi_defer_offline_queue` | `models/account_move.py:319-340` | `deferOfflineQueue` | **Ported, verified** for the failed move values, the rate-limit spread over the remaining moves and the company, the trigger date, and the first-failure message (rate-limited or ordinary). The writes, the cron trigger and `message_post` are out of scope. |
| `_l10n_pl_edi_apply_offline_status` | `models/account_move.py:342-367` | `applyOfflineStatus` | **Ported, verified** for the mapping lookup, the unknown-code `UserError` text (including `None`), the status/ref/number/header values, the cleared offline fields and the PDF refresh decision. Posting the message and rendering the PDF are out of scope. |
| `_l10n_pl_edi_submit_offline` | `models/account_move.py:369-405` | `reusePreviousSession`, `timeoutRecovery`, `offlineReferenceError`, `offlineSentValues` | **Ported** as its pure decisions: search a previous session, reconcile or clear it, keep the session on timeout and reconcile when found, reject a missing reference and keep the sent values. The KSeF service, HTTP sending, session opening and ORM writes are out of scope. |
| `_cron_l10n_pl_edi_send_offline` | `models/account_move.py:407-465` | `offlineQueueDomain`, `isDueForSubmission`, `companyRateLimitRetry`, `companyBatch`, `latarniaPausePlan`, `deferCompanyQueue`, `postBatchPlan`, `failureRetryAt`, `rateLimitRetryAt`, `nextBatchAt` | **Ported** as the queue plan: the domain, the due filter, the company gate, the ten-invoice batch, the Latarnia pause with its retry date, the rate-limit and ordinary retry dates and the ten-minute next batch. The search, `grouped`, `_commit_progress` and cron triggers are out of scope. |
| `KsefLatarniaService.get_status`, `get_messages` | `tools/ksef_latarnia_service.py:34-44` | `latarniaStatus`, `latarniaMessages` | **Ported, verified** for the test-mode stub and the dict/list type checks. The HTTP GET, timeout and exception logging are out of scope; the endpoint is a constant. |
| `res.company` offline fields | `models/res_company.py:7-16` | - | **Out of scope**: storage fields (certificate relation, next send datetime). |
| `res.config.settings` offline certificate | `models/res_config_settings.py:5-11` | - | **Out of scope**: related field and settings UI. |
| Cron record | `data/ir_cron_data.xml` | `OFFLINE_CRON_XMLID` | **Out of scope** as data loading; the xmlid constant is exported for callers. |
| Views and report | `views/*.xml` | - | **Out of scope**: the PDF report, the QR codes and the form/settings views. |

## Verified versus unknown

Verified by `packages/addon-l10n-pl-edi-offline/tests/` (78 tests, 180
expects): the deadline vectors transcribed from
`test_l10n_pl_offline_mode.py:163-176`, the Warsaw-date deadline from
`:339-355`, the maintenance and failure reconciliation cases from
`:268-355`, the queue pause from `:374-418`, the queue batches, retries and
deferrals from `:439-543`, the Latarnia service from `:27-45`, and the status,
preparation, certificate-path and submission values transcribed from
`models/account_move.py`.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset grouping, access rules, company
  context, translations, cron records and their triggers.
- The HTTP KSeF and Latarnia clients, certificate parsing, private-key
  signing, QR/barcode rendering and the PDF report.
- Locale-dependent date formatting in the posted messages: this port uses ISO
  dates.
- The exact behavior of an offset-less Latarnia datetime on a non-UTC Odoo
  server; this port assumes UTC.
- No differential vector against a running Odoo 20 was captured in this wave.
  Expected values are transcribed from the Odoo source and its Python tests.

Evidence: `odoo-old/addons/l10n_pl_edi_offline/models/account_move.py`,
`models/res_company.py`, `models/res_config_settings.py`,
`tools/ksef_latarnia_service.py`, `data/ir_cron_data.xml`,
`tests/test_l10n_pl_offline_mode.py`, and the tests under
`packages/addon-l10n-pl-edi-offline/tests/`.
