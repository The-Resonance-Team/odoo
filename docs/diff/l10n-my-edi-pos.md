# Malaysia PoS e-invoicing (MyInvois) behavior

`packages/addon-l10n-my-edi-pos` ports the pure behavior of Odoo 20's
`l10n_my_edi_pos` on top of the already-ported `l10n_my_edi`
(`packages/addon-l10n-my-edi`). The public entry point is
`packages/addon-l10n-my-edi-pos/index.ts`; the modules in `lib/` are private.

Odoo implements this addon as ORM models extending `pos.order`,
`myinvois.document`, `res.partner` and `account.edi.xml.ubl_myinvois_my`, plus a
consolidation wizard, a portal controller, views, assets and translations. The
rewrite keeps only the DB-free decisions: it takes plain snapshots of the same
field values and returns the same values, domains, action payloads, messages
and numbers. No ORM model, HTTP call, XML serialization, view, asset, data file
or translation is ported.

"Ported" below means implemented and covered by tests whose expected values
are transcribed from the Odoo source or its Python tests (no live Odoo run was
made for this package). "Gap" means pure behavior not ported yet. "Out of
scope" means the behavior needs the ORM, storage, HTTP, XML, mail, a view, an
asset or a report, and is not claimed.

## `models/pos_order.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `consolidated_invoice_ids` field | :15-24 | `POS_CONSOLIDATED_INVOICE_RELATION` | **Ported** as a field mapping (comodel, relation, columns, groups); the storage is **Out of scope**. |
| `l10n_my_edi_state` field | :26-36 | `MYINVOIS_STATE_SELECTION`, `POS_MYINVOIS_STATE_FIELD` | **Ported** as a field mapping (selection, compute name, store, groups); the stored column is **Out of scope**. |
| `_compute_l10n_my_edi_state` | :41-48 | `computePosEdiState` | **Ported**, tested for the active-invoice state, an active invoice without state (no fallback), and the account move state. |
| `_process_order` | :53-90 | `processOrderRefundDecision` | **Ported** decisions: EDI-enabled and refunded-order guards, singly-invoiced or consolidated submitted states, both UserError messages, and the consolidated-invoice link. The actual order creation/write is **Out of scope**. |
| `_generate_pos_order_invoice` | :92-130 | `posOrderInvoiceError` | **Ported** guards: consolidated order, partner identification, TIN, and the refund-of-submitted-consolidated skip. Invoice creation, the `generate_pdf` context, the proxy send and the PDF generation are **Out of scope**. |
| `action_show_myinvois_documents` | :132-134 | `activeConsolidatedInvoice`, `posDocumentsAction` | **Ported** decision (delegates to the active consolidated invoice); the UI dispatch is **Out of scope**. |
| `_get_active_consolidated_invoice` | :139-141 | `activeConsolidatedInvoice` | **Ported**, union order and the `including_in_progress` flag tested. |

## `models/res_partner.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_frontend_writable_fields` | :7-12 | `posFrontendWritableFields` | **Ported**, including the parent set and the non-mutation of the input. |

## `models/myinvois_document_pos.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos_order_ids`, `pos_config_id`, `linked_order_count`, `pos_order_date_range` fields | :25-55 | `POS_CONSOLIDATED_INVOICE_RELATION`, `linkedOrderCount`, `posOrderDateRange` | **Ported** as mappings/computes; the stored fields and the reversed columns are **Out of scope**. |
| `_compute_linked_order_count` | :57-59 | `linkedOrderCount` | **Ported**. |
| `_compute_pos_order_date_range` | :61-69 | `posOrderDateRange` | **Ported** for the reverse-chronological recordset, a single order, and the empty Char `False` (null). The stored compute is **Out of scope**. |
| `action_view_linked_orders` | :72-95 | `linkedOrdersAction` | **Ported** payload (single form, multi list with domain and views); view ids are inputs and the UI is **Out of scope**. |
| `action_show_myinvois_documents` | :97-128 | `posDocumentsAction` | **Ported** payload and the base-action fallback decision (null). |
| `_validate_taxes` | :130-134 | — | **Out of scope**: delegates to `account.edi.xml.ubl_myinvois_my._validate_taxes`, i.e. the tax engine. |
| `_is_consolidated_invoice` | :136-146 | `isPosConsolidatedInvoice` | **Ported**. |
| `_is_consolidated_invoice_refund` | :148-157 | `isPosConsolidatedInvoiceRefund` | **Ported**, including the branch that replaces the base result instead of OR-ing it. |
| `_split_consolidated_invoice_record_in_lines` | :159-168 | `posConsolidatedInvoiceLines` | **Ported**. |
| `_split_pos_orders_in_lines` | :170-232 | `splitPosOrdersInLines`, `parsePosReference` | **Ported**: per-config grouping, sequence continuity, device + receipt continuity, refund separation, and first-config selection. The input must be the model's default (reverse chronological) order, as in Odoo. |
| `_get_record_rounded_base_lines` | :234-247 | — | **Out of scope**: `_prepare_base_lines_for_taxes_computation` and the tax rounding belong to the tax engine. |
| `_base_line_should_be_negated` | :249-255 | `baseLineShouldBeNegated` | **Ported**, tested for PoS order lines and other records. |

## `models/account_edi_xml_ubl_my.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_add_myinvois_document_monetary_total_vals` | :14-23 | `posDocumentMonetaryTotalValues`, `posPaidAmounts` | **Ported** for the PoS paid amounts (rate conversion and raw sum) and their conditional merge; the base prepaid computation is in `addon-l10n-my-edi`. |
| `_add_myinvois_document_monetary_total_nodes` | :25-39 | `posPayableAmount` | **Ported** override (no prepaid node, payable = tax-inclusive); the node assembly is **Out of scope**. |
| `_l10n_my_edi_get_refund_details` | :41-58 | `posRefundDetails` | **Ported**, tested for the base fallback, an active consolidated invoice and none. |
| `_get_consolidated_invoice_node` | :60-78 | — | **Out of scope**: the XML node pipeline. Its individual builders are the rows below. |
| `_add_consolidated_invoice_config_vals` | :80-111 | `consolidatedInvoiceConfigValues`, `generalPublicCustomerDomain` | **Ported** values and search domain; the partner search and recordset vals are **Out of scope**. |
| `_add_consolidated_invoice_base_lines_vals` | :113-191 | `consolidateBaseLines` | **Ported** aggregation: refund negation, tax detail sums, first-occurrence tax order, undiscounted price unit, discount amounts, line name. `_prepare_base_lines_for_taxes_computation`, `_add_tax_details_in_base_lines` and `_round_base_lines_tax_details` are the tax engine (**Out of scope**); the rewrite consumes their output. |
| `_add_consolidated_invoice_monetary_total_vals` | :193-200 | `consolidatedMonetaryTotalValues` | **Ported** for the PoS paid amounts; the base monetary totals are in the tax engine/parent. |
| `_add_document_tax_grouping_function_vals` | :202-224 | `consolidatedTaxGrouping`, `consolidatedTotalGrouping` | **Ported**, tested for no tax, percent, exempt, fixed-as-allowance-charge, fixed kept, and a tax without MyInvois type. |
| `_add_consolidated_invoice_header_nodes` | :226-259 | `consolidatedHeaderNodes` | **Ported** header values (UBL version, id, UTC issue date/time, type 01 version 1.1, currency, order reference, customs reference) and the MYR exchange-rate node; the XML serializer is **Out of scope**. |
| `_add_consolidated_invoice_accounting_supplier_party_nodes` | :261-264 | `consolidatedPartyNode` (`role: 'supplier'`) | **Ported**. |
| `_add_consolidated_invoice_accounting_customer_party_nodes` | :266-269 | `consolidatedPartyNode` (`role: 'customer'`) | **Ported**. |
| `_get_consolidated_invoice_party_node` | :271-339 | `consolidatedPartyNode` | **Ported**: TIN fallback, identification, SST/TTX (both roles, SST without an identification number), supplier-only classification, party name, postal address, tax/legal registration and contact values. |
| `_get_address_node` | :341-370 | `consolidatedAddressNode`, `posCountrySubentityCode` | **Ported** for the consolidated branch (country-prefix stripping, alpha-3 country). The non-consolidated branch is `addon-l10n-my-edi`'s `countrySubentityCode`. |
| `_add_consolidated_invoice_monetary_total_nodes` | :372-382 | `posPayableAmount` | **Ported** override; the surrounding node tree is **Out of scope**. |
| `_add_consolidated_invoice_line_nodes` | :384-385 | — | **Out of scope**: delegates to the base line loop. |
| `_add_document_line_item_nodes` | :387-401 | `consolidatedItemNode` | **Ported** for the consolidated item (line name, 004/CLASS); the non-consolidated product item is in `account_edi_ubl_cii` and not claimed here. |
| `_add_document_line_amount_nodes` | :403-415 | `consolidatedItemPriceExtension` | **Ported** for the added `ItemPriceExtension`; the base quantity/line extension is **Out of scope**. |
| `_add_document_line_gross_subtotal_and_discount_vals` | :417-435 | `consolidatedGrossSubtotalAndDiscount` | **Ported**, tested on the Odoo 600-undiscounted/500-discounted vector. |

## `wizard/myinvois_consolidate_invoice_wizard.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `MAX_LINE_COUNT_PER_INVOICE` | :6 | `MAX_LINE_COUNT_PER_INVOICE` (re-exported by `addon-l10n-my-edi`) | **Ported** in the parent addon. |
| `consolidation_type` selection | :15-20 | — | **Out of scope**: field and view. |
| `_get_myinvois_document_vals` (PoS branch) | :27-67 | `posConsolidationCandidateDomain`, `filterSinglyInvoiced`, `noOrderToConsolidateError`, `posConsolidatedInvoiceBatches` | **Ported** domain, singly-invoiced filter, empty ValidationError message, one document per config and per 100 lines, and their values. The search, `Command.set` and `create` are **Out of scope**. |

## `controllers/portal.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_malaysian_company` | :8-10 | `isMalaysianCompany` | **Ported**. |
| `_prepare_address_form_values` | :12-26 | `portalAddressFormValues` | **Ported** values (BRN removed, classification ids, default). The searches, `env.ref` and template rendering are **Out of scope**. |
| `_parse_form_data` | :28-53 | `parsePortalAddressFormData` | **Ported**, tested for person/company, Malaysian/non-Malaysian and the placeholders. A missing identification key is read as empty instead of Odoo's KeyError (documented in the function). |
| `_validate_address_values` | :55-115 | `validatePortalAddressValues` | **Ported**, every branch and message tested (length limits, person/company, Malaysia/abroad), with the base error lists kept. `request` and the HTTP flow are **Out of scope**. |

## Other files

`__manifest__.py`, `__init__.py`, the data views (`views/*.xml`), the
frontend asset (`static/src/interactions/address.js`), `i18n/` and
`tests/expected_xmls/` are **Out of scope**: manifest and data loading, UI
views, assets, translations and the XML tree comparison need Odoo.

## Package boundary

The addon depends on `@odoo/addon-l10n-my-edi` for the shared MyInvois
vocabulary (`MyInvoisState`, `GENERAL_PUBLIC_TIN`, `MAX_LINE_COUNT_PER_INVOICE`,
`getActiveDocument`, `getTinForMyinvois`, `countryCodeToAlpha3`,
`formatPhoneNumber`, `frontendWritableFields`, `exchangeRateValues`,
`issueTimestamp`, `consolidatedLineName`, `isRefundDocument`),
`@odoo/pkg-tax` for the base-line tax detail types, and
`@odoo/addon-account-edi-ubl-cii` for `formatFloat`. It declares no database,
HTTP or ORM behavior.
