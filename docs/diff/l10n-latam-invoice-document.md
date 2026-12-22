# LATAM invoice document

## Scope

Odoo 20 `l10n_latam_invoice_document` is the shared base of the Latin American
localizations. It adds the `l10n_latam.document.type` model and the journal
"Use Documents?" flag, and extends `account.move`, `account.journal`,
`account.move.line`, the chart template, the reversal and debit-note wizards
and the invoice report. Its Python is about 500 lines across the models, the
two wizards, the report and one SQL migration; the rest is views, report
templates, security and translations.

The rewrite lives in `packages/addon-l10n-latam-invoice-document`: one root
entry point, `index.ts`, with the implementation private under `lib/`. Tests
import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_latam_invoice_document/` unless stated
otherwise). Line numbers are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM compute wiring, the writes or the recordset iteration are ported.
Odoo's `False` is `null` in the rewrite, and "delegate to `super()`" is a
`null` result the caller distinguishes from a computed value.

Storage is already in `pkg-db`: the `L10nLatamDocumentType` table and the
`AccountJournalL10nLatamInvoiceDocument`, `AccountMoveL10nLatamInvoiceDocument`
and `AccountMoveLineL10nLatamInvoiceDocument` sidecars
([Americas localization storage](../../packages/pkg-db/docs/schema-l10n-americas-map.md)).
The partial unique indexes `_unique_name` and `_unique_name_latam` are recorded
there as not ported, and this package does not port them either.

## Method mapping

### `l10n_latam.document.type` (`models/l10n_latam_document_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `active`, `sequence`, `country_id`, `name`, `doc_code_prefix`, `code`, `report_name`, `internal_type` fields | `12-27` | none | **Out of scope**: field storage; the values are inputs (`LatamDocumentType`). `country_id` and `doc_code_prefix` feed the domain and name decisions. |
| `_format_document_number` | `29-35` | `formatDocumentNumber` | **Ported**: the base hook is the identity. Localizations override it; the move and wizard helpers take the override as a callback. |
| `_compute_display_name` | `37-43` | `documentTypeDisplayName` | **Ported**: `({code}) {name}` when a code is set, the plain name otherwise. `tests/document-type.test.ts`. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_localization_use_documents` | `8-11` | `localizationUseDocuments` | **Ported**: the base hook answers false; a localization's override is the caller's predicate. `tests/journal.test.ts`. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_latam_use_documents`, `l10n_latam_company_use_documents` fields | `10-14` | none | **Out of scope**: field storage (the journal sidecar) and compute wiring; the flags are inputs. |
| `_compute_l10n_latam_company_use_documents` | `16-19` | `journalCompanyUseDocuments` | **Ported**: mirrors the company hook. |
| `_onchange_company` | `21-24` | `onchangeCompanyUseDocuments` | **Ported**: sale and purchase journals only, and only when the company hook is true. |
| `_compute_has_sequence_holes` | `26-30` | `computeHasSequenceHoles` | **Ported** for the decision: documents journals force false, others return null so the base compute runs. |
| `check_use_document` | `32-37` | `checkUseDocumentChange` | **Ported**: the ValidationError message when the journal has a posted move. The search is the caller's. |
| `_compute_debit_sequence` | `39-44` | `computeDebitSequence` | **Ported** for the decision: documents journals force false, others return null. |
| `_compute_refund_sequence` | `46-51` | `computeRefundSequence` | **Ported** for the decision, same shape. |

### `account.chart.template` (`models/account_chart_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_latam_document_account_journal` | `9-16` | `latamJournalTemplateValues` | **Ported**: sale and purchase journal values when the company localization uses documents, otherwise null (Odoo's implicit `None`). The chart loader is the caller. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_latam_available_document_type_ids`, `l10n_latam_document_type_id`, `l10n_latam_document_number`, `l10n_latam_use_documents`, `l10n_latam_manual_document_number`, related code/internal-type fields | `25-63` | none | **Out of scope**: field storage (the move sidecar) and compute/store wiring; the values are inputs. |
| `_unique_name`, `_unique_name_latam` | `12-23` | none | **Out of scope**: SQL partial unique indexes; the storage map records them as not ported. |
| `_compute_name` | `65-81` | `computeMoveNamePlan` | **Ported** for the LATAM decision: names to clear and the document-type groups handed to the base compute. The base compute is addon-account's `computeMoveNames`. `tests/move-name-plan.test.ts` pins the dedup of a move in both filters. |
| `_compute_name_placeholder` | `83-87` | `computeNamePlaceholderPlan` | **Ported** for the decision: documents moves get no placeholder, others return null. |
| `_compute_l10n_latam_manual_document_number` | `89-96` | `computeManualDocumentNumber` | **Ported**: purchase journals number manually, and only when a journal uses documents. |
| `_is_manual_document_number` | `98-99` | `isManualDocumentNumber` | **Ported**: journal type is purchase. |
| `_compute_l10n_latam_use_documents` | `101-104` | `computeMoveUseDocuments` | **Ported**: journal flag and not `in_receipt`. `l10n_cl/tests/test_latam_document_type.py:108` asserts a customer invoice on a documents sale journal is true. |
| `_compute_l10n_latam_document_number` | `106-116` | `computeMoveDocumentNumber` | **Ported**: the name without the document-type prefix; no name or `/` gives null. |
| `_inverse_l10n_latam_document_number` | `118-129` | `inverseMoveDocumentNumber` | **Ported** for one move: no type gives null, no number clears the name, otherwise the formatted number and `"{prefix} {number}"`. The write is the caller's. |
| `_onchange_l10n_latam_document_type_id` | `131-137` | `shouldResetMoveName` | **Ported** for the condition; clearing and recomputing is the caller's. |
| `_compute_highest_name` | `139-143` | `computeHighestName` | **Ported** for the decision: manual moves get `''`, others null. |
| `_deduce_sequence_number_reset` | `145-149` | `deduceSequenceNumberReset` | **Ported** for the decision: documents always `'never'`, others null. |
| `_get_last_sequence_domain` | `151-155` | `noAntiRegexContext` | **Ported** for the context value (`no_anti_regex`); the SQL domain is the caller's. |
| `_skip_format_document_number` | `157-160` | `skipFormatDocumentNumber` | **Ported**: base hook returns false. |
| `_get_starting_sequence` | `162-169` | `computeStartingSequence` | **Ported** for the decision: `"{prefix} 00000000"` with a type, `''` without, null for non-documents. Odoo's `%s` prints an unset prefix as `False`, preserved. |
| `_post` | `171-175` | `receiptPostError` | **Ported** for the receipt guard only: the UserError message (trailing space included) for a documents receipt without a name. Posting is out of scope. |
| `_check_l10n_latam_documents` | `177-196` | `checkPostedLatamDocuments` | **Ported**: both ValidationError messages, document type before number, ids rendered like Python's list. |
| `_check_invoice_type_document_type` | `198-206` | `checkInvoiceTypeDocumentType` | **Ported**: first message or null, including Odoo's "a invoice" wording. |
| `_get_l10n_latam_documents_domain` | `208-219` | `latamInternalTypes`, `documentsDomain` | **Ported**: the internal-type list and the two-leaf domain with the company fiscal country. |
| `_compute_l10n_latam_available_document_types` | `221-225` | `shouldSearchAvailableDocumentTypes` | **Ported** for the filter (journal, documents, partner); the search is the caller's. |
| `_compute_l10n_latam_document_type` | `227-234` | `shouldComputeMoveDocumentType`, `selectMoveDocumentType` | **Ported**: the draft/not-posted-before filter and the selection (debit origin keeps debit notes, current kept when available, else first). `l10n_pe/tests/test_l10n_latam_doc_types.py:76-77` shows the first available type winning. |
| `_compute_made_sequence_gap` | `236-240` | `computeMadeSequenceGap` | **Ported** for the decision: documents false, others null. |
| `_set_next_made_sequence_gap` | `242-244` | `shouldSetNextMadeSequenceGap` | **Ported** for the decision: only non-documents moves delegate. |
| `_search_l10n_latam_use_documents` | `246-249` | `searchUseDocuments` | **Ported**: the domain for `=`/`!=`; null is Odoo's `NotImplemented` (the ORM then searches in Python). |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_latam_document_type_id`, `l10n_latam_use_documents` | `9-13` | none | **Out of scope**: related stored fields (the move-line sidecar). |

### `account.move.reversal` wizard (`wizards/account_move_reversal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| the five wizard fields | `10-14` | none | **Out of scope**: field storage and compute wiring; the values are inputs. |
| `_compute_l10n_latam_manual_document_number` | `16-26` | `reversalManualDocumentNumber` | **Ported**: true only for a purchase journal, and only when the journal uses documents. The `account.move.new` is not built. |
| `_reverse_type_map` | `28-38` | `reverseTypeMap` | **Ported**: the exact map, including receipts reversing to the opposite receipt, no `out_refund` case and null for a miss. |
| `_compute_document_type` | `40-46` | `selectReversalDocumentType` | **Ported**: keep an available type, else the first, else null. |
| `_compute_documents_info` | `48-68` | `reversalDocumentsInfo` | **Ported** for one record: the multi-move UserError message with joined names, the single-move journal flag and whether the refund's document types must be read. Building the refund move is the caller's. |
| `_prepare_default_reversal` | `70-78` | `reversalDefaultValues` | **Ported** for the LATAM values; the base values are the caller's. |
| `_onchange_l10n_latam_document_number` | `80-87` | `onchangeReversalDocumentNumber` | **Ported**: the selected type formats the number. |

### `account.debit.note` wizard (`wizards/account_debit_note.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create_debit` | `7-15` | `shouldRecomputeDebitDocumentType` | **Ported** for the decision: when the action has a truthy `res_id`, recompute the new move's document type and run the onchange. Creating the move is the caller's. |
| `_prepare_default_values` | `17-21` | `debitNoteDefaultValues` | **Ported**: the base values with the LATAM document type cleared. |

### `account.invoice.report` (`report/invoice_report.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_latam_document_type_id` field | `8` | none | **Out of scope**: the field declaration on the report model; the SQL view it reads from is not ported. |
| `_select_list` | `10-11` | `invoiceReportSelectList` | **Ported**: appends `move_id.l10n_latam_document_type_id` to the selected columns. |

### Migration (`migrations/1.1/post-migration.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `migrate` | whole file | none | **Out of scope**: SQL data migration that clears `restrict_mode_hash_table` on purchase documents journals. Schema migrations live in `pkg-db`. |

## Not in this addon

Tax id / fiscal code validation, partner/company country helpers and export
decisions are sometimes assumed to belong to this addon, but it has none of
them as methods: VAT and fiscal-code validation live in the individual
localizations (`l10n_ar`, `l10n_cl`, ...) and the partner model, not here. The
only country behavior is `l10n_latam.document.type.country_id` (a stored field)
and `company_id.account_fiscal_country_id` as an input to `documentsDomain`.
There is no export flag or export decision in the source. Nothing is claimed
for those areas here.

## Out of scope

- Views, report templates, security and translations (`views/`, `report/`,
  `security/`, `i18n/`).
- ORM field definitions, compute/store wiring, recordset iteration, onchange
  and inverse plumbing, and every write.
- Sequence allocation, SQL domain composition and search fallback.
- The partial unique indexes and the post-migration SQL.
- The `account` and `account_debit_note` base models this addon extends; their
  ports live in `addon-account` and `addon-account-debit-note`.

## Unknown

- No differential run against Odoo. Expected values are transcribed from the
  source and, where cited, the localization integration tests.
- The base computes this addon delegates to (`null` results) are addon-account's
  ports; their exact composition with these decisions is not exercised end to
  end.
- Recordset ordering of the available document types comes from the database
  search (`_order = sequence, id`); the port takes the order as input and does
  not reproduce the search.
- Python truthiness edge cases are covered where the source relies on them
  (empty string, `0`, `False` prefix rendering), but the ORM's coercion of Char
  values is not modelled.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`
  except where a message interpolates it (the document prefix renders
  `False`, like Python `%s`).
- Errors are returned as values (typed codes/messages) instead of raised.
- Domain tuples are arrays, and field names in results are camelCase.
- Messages are the English source strings; Odoo's `_()` translation is not
  applied.