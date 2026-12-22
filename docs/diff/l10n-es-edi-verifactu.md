# Spain Veri*Factu EDI

## Scope

Odoo 20 `l10n_es_edi_verifactu` is the Spanish Veri*Factu localization: it
builds the AEAT JSON record from an invoice, computes the record fingerprint,
validates it, chains documents per issuer, batches and sends them over SOAP,
and stores the AEAT response on each document.

The rewrite adds `packages/addon-l10n-es-edi-verifactu`: one root entry point,
`packages/addon-l10n-es-edi-verifactu/index.ts`, with `lib/` private. Tests
import only that root file. The package imports only `pkg-currency` and
`pkg-tax` entry points, so it declares no addon tier in
`.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_es_edi_verifactu/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM wiring, views, data, controllers or DML around it are ported. The
SOAP/HTTP transport, certificate handling and the zeep client are out of
scope.

## Method mapping

### `models/verifactu_document.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `VERIFACTU_VERSION`, `BATCH_LIMIT` | `27-29` | `VERIFACTU_VERSION`, `BATCH_LIMIT` | **Ported**: constants. |
| `_verifactu_valid_clave_regimen` | `32-38` | `validClaveRegimen` | **Ported**: suffix-stripped sets, IGIC (`03`) has its own list, IPSI/unset fall back to IVA. |
| `_sha256` | `40-43` | `sha256Upper` | **Ported** with a self-contained SHA-256; checked against standard digests. |
| `_get_zeep_operation` | `45-81` | none | **Out of scope**: WSDL/zeep client, certificate session, SOAP operation. |
| Document fields, selection and help | `85-195` | none | **Out of scope**: storage (see [Modern schema](modern-schema-rewrite.md)); the selection values are typed in `lib/types.ts`. |
| `_compute_display_name` | `197-200` | none | **Out of scope**: translated display name. |
| `_compute_json_attachment_filename` | `202-207` | `attachmentFilename` | **Ported**: `verifactu_registro_{chain_index}_{alta\|anulacion}.{json\|xml}`. |
| `_never_unlink_chained_documents` | `209-212` | none | **Out of scope**: ORM `ondelete` guard and `UserError`. |
| `_get_document_dict` | `214-219` | `parseDocumentJson` | **Ported**: empty dict without content, parsed JSON otherwise. |
| `_get_record_identifier` | `221-225` | `extractRecordIdentifiers` | **Ported** (an empty set returns nothing in Odoo; the caller passes a document dict). |
| `_extract_record_identifiers` | `227-257` | `extractRecordIdentifiers` | **Ported**: IDFactura, fingerprint, QR and rectification fields; a cancellation reads the `*Anulada` names. |
| `_format_errors` | `259-269` | none (returns `{ title, messages }` from `resolveDocumentResponse` / `checkRecordValues`) | **Gap**: the HTML rendering is `account.move.send._format_error_html` (see [Account EDI](account-edi.md)); the descriptor is returned instead. |
| `_get_tax_details` | `271-299` | grouping functions in `lib/tax.ts`; aggregation split with `pkg-tax` | **Ported in two parts**: the Veri*Factu grouping decisions are `baseLineFilter`, `totalGroupingFunction`, `taxDetailsGroupingFunction`; the tax computation and aggregation are `pkg-tax` (`computeAll`, `aggregateBaseLines`, `aggregateBaseLineTaxDetails`). The `TaxDetails` shape is typed in `lib/types.ts`. |
| `_filter_waiting` | `301-302` | `isWaiting`, `filterWaiting` | **Ported**. |
| `_get_last` | `304-305` | `lastDocument` | **Ported** for the decision; the input order is Odoo's `_order` (`create_date DESC, id DESC`). |
| `_get_state` | `307-321` | `documentState` | **Ported**. Odoo case: `tests/test_document.py` `test_get_state_distinguishes_invalid_from_rejected`. |
| `_get_qr_code_img_url` | `323-342` | `qrCodeImgUrl`, with `quotePlus`/`urlEncode` | **Ported**. Odoo vector: `tests/test_json.py` `test_invoice_3` (the exact barcode URL). The report/QR image rendering is out of scope. |
| `_check_record_values` | `344-451` | `checkRecordValues` | **Ported** for every check, in Odoo's source order, with stable codes and Odoo's English source text. The set/ref lookups (`partner_simplified`, tax type descriptions) are supplied by the caller. |
| `_create_for_record` | `453-550` | none (its validation and rendering are ported above) | **Out of scope**: creates records and attachments, reads the issuer sequence, logs; the chain-sequence `ValueError`/`OperationalError` handling is transaction behavior. |
| `_format_date_type` | `552-557` | `formatDateType` | **Ported**: XSD `fecha` as `DD-MM-YYYY`, falsy stays null. |
| `_round_format_number_2` | `559-567` | `roundFormatNumber2` | **Ported**: `float_round` at 0.01 (`pkg-currency`) then `float_repr` at 2 digits (`pkg-tax`). |
| `_render_vals` | `569-608` | `renderVals` | **Ported** for the composition and the recursive None/False removal. The generation timestamp is supplied (`isoDateTimeWithOffset` formats an instant in Europe/Madrid). |
| `_render_vals_operation` | `610-714` | `renderOperation` | **Ported**: IDFactura (or `*Anulada`), emisor, Destinatarios/self-billing, TipoFactura, TipoRectificativa, FechaOperacion per move type, FacturasRectificadas and ImporteRectificacion. Odoo vectors: `tests/files/test_invoice_1*.json`, `test_invoice_simplified_partner.json`. |
| `_render_vals_previous_submissions` | `716-750` | `renderPreviousSubmissions` | **Ported**: `Subsanacion`/`RechazoPrevio` for submissions, `SinRegistroPrevio`/`RechazoPrevio` for cancellations. Odoo case: `test_generation_error_does_not_trigger_rejected_before`. |
| `_render_vals_monetary_amounts` | `752-871` | `renderMonetaryAmounts` | **Ported**: DetalleDesglose per grouping key, recargo pairing per record, exempt and N1/N2/S2 field rules, Macrodato and the no-subject-excluded totals. Odoo vectors: `tests/files/test_invoice_2.json`, `test_invoice_3.json`, `test_invoice_4.json`, `test_invoice_export.json`, `test_invoice_multi_currency_1.json`. |
| `_get_db_identifier` | `873-876` | `databaseIdentifier` | **Ported**: the SHA-256 of `database.uuid`; the parameter read is the caller's. |
| `_render_vals_SistemaInformatico` | `878-905` | `renderSistemaInformatico` | **Ported**: the software block; the Spanish-company count, release version and installation number are supplied. |
| `_update_render_vals_with_chaining_info` | `907-934` | `updateRenderValsWithChainingInfo` | **Ported**: PrimerRegistro/RegistroAnterior, TipoHuella `01` and the fingerprint. Odoo vector: `tests/files/test_multiple_invoices_with_predecessor.json` (three chained records). |
| `_fingerprint` | `936-956` | `fingerprint` | **Ported** and checked against the three AEAT documentation examples of `tests/test_json.py` `test_huella_generation`. |
| `_l10n_es_edi_verifactu_get_obligado_partner` | `958-969` | `documentObligadoPartner` | **Ported**: the move's obligado, else the company partner. |
| `trigger_next_batch` | `971-1039` | `planNextBatch` | **Ported** as a plan: chain-order batching with `BATCH_LIMIT`, waiting-time gate, per-issuer grouping and the 60-second re-trigger. The row lock, cron lookup and `_trigger` are the caller's. Odoo cases: `test_mark_for_next_batch`, `test_response_issue`, `test_trigger_next_batch_mixed_obligados` (one group per ObligadoEmision). |
| `_send_batch` | `1041-1145` | `parseRegistrationResponse` | **Ported** for the response reading: CSV, waiting time, `EstadoRegistro`/`EstadoRegistroDuplicado` maps and the AEAT error strings. The SOAP call and its exception branches (SSL, timeout, SOAP fault) are out of scope; the transport supplies `batchFailure`. |
| `_send_as_batch` | `1147-1257` | `resolveDocumentResponse`, `nextBatchTime`, `shouldCancelMoveAfterSending`, `hasBatchIncident` | **Ported** as decisions: per-document response selection (batch failure, line, not found), duplicate-after-timeout handling, error titles, state/CSV writes, waiting-time update, post-send cancellation. Locks, commits and the send call are the caller's. Odoo cases: `test_batch_single_*`, `test_response_parsing_error_document_not_found`, `test_certificate_issue` (the error branch only). |
| `_send_as_batch_check` | `1259-1277` | `batchSendCheck` | **Ported**: NIF length, certificate and all-documents-waiting checks. |
| `_get_batch_dict` | `1279-1298` | `batchDict` | **Ported**: the Cabecera (obligado, incident flag) and the record list. |
| `_extract_record_key` | `1300-1302` | `extractRecordKey`, `recordKey` | **Ported**: Odoo's `str((issuer, name))` tuple text is reproduced so maps stay comparable. |
| `_cancel_after_sending` | `1304-1314` | `shouldCancelMoveAfterSending` | **Ported** as the predicate; the `button_cancel` call and its error logging are the caller's. |
| `_compute_xml_attachment` | `1316-1333` | `attachmentFilename` | **Gap**: only the filename is pure; the XML is produced by the zeep message serialization, which is out of scope. |
| `action_download_xml` | `1335-1341` | none | **Out of scope**: URL action. |

### `models/account_move.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`l10n_es_edi_verifactu_*`) | `6-58` | none | **Out of scope**: storage. |
| `_auto_init` | `60-67` | none | **Out of scope**: SQL column creation. |
| `_l10n_es_get_tax_applicability` | `69-81` | `taxApplicabilityForMove` | **Ported**: false when Veri*Factu is not required; the super value otherwise (caller-supplied). |
| `_compute_l10n_es_edi_verifactu_state` | `83-87` | `documentState` | **Ported**. |
| `_compute_l10n_es_edi_verifactu_qr_code` | `89-95` | `lastDocument` + `qrCodeImgUrl` | **Ported** for the selection; the field compute is the caller's. |
| `_compute_l10n_es_edi_verifactu_warning` | `97-125` | `moveWarning` | **Ported** for the warning text and level; Odoo stores HTML, the English text is returned. |
| `_compute_show_reset_to_draft_button` | `127-139` | `allowsResetToDraft` | **Ported** for the Veri*Factu override; the account super value is the caller's. |
| `_l10n_es_edi_verifactu_action_go_to_journal_entry` | `141-149` | none | **Out of scope**: action dict with view references and context. |
| `l10n_es_edi_verifactu_button_cancel` | `151-157` | none | **Gap**: access check, `ValidationError` and marking for the next batch; the allowed-state condition is trivial and not exposed separately. |
| `_l10n_es_edi_verifactu_check` | `159-166` | none | **Gap**: the posted check is folded into the caller's record values (`invoiceDate` presence is checked in `checkRecordValues`); the move state itself is not. |
| `_l10n_es_edi_verifactu_get_record_values` | `168-244` | `verifactuMoveType`, `moveSign` | **Ported** for the move-type and sign decisions; gathering the ORM fields, tax lines and documents is out of scope. |
| `_l10n_es_edi_verifactu_create_documents` | `246-254` | none | **Out of scope**: ORM loop. |
| `_l10n_es_edi_verifactu_mark_for_next_batch` | `256-261` | none | **Out of scope**: create then `trigger_next_batch`. |
| `_compute_display_send_button` | `263-273` | `displaySendButton` | **Ported**: posted self-billing vendor bill on a Veri*Factu Spanish company. |
| `_l10n_es_edi_verifactu_get_obligado_partner` | `275-283` | `obligadoPartner` | **Ported**: the vendor for self-billing, else the company partner. |
| `_reverse_moves` | `285-295` | `reverseMoveInvoiceType` | **Ported**: the cancellation half keeps F1/F2. |

### `models/account_tax.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_es_regime_code_labels` | `8-20` | `verifactuRegimeCodeLabels` | **Ported**: the four Veri*Factu-only labels. |
| `_compute_l10n_es_available_regime_codes`, `_compute_l10n_es_regime_code` | `22-28` | none | **Out of scope**: depends-only computes; the underlying catalog decision is `availableRegimeCodes` on `res.company`. |
| `_l10n_es_edi_verifactu_get_applicability_name_map` | `30-40` | `applicabilityNameMap` | **Ported**. |
| `_l10n_es_get_applicability` | `42-50` | `applicabilityOrOther` | **Ported**: unset falls back to `05`. |
| `_l10n_es_edi_verifactu_get_tax_details_functions` | `52-90` | `baseLineFilter`, `totalGroupingFunction`, `taxDetailsGroupingFunction` | **Ported**: the three callbacks; the regime-code fallback is supplied by the caller. |

### `models/res_company.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `5-21` | none | **Out of scope**: storage; test environment defaults to true. |
| `_l10n_es_edi_verifactu_get_endpoints` | `23-47` | `verifactuEndpoints` | **Ported**: test/production WSDL port, SOAP and QR hosts. |
| `_l10n_es_edi_verifactu_get_certificate` | `49-55` | none | **Out of scope**: certificate records and search. |
| `_l10n_es_regime_available_codes` | `57-65` | `availableRegimeCodes` | **Ported**: sale taxes of a Veri*Factu company use the Veri*Factu catalog, IGIC when applicable; purchases and other companies fall back. |

### `models/res_partner.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_es_edi_verifactu_get_values` | `7-10` | `verifactuPartnerValues` | **Ported**: the shared ID info plus the 120-character name. The ID-type priority matrix is `l10n_es`'s `_l10n_es_edi_get_partner_info`, which is not in this addon and is supplied by the caller; Odoo's wiring test `tests/test_verifactu_partner_id_types.py` is not reproducible here. |

### Other models and wizards

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `models/verifactu_issuer.py` (issuer, sequence, last document) | file | none | **Out of scope**: ORM search/create, `ir.sequence` and the unlink guard. The sequence-prefix error case (`test_verifactu_sequence_with_prefix`) depends on `next_by_id`. |
| `models/account_move_send.py` `_l10n_es_edi_verifactu_get_move_info` | `9-22` | `getMoveInfo` | **Ported**: the four move sets. |
| `models/account_move_send.py` `_is_es_verifactu_applicable` | `24-25` | `isEsVerifactuApplicable` | **Ported**. |
| `models/account_move_send.py` `_get_all_extra_edis` | `27-35` | none | **Gap**: the send-wizard dict wiring. |
| `models/account_move_send.py` `_get_alerts` | `37-64` | none | **Gap**: alert dicts with action references. |
| `models/account_move_send.py` `_call_web_service_before_invoice_pdf_render` | `66-112` | none (the document error decisions are in `checkRecordValues`) | **Gap**: send orchestration with commits and redirect errors. |
| `models/account_move_send.py` `_hook_if_errors` | `114-123` | none | **Out of scope**: raises `RedirectWarning`. |
| `models/account_move_send.py` `_get_move_constraints` | `125-137` | `dropsMoveTypeConstraint` | **Ported** as the predicate. |
| `models/account_journal_dashboard.py` `_fill_sale_purchase_dashboard_data` | `7-27` | `rejectedCountsByJournal` | **Ported** for the counting; `read_group` is the caller's. |
| `models/certificate.py`, `models/res_config_settings.py` | files | none | **Out of scope**: storage and settings. |
| `wizard/account_move_reversal.py` `_modify_default_reverse_values` | `7-14` | `reverseWizardInvoiceType` | **Ported** for the R4/R5 choice; the substituted-entry id write is the caller's. |
| `wizard/account_resequence.py` `_compute_l10n_es_edi_verifactu_required_in_prod` | `11-17` | `requiredInProd` | **Ported**. |
| `const.py` | file | `VERIFACTU_SHARED_CODES`, `VERIFACTU_REGIME_CODES_IVA`, `VERIFACTU_REGIME_CODES_IGIC` | **Ported** as data. |
| `data/`, `views/`, `security/`, `i18n/`, `static/`, `demo/` | dirs | none | **Out of scope**: ORM data loading, views, access rules, translations and assets. |

## Intentional differences

- Recordsets become plain values: partner IDs are `{ NIF | IDOtro, NombreRazon }`,
  documents are objects with string ids, and the `account.tax` recordset of
  recargo taxes becomes their id array. Odoo's frozendict grouping keys are
  compared by value.
- Translated texts become English source strings, stable error codes or
  descriptors. HTML formatting and the user language are the caller's.
- `checkRecordValues` returns a list of `{ code, message }` instead of raising
  and returning translated strings; the texts are Odoo's English source text
  with the same interpolation.
- The clock is a parameter (`generationTime`, `now`) instead of
  `fields.Datetime.now`; the timezone formatting is `isoDateTimeWithOffset`.
- SQL and ORM effects (writes, creates, unlinks, locks, commits, cron triggers)
  are returned as plans or predicates and performed by the caller.

## Verified versus unknown

Verified against vectors transcribed from the Odoo tests:

- The three fingerprint examples of `tests/test_json.py`
  `test_huella_generation` (AEAT documentation values).
- The batch dicts of `tests/files/*.json` for a regular invoice, a credit
  note, a reversal for substitution, a correction by substitution, a
  cancellation, recargo de equivalencia, withholding, 0%/exempt/no-subject/ISP
  taxes, export, simplified partner, multi-currency and three chained records
  with a predecessor. Inputs are the plain values of each Odoo scenario.
- The exact QR barcode URL of `test_json.py` `test_invoice_3`.
- The AEAT responses of `tests/responses/*.json` through the response parser
  and the per-document decision (accepted, rejected, registered with errors,
  duplicate with and without read timeout, record not found, batch failure).
- The batching scenarios of `test_mark_for_next_batch`, `test_response_issue`
  and the mixed-obligado grouping.

Unknown or not implemented:

- The SOAP transport, certificate/session handling, zeep XML validation and
  the XML attachment generation.
- The full tax computation of `_get_tax_details`: the grouping decisions are
  here, the amounts are `pkg-tax`'s (its own ledger documents parity).
- The `l10n_es` partner ID matrix, regime-code mapping and tax type catalogs,
  which live outside this addon.
- The issuer sequence semantics (no-gap sequence, prefix error).
- Any view, report, dashboard rendering or translation.

Evidence: `odoo-old/addons/l10n_es_edi_verifactu/` at commit `67611077d3ee`,
and the tests under `packages/addon-l10n-es-edi-verifactu/tests/`.
