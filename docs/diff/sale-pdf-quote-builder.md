# Sale PDF quotation builder behavior

The pure `sale_pdf_quote_builder` behavior lives in
`packages/addon-sale-pdf-quote-builder/lib/` and is exported from
`@odoo/addon-sale-pdf-quote-builder`. The functions take plain values: no ORM,
recordset, database, PDF bytes or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_pdf_quote_builder/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo. Storage for the addon's models is already mapped in
`pkg-db` (`packages/pkg-db/docs/schema-sales-map.md`) and is not repeated here.

## Scope

The addon's pure decisions: dynamic PDF form field value formatting and path
splitting, form field and document validation, PDF attachment assembly
decisions (grouping, prefixes, form flags, inherited keys), the basic form
field mapping and PDF field synchronisation plans, quotation document defaults
and the availability/onchange/upload plans, product document availability and
selection, the quote builder dialog parameters and the widget JSON update.
PDF parsing and writing, ORM fields and relations, access rules, controllers,
views, assets, QWeb and translations stay with the caller or are out of scope.

## ir_actions_report.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Quotation PDF stream assembly | `_render_qweb_pdf_prepare_streams` (`:21-86`) | `partitionDocumentsForQuote`, `formFieldPrefix` | **Partial**: the pure decisions are the early-continue when no document is selected (`:55-62`), the before/quote/after grouping (`:35-53`) and the per-document form field prefixes (`:96-119`). The PDF writer, form filling and stream replacement are out of scope. Evidence: `tests/pdf-attachments.test.ts`. |
| Product documents before and after the quotation | `_get_product_documents_before_and_after_quote` (`:88-93`) | `partitionDocumentsForQuote` in `lib/pdf-attachments.ts` | **Ported, verified**: `hidden` and `shown_on_product_page` go before the quotation, everything else after. Evidence: `tests/pdf-attachments.test.ts`, 1 test. |
| Document form field prefixes | `_add_documents_to_writer` (`:95-119`) | `formFieldPrefix` in `lib/pdf-attachments.ts` | **Ported, verified** for the prefix decision: `sol_id_<line>_product_document_id_<doc>__` for a product document, `quotation_document_id_<doc>__` otherwise. Iterating documents and reading their fields is the caller's. Evidence: `tests/pdf-attachments.test.ts`, 2 tests. |
| Form field mapping per document | `_update_mapping_and_add_pages_to_writer` (`:121-158`) | `getCustomFormFieldValue`, `formatFieldValue`, `formFieldPrefix` | **Partial**: the pure pieces are the dynamic/custom value choice (`:141-147`), the prefix and the "prefix only when the document has form fields" decision (`:156-158`). `document.ensure_one()` and the writer stay out. Evidence: `tests/order-params.test.ts`, `tests/field-values.test.ts`. |
| Dynamic form field value | `_get_value_from_path` (`:160-209`) | `splitFieldPath`, `formatFieldValue`, `formatFieldValues` in `lib/field-values.ts` | **Ported, verified** for the path split (`:178-179`) and the per-value formatting dispatch (`:181-207`): boolean Yes/No, monetary, the falsy rule with integer/float exceptions, date, datetime, selection label, relational display names and `str()`, joined with ', '. Gaps: `mapped`, sudo, field metadata and the locale formatters are caller inputs. Evidence: `tests/field-values.test.ts`, 9 tests, after `test_dynamic_fields_mapping_for_quotation_document` (`tests/test_pdf_quote_builder.py:77-112`) and `test_dynamic_fields_mapping_for_product_document` (`:113-155`). |
| Custom form field value | `_get_custom_value_from_order` (`:211-232`) | `getCustomFormFieldValue` in `lib/order-params.ts` | **Ported, verified**: line mapping first, else header or footer by document type, then document id then field name, defaulting to ''. The JSON decode is `parseCustomizablePdfFormFields`. Evidence: `tests/order-params.test.ts`, 3 tests. |
| Add pages and prefix text fields | `_add_pages_to_writer` (`:234-287`) | `mergeFormFieldFlags`, `inheritableFormFieldKeys`, `INHERITABLE_TEXT_FIELD_KEYS` in `lib/pdf-attachments.ts` | **Ported, verified** for the decisions: read-only and multiline bits are OR-ed into the existing flags (`:271-273`), and the inheritable keys (`/FT`, `/DA`, `/Q`) the parent has and the field lacks are copied before `/Parent` is dropped (`:254`, `:277-283`). Mutating annotations with PdfFileReader/Writer is out of scope. Evidence: `tests/pdf-attachments.test.ts`, 3 tests. |

## sale_pdf_form_field.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Fields, selection and unique constraint | `name`, `document_type`, `path`, the m2m fields and `_unique_name_per_doc_type` (`:17-47`) | `FORM_FIELD_DOCUMENT_TYPE_SELECTION`, `FORM_FIELD_ORDER`, `FORM_FIELD_UNIQUE_CONSTRAINT` in `lib/form-fields.ts` | **Ported, verified** for the selection map, order and constraint description; the columns are storage (pkg-db). Evidence: `tests/form-fields.test.ts`, 1 test. |
| Form field name constraint | `_check_form_field_name_follows_pattern` (`:50-74`) | `checkFormFieldName` in `lib/document-checks.ts` | **Ported, verified**: alphanumerics, hyphens and underscores, and the `sol_id_` prefix refused. The English messages are returned, not raised. Evidence: `tests/document-checks.test.ts`, 3 tests. |
| Existing and valid path constraint | `_check_valid_and_existing_paths` (`:76-113`) | `checkPathPattern`, `checkFieldPath` in `lib/document-checks.ts` | **Ported, verified** for the path pattern (`:86-94`) and the model walk (`:96-113`) from sale.order or sale.order.line metadata. Gap: Odoo also raises when a mapped recordset is empty (`Model == []`), which depends on data, not metadata. Evidence: `tests/document-checks.test.ts`, 4 tests. |
| Document type compatibility constraint | `_check_document_type_and_document_linked_compatibility` (`:116-135`) | `checkDocumentTypeCompatibility` in `lib/document-checks.ts` | **Ported, verified**: a quotation document field cannot link product documents and a product document field cannot link quotation documents. Evidence: `tests/document-checks.test.ts`, 2 tests. |
| Basic mapped form fields | `_add_basic_mapped_form_fields` (`:137-200`) | `BASIC_MAPPED_FORM_FIELDS`, `planBasicMappedFormFields` in `lib/form-fields.ts` | **Ported, verified**: the two name-to-path dictionaries in source order (`:139-187`) and the "filter only when something exists" plan (`:188-200`). The search and `create` are DML and stay out. Evidence: `tests/form-fields.test.ts`, 5 tests. |
| Post-upgrade assignment | `_cron_post_upgrade_assign_missing_form_fields` (`:202-208`) | `planFormFieldSync` | **Partial**: the per-record sync decision is ported; the two `search([])` reads and the cron trigger are out of scope. |
| Encrypted or unreadable PDF | `_ensure_document_not_encrypted` (`:210-223`) | `checkDocumentProcessable`, `UNPROCESSABLE_PDF_ERROR` in `lib/document-checks.ts` | **Ported, verified** for the decision: encrypted or unreadable (DependencyError/PdfReadError) is refused with Odoo's message. Reading the PDF is the caller's. Evidence: `tests/document-checks.test.ts`, 2 tests, including the exact message asserted by `test_wrong_pdf` (`tests/test_controllers.py:9-23`). |
| Create or update form fields from PDFs | `_create_or_update_form_fields_on_pdf_records` (`:225-250`) | `planFormFieldSync` in `lib/form-fields.ts` | **Ported, verified**: per document and unique field name, link the existing field or create it once and link it afterwards. The commands and the record writes are the caller's. Evidence: `tests/form-fields.test.ts`, 2 tests. |

## quotation_document.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Model, order, fields and defaults | `_order`, `document_type`, `active`, `sequence`, `add_by_default` (`:9-53`) | `DOCUMENT_TYPE_SELECTION`, `QUOTATION_DOCUMENT_DEFAULTS`, `QUOTATION_DOCUMENT_ORDER` in `lib/quotation-document.ts` | **Ported, verified** for the selection, defaults and order; the columns and relations are storage (pkg-db). Evidence: `tests/quotation-document.test.ts`, 1 test. |
| Access domain | `_access_domain` (`:55-60`) | none | **Out of scope**: access rules and the attachment access check. |
| PDF validity constraint | `_check_pdf_validity` (`:62-72`) | `checkQuotationDocumentPdf`, `NON_PDF_HEADER_FOOTER_ERROR` in `lib/document-checks.ts` | **Ported, verified** for the decision: a document with content needs a mimetype ending in 'pdf', then must be processable; the first error wins. Reading content and mimetype is the caller's. Evidence: `tests/document-checks.test.ts`, 4 tests. |
| Form field compute | `_compute_form_field_ids` (`:74-85`) | `shouldParseQuotationDocument`, `planFormFieldSync` | **Partial**: the clear-then-parse decision and the sync plan are ported; the relation assignment is DML. Evidence: `tests/quotation-document.test.ts` (parse decision) and `tests/form-fields.test.ts` (sync). |
| Open form fields action | `action_open_pdf_form_fields` (`:87-103`) | none | **Out of scope**: window action and context. |
| Create override | `create` (`:105-110`) | none | **Out of scope**: DML that points the attachment at the document. |

## product_document.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Form field relation | `form_field_ids` (`:10-18`) | none | **Out of scope**: storage and the domain. |
| Form field compute | `_compute_form_field_ids` (`:20-33`) | `shouldParseProductDocument`, `planFormFieldSync` | **Partial**: only documents with content and a PDF mimetype are parsed (`:26-28`); the sync plan is shared with quotation documents. The relation assignment is DML. Evidence: `tests/product-document.test.ts` and `tests/form-fields.test.ts`. |
| Open form fields action | `action_open_pdf_form_fields` (`:35-49`) | none | **Out of scope**: window action and context. |

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Default headers and footers | `_default_quotation_document_ids` (`:11-16`) | `buildDefaultQuotationDocumentDomain` in `lib/quotation-document.ts` | **Ported, verified**: the company domain plus "not restricted to a template" and "add by default". The company domain from `_check_company_domain` is the caller's. Evidence: `tests/quotation-document.test.ts`, 1 test. |
| Available headers and footers | `_compute_available_quotation_document_ids` (`:39-56`) | `filterAvailableQuotationDocuments` in `lib/quotation-document.ts` | **Ported, verified**: a template-less document is always available, a templated one only to its templates. The search, sudo and company domain are the caller's. Evidence: `tests/quotation-document.test.ts`, 2 tests. |
| Quote builder availability | `_compute_is_pdf_quote_builder_available` (`:58-70`) | `computeIsPdfQuoteBuilderAvailable` in `lib/quotation-document.ts` | **Ported, verified**: available when any quotation or product document is available. Evidence: `tests/quotation-document.test.ts`, 1 test. |
| Template onchange | `_onchange_sale_order_template_id` (`:72-85`) | `planQuotationDocumentsOnTemplateChange` in `lib/quotation-document.ts` | **Ported, verified**: intersect with the available documents, then add the template's company-compatible default documents. Evidence: `tests/quotation-document.test.ts`, 4 tests, after `test_quotation_document_is_removed_on_template_change` (`tests/test_pdf_quote_builder.py:166-186`), `test_quotation_document_is_added_iff_default` (`:365-370`), `test_default_quotation_document_is_added_iff_available` (`:372-384`) and `test_quotation_document_is_removed_if_unavailable` (`:386-398`). |
| Quote builder dialog parameters | `get_update_included_pdf_params` (`:87-182`) | `buildIncludedPdfParams` in `lib/order-params.ts` | **Ported, verified**: the available/selected union, header/footer split, selected split, first line of a line label, '.pdf' stripped from line file names, selection flags and stored custom values, and lines without documents dropped. Gaps: access checks and sudo reads are the caller's, and `env._` translation is not ported (English Header/Footer). Evidence: `tests/order-params.test.ts`, 5 tests, after `test_product_document_dialog_params_access` (`:157-164`) and `test_custom_content_kanban_like` (`:355-363`). |

## sale_order_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Available/selected fields | `available_product_document_ids`, `product_document_ids` (`:11-27`) | none | **Out of scope**: storage and the selection domain. |
| Product onchange | `_onchange_product` (`:29-37`) | `filterSelectedProductDocuments` in `lib/product-document.ts` | **Ported, verified**: selected documents are kept only while available. Evidence: `tests/product-document.test.ts`, 1 test, after `test_onchange_product_removes_previously_selected_documents` (`tests/test_pdf_quote_builder.py:203-220`). |
| Available product documents | `_compute_available_product_document_ids` (`:39-64`) | `isAvailableProductDocument`, `buildAvailableProductDocumentDomain`, `assembleAvailableProductDocuments` in `lib/product-document.ts` | **Ported, verified**: the binary/non-empty/PDF leaves (`:44-48`), the product-or-template domain (`:49-56`) and the grouping/ordering assembly (`:58-64`) with product documents before template ones. The read_group query is the caller's. Evidence: `tests/product-document.test.ts`, 5 tests, after `test_non_pdf_attachment_not_available_in_quote_builder` (`:187-201`), `test_available_documents_order` (`:222-236`) and `test_available_documents_multiple_products` (`:238-281`). |

## sale_order_template.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Headers and footers relation | `quotation_document_ids` (`:10-16`) | none | **Out of scope**: storage (pkg-db). |

## controllers/quotation_document.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Upload company decision | `upload_document` (`:21-56`) | `planUploadDocumentValues` in `lib/quotation-document.ts` | **Ported, verified** for the values: with a sale order template, its company (possibly none) and id; otherwise the current company. The HTTP route, file list, create, flush and error responses are out of scope. Evidence: `tests/quotation-document.test.ts`, 2 tests, after `test_quotation_document_upload_no_template` (`tests/test_pdf_quote_builder.py:283-317`) and `test_quotation_document_upload_for_template` (`:319-353`). |

## static/src/js

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Widget JSON update | `updateJson` (`custom_content_kanban_like_widget/custom_content_kanban_like_widget.js:52-88`) | `buildCustomizablePdfFormFieldsJson` in `lib/quote-builder-widget.ts` | **Ported, verified**: selected documents only, keyed by id, with `document_name` and the custom field name-value map, lines nested under their line id. Stringifying and writing the record field is the caller's. Evidence: `tests/quote-builder-widget.test.ts`, 3 tests, after `test_custom_content_kanban_like` (`tests/test_pdf_quote_builder.py:355-363`). |
| Save product document | `saveProductDocument` (`:90-107`) | none | **Out of scope**: x2many commands, save options and the record update. |
| Save quotation document | `saveQuotationDocument` (`:109-127`) | none | **Out of scope**: the record update. |
| Widget setup and state | `setup`, `updateState` (`:16-50`) | none | **Out of scope**: services, hooks, record state and the ORM call. |
| Custom field card | `custom_field_card/custom_field_card.js` | none | **Out of scope**: UI component, signals and autoresize. |
| Quotation document kanban | `quotation_document_kanban_*.js` | none | **Out of scope**: view, controller, upload button and routes. |
| Tour | `static/tests/tours/custom_content_kanban_like_tests.js` | none | **Out of scope**: browser tour. |

## Gaps

- **PDF reading and writing**: no PDF library is ported. `checkDocumentProcessable` takes the reader's result, and `mergeFormFieldFlags`/`inheritableFormFieldKeys` take the parsed field and parent dictionaries. The writer mutation of `_add_pages_to_writer` and the stream assembly of `_render_qweb_pdf_prepare_streams` are not implemented.
- **ORM record traversal**: `mapped`, `_fields` metadata, sudo, record display names, `_description_selection` and the field values themselves are caller inputs. `checkFieldPath` walks metadata supplied by a resolver.
- **Locale formatting**: `format_amount`, `format_date` and `format_datetime` (language, timezone and currency) are caller callbacks; the port decides which one applies.
- **Translations**: `env._` is not ported. Messages and labels are the English source strings ('Yes', 'No', 'Header', 'Footer').
- **Access rules and sudo**: `_access_domain`, `check_access` and the sudo reads are not modelled.
- **Data-dependent path check**: Odoo raises `Model == []` when a mapped recordset is empty; that depends on data, not metadata, and is not reproduced.
- **Unicode `\w`**: Odoo's Python patterns accept Unicode word characters; JavaScript's ASCII `\w` is used instead.
- **Python float text**: integral floats print with `.0`, but exponent formatting of extreme magnitudes follows JavaScript, not Python.
- **Widget services**: the ORM calls, x2many commands and record updates of the widget are not ported.
- **Storage and DML**: the models, tables and relations are mapped in pkg-db; creates, writes and the cron are out of scope.
- **HTTP**: the upload controller's request handling, file storage and JSON error responses are out of scope; only its company decision is ported.

## Intentional differences

- The ports return plain data (error messages, value dictionaries, id lists, command plans) instead of raising, assigning recordsets or mutating PDF objects.
- Ids are `bigint`, matching the storage layer.
- `buildIncludedPdfParams` receives the documents already read; Odoo's recordset union and access checks happen before the call.
- `planFormFieldSync` returns commands without ids, since new form field ids are assigned by the caller.
