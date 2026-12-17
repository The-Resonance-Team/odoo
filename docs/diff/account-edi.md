# Account EDI

## Scope

Odoo 20 `account_edi` is the base module for importing and exporting invoices in
electronic formats: the `account.edi.document` state machine and job batching,
the `account.edi.format` hooks, the journal EDI selections, the EDI computes and
flows on `account.move`, the attachment embedding in invoice PDFs and the
government-document unlink guard.

The rewrite adds `packages/addon-account-edi`: one root entry point,
`packages/addon-account-edi/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-account-edi` sits in tier 4, above `addon-account` (tier 3), whose
`MoveState`/`JournalType` selections it imports.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_edi/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-account-edi` and unit-tested; it does
not mean the ORM wiring, views, data, controllers or DML around it are ported.
The XML/HTTP transport and the web-service calls are out of scope.

## Method mapping

### `account.edi.document` (`models/account_edi_document.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and the unique constraint | `19-44` | none | **Out of scope**: storage is in the database schema; no behavior of its own. |
| `_compute_edi_content` | `46-59` | `computeEdiContent` | **Ported** for the decision: only a document to send or to cancel has content, configuration errors win joined by newlines, otherwise the applicability content when truthy. The binary encoding and the applicability callback are the caller's. No Odoo test; derived from the source. |
| `action_export_xml` | `61-66` | none | **Out of scope**: URL action and controller. |
| `_prepare_jobs` | `68-101` | `planEdiJobs` | **Ported**: batching by (format, state, company, custom batching values or move id), posting flow first, cancelling flow second, error-blocked documents skipped. Recordset identities become string ids and the batching callback is resolved to `batchingKey` by the caller. Odoo cases: `tests/test_edi.py` `test_prepare_jobs_no_batching`, `test_prepare_jobs_batching`. |
| `_process_job` | `103-199` | none (its two postprocess helpers are ported below) | **Out of scope**: dispatch, locking, commit, `ensure_one` checks and the mixed-state `ValueError` are transaction/ORM behavior. |
| `_postprocess_post_edi_results` | `112-136` | `postprocessPostEdiResults` | **Ported**: a success marks the document sent and clears the error; otherwise the error and its blocking level are stored, defaulting to `error` only when the result has an error key. A replaced attachment without a business link is reported for unlinking. The writes and the unlink are the caller's. Odoo case: `test_edi.py` `test_warning_is_retried` (a warning document stays to send). |
| `_postprocess_cancel_edi_results` | `138-178` | `postprocessCancelEdiResults` | **Ported**: a success cancels the document, drops its attachment and clears the error; the move can be cancelled when it is posted and every document is cancelled or needs no web service. A failure stores the error and its level, defaulting to `error` for a truthy error. The writes, the unlink and the draft/cancel calls are the caller's. |
| `_process_documents_no_web_services` | `201-206` | none | **Out of scope**: recordset job loop. |
| `_process_documents_web_services` | `208-235` | none | **Out of scope**: row locks, transactions and commits. |
| `_cron_process_documents_web_services` | `237-252` | none | **Out of scope**: search and cron trigger. |
| `_filter_edi_attachments_for_mailing` | `254-282` | `filterEdiAttachmentsForMailing` | **Ported**: no attachment, or one without a business link, adds nothing; mass mail mode returns the name and raw content, otherwise the attachment id. The mail composer and attachment creation are the caller's. |

### `account.edi.format` (`models/account_edi_format.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and constraint | `11-17` | none | **Out of scope**: storage. |
| `create` | `23-44` | none | **Out of scope**: ORM create, journal recompute and cron activation. |
| `_register_hook` | `46-52` | none | **Out of scope**: registry hook. |
| `_get_move_applicability` | `58-69` | none | **Out of scope**: hook returning nothing by default; every format overrides it with ORM callbacks. |
| `_needs_web_services` | `71-77` | `needsWebServices` | **Ported**: the base format is synchronous. |
| `_is_compatible_with_journal` | `79-88` | `isCompatibleWithJournal` | **Ported**: the base format is compatible with sale journals only. |
| `_is_enabled_by_default_on_journal` | `90-97` | `isEnabledByDefaultOnJournal` | **Ported**: enabled by default. |
| `_check_move_configuration` | `99-106` | `checkMoveConfiguration` | **Ported**: no configuration error by default. |
| `_prepare_invoice_report` | `112-119` | none | **Out of scope**: PDF writer. |
| `_format_error_message` | `125-128` | `formatErrorMessage` | **Ported**: title plus an HTML bullet list of the markupsafe-escaped errors. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `edi_format_ids`, `compatible_edi_ids` fields | `13-22` | none | **Out of scope**: storage and compute fields; their decisions are the two computes below. |
| `write` | `24-44` | `planEdiFormatWrite` | **Ported** for the decision: removing formats with pending documents blocks when one needs a web service, otherwise the documents are unlinked. Clearing the selection also runs the guard: Odoo checks a many2many command list, which is truthy even when empty. The write and unlink are the caller's. |
| `_compute_compatible_edi_ids` | `46-52` | `computeCompatibleEdiIds` | **Ported**. |
| `_compute_edi_format_ids` | `54-83` | `computeEdiFormatIds` | **Ported** for the selection: compatible formats that are default or already selected, plus the protected ones; the SQL collecting protected formats is caller-supplied. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `15-40` | none | **Out of scope**: storage and related fields. |
| `_compute_edi_state` | `42-55` | `computeEdiState` | **Ported**: web-service documents only; a single shared `sent` or `cancelled` wins, then `to_send`, then `to_cancel`, else false. |
| `_compute_edi_show_force_cancel_button` | `57-60` | `canForceCancel` | **Ported**: `_can_force_cancel` (`account/models/account_move.py:8271-8276`) returns False and no module at the pin overrides it, so the button is never shown. |
| `_compute_edi_error_count` | `62-65` | `computeEdiErrorCount` | **Ported**: documents carrying an error. |
| `_compute_edi_error_message` | `67-88` | `computeEdiErrorMessage` | **Ported** as a descriptor: none, one document's error and level, or a count with the strongest level of any document. The translated message text is the caller's. |
| `_compute_edi_web_services_to_process` | `90-100` | `computeEdiWebServicesToProcess` | **Ported**: names of the formats of the documents to send or cancel and not error-blocked, each once. |
| `_check_edi_documents_for_reset_to_draft` | `102-111` | `checkEdiDocumentsForResetToDraft` | **Ported**: false when a web-service document was sent or awaits cancellation and its format can cancel. |
| `_compute_show_reset_to_draft_button` | `113-119` | `computeShowResetToDraftButton` | **Ported** for the EDI part: the super value is only kept when the documents allow a reset. The account super compute is the caller's. |
| `_compute_edi_show_cancel_button` | `121-136` | `computeEdiShowCancelButton` | **Ported**: posted move, a sent web-service document and a cancel method. |
| `_compute_edi_show_abandon_cancel_button` | `138-149` | `computeEdiShowAbandonCancelButton` | **Ported**: a web-service document awaiting cancellation with a cancel method. |
| `_prepare_edi_tax_details` | `155-220` | none | **Out of scope**: delegates to `account`'s `_prepare_invoice_aggregated_taxes`. |
| `_is_ready_to_be_sent` | `222-231` | `isReadyToBeSent` | **Ported**: the super decision holds and no document waits to be sent. Odoo case: `test_edi.py` `test_invoice_ready_to_be_sent`. |
| `_post` | `233-265` | `planEdiDocumentsOnPost` | **Ported** for the document plan: per applicable format, configuration errors are reported, existing documents reset to `to_send` without attachment, missing ones created. The writes, creates and cron trigger are the caller's. Odoo case: `test_edi.py` `test_export_edi`. |
| `button_force_cancel` | `267-273` | none | **Out of scope**: chatter message then `button_cancel`. |
| `button_cancel` | `275-285` | `planEdiDocumentsOnCancel` | **Ported** for the split: unsent documents become cancelled, sent ones await cancellation, both clearing error and level. |
| `_edi_allow_button_draft` | `287-289` | `allowButtonDraft` | **Ported**: allowed while the cancel button is hidden. |
| `button_draft` | `291-305` | `planEdiDocumentsOnDraft` | **Ported** for the document plan: every document clears error and level, and the ones to send are unlinked. |
| `button_cancel_posted_moves` | `307-325` | `planCancelPostedMoves` | **Ported** for the selection: sent web-service documents whose format can cancel are marked to cancel and their moves notified. The fiscal-lock check, the chatter and the write are the caller's. |
| `button_abandon_cancel_posted_posted_moves` | `327-341` | `planAbandonCancelPostedMoves` | **Ported**: documents awaiting cancellation with a cancel method go back to sent, without the web-service check. |
| `_get_edi_document`, `_get_edi_attachment` | `343-347` | none | **Out of scope**: recordset filtering. |
| `_message_set_main_attachment_id` | `349-353` | none | **Out of scope**: attachment and mail state. |
| `button_process_edi_web_services`, `action_process_edi_web_services` | `359-365` | none | **Out of scope**: web-service transport. |
| `_retry_edi_documents_error`, `action_retry_edi_documents_error` | `367-374` | none | **Out of scope**: write and transport. |
| `_process_attachments_for_template_post` | `380-389` | none | **Out of scope**: mail template composition. |

### `account.move.send` (`models/account_move_send.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_mail_attachment_from_doc` | `7-12` | `getMailAttachmentFromDoc` | **Ported**: the attachment only when it is linked to a record. |
| `_get_invoice_extra_attachments` | `14-19` | none | **Out of scope**: recordset aggregation; the per-document decision is ported above. |

### `ir.actions.report` (`models/ir_actions_report.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_render_qweb_pdf_prepare_streams` | `12-47` | `shouldEmbedEdiAttachments` | **Ported** as the predicate only: one rendered invoice report of a sale document that is not a draft. The PDF read/write and the attachment embedding are out of scope. |

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_unlink_except_government_document` | `10-16` | `checkGovernmentDocumentUnlink` | **Ported** for the decision: an attachment of a web-service EDI document cannot be unlinked. The search and unlink are the caller's. |

### `wizard/account_resequence.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| The whole wizard | file | none | **Out of scope**: wizards and views. |

## Intentional differences

- Recordset identities are strings; Odoo groups by record objects. An unset
  value is `null` or `false` as in Odoo, never a Python `False` object.
- The processing functions return plans (values to write, ids to create,
  unlink or cancel) instead of writing. The caller performs the writes, the
  unlinks and the draft/cancel calls, in Odoo's order.
- Translated texts become descriptors (`{ kind, count, blockingLevel }`) or
  English strings; Odoo renders them with `_` in the user language.
- `_prepare_jobs` receives the already-resolved custom batching values instead
  of calling the applicability callback.
- The journal write guard takes the resolved format-id list, not Odoo's raw
  many2many command list; an empty list is a clear (the guard runs), so a
  caller that does not write the field must not call the plan.

## Unknown

- The exact `BinaryBytes` conversion of `_compute_edi_content` (the text is
  returned; bytes encoding is the caller's).
- The order and side effects of `_process_job` (locks, commits, mixed-state
  `ValueError`) and the web-service calls it dispatches; only the result
  postprocessing is ported.
- The account-core behavior behind `_prepare_edi_tax_details` and the
  `_compute_show_reset_to_draft_button` super value: both are caller-supplied.
- The mail-template composition of `_process_attachments_for_template_post`.
