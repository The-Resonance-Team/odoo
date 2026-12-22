# Spain SII EDI behavior

`packages/addon-l10n-es-edi-sii` ports the pure part of Odoo 20's
`l10n_es_edi_sii` (Suministro Inmediato de Información): the invoice payload
builder sent to the SII web service, its tax breakdown, the invoice
configuration checks, the export/state decisions and the journal dashboard
domains. The public entry point is `packages/addon-l10n-es-edi-sii/index.ts`;
the modules under `lib/` stay private.

The tax amounts are computed by `pkg-tax`, which ports Odoo's
`_prepare_invoice_aggregated_taxes` machinery. This package adds the SII
grouping key, filters, recargo pairing and `FacturaExpedida`/`FacturaRecibida`
node shapes on top of it. No database, ORM, SOAP client, certificate or view
is ported, so no endpoint or storage behavior is claimed.

Status is per method, not general parity. "Ported, verified" means the listed
cases are checked against values transcribed from Odoo's own tests or code.

## `models/account_move.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_es_edi_is_required` | `:73-100` | `isEdiRequired` (`lib/requirement.ts`) | **Ported, verified** for non-invoices, non-ES companies, no agency, EU/non-EU partners, excluded Canary states, and ignore-only taxes. |
| `_compute_sql_l10n_es_edi_is_required` | `:102-128` | - | **Gap**: it is an ORM SQL compute on `account.move`; the stored-column decision is not modelled. |
| `_compute_l10n_es_edi_sii_data` | `:130-147` | `moveSiiState` (`lib/state.ts`) | **Ported, verified** for not-required, no-document, accepted, latest-by-date/id and the related CSV/error fields. |
| `_compute_sql_l10n_es_edi_sii_state` | `:149-158` | - | **Gap**: SQL CASE of the stored compute. |
| `_compute_sql_l10n_es_edi_sii_last_document_id` | `:160-175` | - | **Gap**: lateral join of the stored compute. |
| `_compute_need_cancel_request` / `_need_cancel_request` | `:177-188` | `needsCancelRequest` (`lib/requirement.ts`) | **Ported** for the SII term (`sent`, `accepted_with_errors`, `to_cancel`); the `super()` ORM term is not modelled. |
| `_compute_show_reset_to_draft_button` | `:190-198` | `showResetToDraft` | **Ported**, verified for sent/accepted-with-errors, draft and the base value. |
| `_is_draft_disabled` | `:200-205` | `isDraftDisabled` | **Ported**, verified for a sent SII document and the base value. |
| `button_request_cancel` | `:207-212` | `requestCancelSendsSii` | **Partly ported**: the decision to send a cancellation is ported; the action and its document creation are out of scope. |
| `_l10n_es_is_dua` | `:214-218` | inline in `invoiceInfo` (`lib/invoice-info.ts`) | **Ported**, verified through the purchase branch. |
| `_l10n_es_sii_lock_move` | `:224-230` | - | **Out of scope**: database row lock. |
| `action_l10n_es_send_sii` | `:236-241` | - | **Out of scope**: UI action. |
| `_l10n_es_sii_has_registration_csv` | `:243-245` | `hasRegistrationCsv` | **Ported**, verified for empty/blank/filled CSV. |
| `action_l10n_es_sii_send_in_batch` | `:247-261` | `filterMovesToProcess`, `groupMovesForSii`, `batchChunks`, `SII_MAX_BATCH_SIZE` (`lib/batch.ts`) | **Partly ported**: grouping `(company, sale, registration CSV)`, the 1000-move chunks and the posted/required filter are ported and verified; locking, web-service calls and `cr.commit` are out of scope. |
| `_send_l10n_es_sii_document` | `:265-340` | `communicationType` (`lib/document.ts`), `documentStateForResponse` (`lib/state.ts`) | **Partly ported**: the A0/A1 choice, the 1117 retry flag and the state write plan are ported; the lock, document creation and retry recursion are gaps. |
| `_l10n_es_sii_check_move_configuration` | `:342-411` | `checkMoveConfiguration` (`lib/configuration.ts`) | **Ported, verified** for the company VAT/certificate/agency/vendor-reference errors, duplicate tax types, multiple main tax types, the foreign-customer tax-scope error and skipped section/note lines. |
| `_l10n_es_edi_get_period` | `:472-478` | `siiPeriod` (`lib/dates.ts`) | **Ported, verified** for monthly and quarterly returns. |
| `_l10n_es_edi_get_invoices_info` | `:480-650` | `invoiceInfo`, `invoicesInfo` (`lib/invoice-info.ts`) | **Ported, verified** against Odoo tests 010, 020, 040, 100, 120 and 140. The registration-date write-back is a documented input default, and `l10n_es_real_estate_id` is an optional input (bridge module). |
| `_l10n_es_edi_get_invoices_tax_details_info` | `:651-741` | `invoiceTaxDetailsInfo` (`lib/taxes.ts`) | **Ported, verified** for S1/S2/S3, exemptions, not-subject amounts, retentions, recargo pairing, ISP, refund signs and the line filters. Odoo's `round_from_tax_lines` rounding is a gap (see below). |

## `models/account_journal.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_fill_sale_purchase_dashboard_data` | `:18-28` | `siiDashboardData`, `siiStateColor` (`lib/dashboard.ts`) | **Ported** values (`danger`/`warning`/`muted`); the ORM data dict is not modelled. |
| `_get_l10n_es_sii_pending_domain` | `:30-40` | `siiPendingDomain` | **Ported, verified** tuple by tuple, including `company_id in ids + [False]` and the 10-day window. |
| `_compute_l10n_es_sii_pending_count` | `:42-68` | `isSiiJournal`, `siiUrgencyDate`, `siiKanbanState` | **Partly ported**: the eligibility filter, the 36-hour urgency date and the urgent-over-error precedence are ported; the `_read_group` aggregation is a gap. |
| `action_l10n_es_sii_open_pending` | `:70-80` | `siiOpenPendingAction` | **Ported** as an action dictionary. |

## `models/l10n_es_edi_sii_document.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| URL and cipher constants | `:10-27` | constants in `lib/document.ts` | **Ported** as data. |
| `_get_zeep_operation` | `:29-84` | `agencyConnection`, `agencyAddress`, `webServiceHeader` | **Partly ported**: WSDL/address selection, test/production choice, header and Navarra namespaces are ported; the requests session, certificate and zeep client are out of scope. |
| `_compute_sii_json_file` | `:118-134` | `attachmentName`, `webServiceHeader`, `invoicesInfo` | **Partly ported**: the JSON payload is reproducible from the ported builders; base64/attachment storage is out of scope. |
| `_compute_xml_attachment` | `:136-158` | - | **Out of scope**: zeep XML serialization and attachment storage. |
| `_get_attachment_name` | `:164-166` | `attachmentName` | **Ported, verified** for slashes. |
| `action_download_json` / `action_download_xml` | `:168-176` | - | **Out of scope**: URL actions. |
| `_get_web_service_header` | `:178-195` | `webServiceHeader` | **Ported, verified** for ES and non-ES VAT, null VAT, empty and long names. |
| `_get_agency_urls` | `:160-176` | `agencyConnection` | **Ported, verified** for AEAT, Bizkaia, Gipuzkoa, Navarra and no agency, sale and purchase. |
| `_post_to_web_service` | `:318-378` | `documentStateForResponse` | **Partly ported**: the state, CSV, response message, chatter text, move cancellation and attachment decisions are ported and verified; the database writes are out of scope. |
| `_post_to_agency` | `:380-393` | - | **Gap**: SOAP call and transport error mapping. |
| `_process_response` | `:395-460` | `processSiiResponse` (`lib/response.ts`) | **Ported, verified** for `Correcto`, per-line success, accepted with errors (HTML-escaped), duplicates, 3001 on cancellation, 1117 retry, generic errors, unmatched documents and purchase matching by reference/NIF. |

## `models/account_move_send.py` and the other models

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_is_edi_sii_applicable` / `_resend_applicable` | `:10-19` | `siiExtraEdiApplicability` (`lib/requirement.ts`) | **Ported**, verified for to-send and settled states. |
| `_get_all_extra_edis` | `:21-35` | - | **Gap**: label/help registry of the send wizard. |
| `_call_web_service_before_invoice_pdf_render` | `:39-56` | - | **Out of scope**: sending orchestration. |
| `_get_default_extra_edis` | `:63-70` | - | **Out of scope**: trivial UI default. |
| wizard `_compute_extra_edi_checkboxes` | `wizard/account_move_send_wizard.py:8-19` | - | **Out of scope**: UI. |
| `res.company` SII fields and certificate compute | `models/res_company.py`, `models/certificate.py` | inputs of `SiiCompany` | **Out of scope**: storage and certificate records; the values are caller inputs. |
| `res.config.settings` | `models/res_config_settings.py` | - | **Out of scope**: settings UI. |
| data, demo, i18n, security, views | addon folders | - | **Out of scope**. |

## `l10n_es` helpers needed by SII

`l10n_es_edi_sii` depends on `l10n_es`; no `l10n_es` TypeScript package exists yet, so the pure helpers SII calls are ported here and cited in place.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_is_foreign` | `l10n_es/models/res_partner.py:72-74` | `isForeignPartner` (`lib/partner.ts`) | **Ported, verified** for ES, no country, other countries and ESN/N VAT prefixes. |
| `_l10n_es_has_identification` | `:76-83` | `hasSpanishIdentification` | **Ported**, verified. |
| `_l10n_es_get_additional_identifier_type` | `:95-106` | `additionalIdentifierType` | **Ported, verified** for the passport > VAT/foreign id > residence > other > fallback order. |
| `_l10n_es_edi_get_partner_info` | `:108-143` | `partnerInfo` | **Ported, verified** for NIF, IDOtro 02, 03, 06, the `error_1117` 07 extra id, and the `base.europe` (not EU-VAT) country list. |
| `_l10n_es_regime_code_aeat` | `l10n_es/models/account_tax.py:139-141` | `regimeCodeAeat` (`lib/regime.ts`) | **Ported, verified** for suffixed, plain and unset codes. |
| `l10n_es_invoice_type` compute | `l10n_es/models/account_move.py:66-129` | `SiiInvoice.l10nEsInvoiceType` input | **Gap**: the simplified/regular invoice-type decision belongs to `l10n_es` and is not ported; SII only reads the value. |
| `l10n_es_regime_code`, `l10n_es_real_estate_id`, `amount_total_signed` | l10n_es / account | `SiiInvoice` inputs | **Gap** as values: the caller supplies what the ORM would compute. |

## Verified versus unknown

Verified by `packages/addon-l10n-es-edi-sii/tests/` (92 tests):

- `invoice-info.test.ts`: the full `Cuerpo` entry of Odoo tests 010, 020, 040, 100, 120 and 140, plus the simplified-invoice and registration-date defaults.
- `taxes.test.ts`: S1 detail, ignore exclusion, NoSujeta, Exenta, retention totals, ISP, recargo folding, refund signs and the line filters.
- `partner.test.ts`: NIF/IDOtro branches and the identifier priority.
- `configuration.test.ts`: every error message and its order.
- `requirement-state.test.ts`: applicability, cancel/draft/reset decisions, move state and document write plans.
- `document-response.test.ts`: header, attachment name, agency endpoints and the response mapping.
- `dashboard-batch.test.ts`: domains, urgency/kanban state, colors, action dict and batch grouping/chunking.
- `dates-regime-move.test.ts`: date formatting and periods, regime codes and move predicates.

Unknown or not implemented:

- SOAP/zeep serialization, XML element order, certificates, HTTP sessions and transport errors.
- ORM computes, stored SQL columns, locks, commits and chatter.
- `_prepare_invoice_aggregated_taxes`'s `round_from_tax_lines` rounding from existing tax journal items (`pkg-tax` documents it as not ported; it is a no-op without manual tax amounts).
- The l10n_es invoice-type compute and the simplified-invoice limit.
- Translations: the English source strings are returned.

Evidence: `odoo-old/addons/l10n_es_edi_sii/`,
`odoo-old/addons/l10n_es/models/res_partner.py`,
`odoo-old/addons/l10n_es/models/account_tax.py`,
`odoo-old/addons/account/models/account_move.py`,
`odoo-old/addons/account/models/account_tax.py`,
`packages/pkg-tax/`, `packages/addon-l10n-vn/` (package shape) and the
tests under `packages/addon-l10n-es-edi-sii/tests/`.