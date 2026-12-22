# United Arab Emirates UBL PINT behavior

`packages/addon-l10n-ae-ubl-pint` ports the pure part of Odoo 20's
`l10n_ae_ubl_pint`, the United Arab Emirates specialization of the Peppol
PINT billing builder (`account.edi.ubl_pint`) on top of
`account_edi_ubl_cii`. The public entry point is
`packages/addon-l10n-ae-ubl-pint/index.ts`; implementation stays private
under `lib/` ([packages/README.md](../../packages/README.md)). Recordsets are
plain values: ORM fields and computes, QWeb templates, the XML writer, the
import pipeline, the Peppol send pipeline, views, data files, wizards and
hooks are not ported, so no database, attachment or network behavior is
claimed.

Values are transcribed from the addon source and its expected documents
under `tests/test_files/export/pint_ae/invoice/ae/` (Odoo 20 at commit
67611077d3ee), for instance the Dubai `CountrySubentity` `DXB`, the
`PaymentMeansCode` 1/30 with their names, the TL `CompanyID`
`schemeAgencyID="TL" schemeAgencyName="Trade License issuing Authority"`,
the USD/AED `CalculationRate` 3.6725 with the `aedtotal-incl-vat` 3672.50,
and the `ItemPriceExtension` 1050.00 with its 50.00 `TaxAmount`.

## Method mapping

Status is per method, not general parity. "Ported" means the pure body is in
the package and unit-tested; "Gap" means only part of it is; "Unknown" means
no evidence; "Out of scope" means the ORM, XML, network or UI around it.

### `account.edi.xml.pint_ae` (`account_edi_xml_pint_ae.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `29-31` | `pintAeExportInvoiceFilename` | **Ported**: `INV/2025/00001` gives `INV_2025_00001_pint_ae.xml`, a name without a slash only gets the suffix. |
| `_init_invoice_export_values` | `37-43` | none | **Out of scope**: export values and the currency alias; the flag computation it reads is `getAeFlagsCode`. |
| `_get_customization_id` | `46-53` | `pintAeCustomizationId` | **Ported**: billing and self-billing ids, null for another process type. |
| `_can_export_selfbilling` | `55-58` | `canExportAeSelfbilling` | **Ported**: always true. |
| `_ubl_add_invoice_type_code_node` | `60-73` | `pintAeInvoiceTypeCodeNode` | **Ported**: 389 for a self-billed invoice then 480 for a commercial invoice, the parent code otherwise (380 in `standard_tax_invoice.xml`, 389 in `self_billing_invoice.xml`, 480 in `commercial_invoice.xml`); a self-billed document is not overridden as commercial. Attributes are kept. |
| `_get_document_type_code_node` | `75-85` | `getAeDocumentTypeCode` | **Ported** for the four move types and both invoice types, null for another type. |
| `_ubl_add_credit_note_type_code_node` | `87-100` | `pintAeCreditNoteTypeCodeNode` | **Ported**: 261 for a self-billed credit note then 81 for a commercial one (both kinds, as Odoo checks `credit_note` and `self_credit_note`), 381 otherwise. |
| `_ubl_add_accounting_customer_party_endpoint_id_node` | `102-111` | `getAeEndpointIdNode` | **Ported**: a predefined endpoint replaces the buyer's with scheme 0235, no endpoint leaves the party node untouched. The endpoint decision is `getAePredefinedBuyerEndpoint` (9900000097 Deemed Supply, 9900000098, 9900000099 Exports, as `exports.xml` shows). |
| `_ubl_add_accounting_supplier_party_tax_scheme_nodes` | `113-127` | `getAeSupplierTaxSchemeNodes` | **Ported**: a seller without VAT but with a 0235 endpoint exports it as `TaxScheme TIN`; with a VAT, another scheme or no endpoint, the parent nodes stay. |
| `_ubl_add_accounting_customer_party_identification_nodes` | `129-148` | `getAeCustomerPartyIdentificationNodes` | **Ported**: an ICD scheme (`0xxx`) is exported for a foreign buyer or a UAE buyer without VAT; a 9930 Peppol scheme or a UAE buyer with VAT is not. |
| `_ubl_add_accounting_customer_party_tax_scheme_nodes` | `150-159` | `getAeCustomerTaxSchemeNodes` | **Ported**: the list is emptied without a buyer VAT, and left alone with one. |
| `_ubl_get_partner_address_node` | `161-170` | `getAePartnerAddressNode`, `getAeCountrySubentity` | **Ported**: the seven emirate codes (DXB for Dubai, as every expected document), an unknown code keeps the state name, a non-AE partner or no state keeps the parent node. The PINT parent node is an input. |
| `_ubl_add_payment_means_nodes` | `172-198` | `getAePaymentMeansNodes` | **Ported**: none on credit notes and Deemed Supply (ibr-191-ae), otherwise the code with its name and the payment reference or invoice name as PaymentID, the payee account kept for a credit transfer to a partner bank (self-billing 30/Credit transfer, standard 1/Instrument not defined). The payee account node and the partner bank are the parent's. |
| `_ubl_add_order_reference_node` | `200-211` | `getAeOrderReferenceNode` | **Ported**: no `cac:OrderReference` on a billing document without a Customer Reference, kept with one and on another document. |
| `_ubl_add_billing_reference_nodes` | `213-236` | `getAeBillingReferenceNodes` | **Ported**: a Volume Discount credit note clears the references, an existing one is kept, a named reversed entry is the fallback, an unnamed one adds nothing. |
| `_ubl_get_tax_category_node` | `238-247` | `getAeTaxCategoryNode` | **Ported**: category E loses its VAT rate, another category keeps it. |
| `_ubl_get_line_item_node_classified_tax_category_node` | `249-263` | `getAeClassifiedTaxCategoryNode` | **Ported**: the exemption reason code and text are added when set, category E loses its rate. |
| `_export_document_node_constraints` | `265-378` | `getAeDocumentNodeConstraints` | **Ported** for the AE block with exact English messages: ibr-007-ae, ibr-137-ae, ibr-160-ae, ibr-158-ae, ibr-055-ae, the Passport/Trade licence checks for both parties (ibr-010/012 and ibr-101/172-ae) and the per-line HS/SAC checks (ibr-184/185-ae). Parent constraints are an input, so only this block is ported. |
| `_fill_document_values_invoice` | `380-387` | `getAeInvoiceDocumentValues` | **Ported**: UUID (BTAE-07), ProfileExecutionID (BTAE-02, 00000000 when unset) and the Beneficiary/Principal party blocks. |
| `_fill_document_values_credit_note` | `389-404` | `getAeCreditNoteDocumentValues` | **Ported**: the same values plus the BTAE-03 `DiscrepancyResponse` and the billing reference pass. |
| `_ubl_add_ae_buyer_customer_party_node` | `406-418` | `getAeBuyerCustomerPartyNode` | **Ported**: the BTAE-01 block with `free_trade_zone.xml`'s 189098765401003, undefined when unset. |
| `_ubl_add_ae_seller_supplier_party_node` | `420-433` | `getAeSellerSupplierPartyNode` | **Ported**: the BTAE-14 block, undefined when unset. |
| `_ubl_add_tax_currency_code_node` | `435-461` | `getAeTaxExchangeRateNode` | **Ported**: same currency leaves the document alone; otherwise the inverse rate rounded to 6 decimals (1 USD = 3.6725 AED, `exports.xml`) with the source/target currencies and date, and the AED total with VAT as the `aedtotal-incl-vat` reference (3672.50). The rounding is Python's half-to-even, done exactly on the binary value. |
| `_ubl_add_party_legal_entity_nodes` | `463-485` | `getAePartyLegalEntityNodes` | **Ported**: one legal entity with the registration name, the AE registration identifier and type, the authority name for TL and the issuing country code for PAS, no text without an identifier. |
| `_ubl_add_customization_id_node` | `487-496` | `pintAeCustomizationIdNode` | **Ported**: the customization id follows self-billing or billing, other document keys kept. |
| `_import_ubl_invoice_add_incoterm_values` | `498-508` | `getAeIncotermCodes` | **Ported** for the collection decision: non-empty BTAE-22 ids are added to the collected codes. The XML tree lookup is out of scope. |
| `_import_ubl_invoice_optional_fields` | `510-513` | `importAeDocumentValues` | **Ported** as the decode step. |
| `_l10n_ae_import_document_values` | `515-565` | `importAeDocumentValues` | **Ported** for the decoded values: UUID, 8-flag transaction type (an unsupported one logged), 480/81 as commercial, a known credit note reason (an unknown one logged), Beneficiary and Principal ids. The ORM writes, `Command.set` and chatter logging are out of scope. |
| `_ubl_add_line_item_name_description_nodes` | `567-576` | `getAeLineItemNameDescriptionNode` | **Ported**: a missing item description falls back to its name (ibr-125-ae). |
| `_ubl_add_line_allowance_charge_nodes` | `578-582` | none | **Out of scope**: delegates to the parent line discount node builder, not ported here. |
| `_ubl_add_line_price_node` | `584-610` | `getAeLinePriceNode` | **Ported**: base quantity 1 with the UoM UN/ECE code (`C62` in the expected documents), a zero allowance and the net price as gross base amount (ibr-126-ae). |
| `_ubl_add_line_id_node` | `612-620` | `getAeLineIdNode` | **Ported**: the journal item id is IBT-126, no record keeps the parent id. |
| `_ubl_add_legal_monetary_total_prepaid_payable_amount_node` | `622-635` | `getAeLegalMonetaryTotalNode` | **Ported**: no prepaid amount and the payable amount is the tax-inclusive amount plus the payable rounding, formatted at the currency precision. |
| `_ubl_add_invoice_line_node`, `_ubl_add_credit_note_line_node` | `637-645` | `getAeLinePriceExtensionNode` | **Ported** through the helper they call. |
| `_l10n_ae_add_line_price_extension_nodes` | `647-678` | `getAeLinePriceExtensionNode` | **Ported**: BTAE-10 in the company currency, BTAE-08 unless a category E is on the line (ibr-163-ae), as 1050.00/50.00 and the exempt 1000.00 without a TaxTotal. |
| `_ubl_add_delivery_nodes` | `680-694` | `getAeDeliveryNode` | **Ported**: BTAE-22 is added under every `cac:Delivery` node when an incoterm is set, nothing is created without one (ibr-196-ae). |
| `_ubl_add_invoice_period_nodes` | `696-728` | `getAeInvoicePeriodNode` | **Ported**: written for a Summary invoice or a billing frequency, from the earliest line start to the latest line end when every line has both, else the delivery date or invoice date; the description code is the frequency (the Odoo test asserts 2025-03-05/2025-03-05 and OTH). |
| `_ubl_add_line_item_commodity_classification_nodes` | `730-751` | `getAeCommodityClassificationNodes` | **Ported**: CommodityCode (BTAE-13), NatureCode (BTAE-09), the HS code for goods (IBT-158, list HS) and the service accounting code for services (BTAE-17, scheme SAC) as AdditionalItemIdentification. Odoo writes the item as a side effect; the two nodes are returned. |
| `_l10n_ae_get_base_line_record` | `753-761` | `getAeBaseLineRecord` | **Ported**: a collapsed base line unwraps to its first journal item. |
| `_l10n_ae_get_line_classification_key` | `763-772` | `getAeLineClassificationKey` | **Ported**: the four classification values as a tuple (Odoo's tuple; a JS object key must serialize it). |
| `_ubl_get_collapsed_base_line_grouping_key` | `774-783` | `getAeCollapsedBaseLineGroupingKey` | **Ported**: the parent key plus the classification, so items differing in it are not merged. |

### `account.move` (`account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and selections | `16-43` | `AE_CREDIT_NOTE_REASONS` etc. | **Out of scope**: storage; the selection values are exported as data. |
| `_l10n_ae_get_uuid` | `45-50` | `getAeUuid` | **Ported**: an existing UUID is kept, a missing one generated (UUID v4); the write is the caller's. |
| `_l10n_ae_is_sent_by_peppol` | `52-60` | `isAeSentByPeppol` | **Ported**: a simplified AE customer invoice or credit note is not sent by Peppol. |
| `_compute_l10n_ae_transaction_type_ids` | `62-79` | `computeAeTransactionTypeCodes` | **Ported**: a draft AE customer document adds the Exports code under a foreign fiscal position and removes it otherwise; other cases keep the codes. The result is in the model's `_order` (`code desc`). |
| `_l10n_ae_is_foreign_fiscal_position` | `81-88` | `isAeForeignFiscalPosition` | **Ported**: set and not AE directly or through its country group. |
| `_l10n_ae_has_transaction_type` | `90-93` | `hasAeTransactionType` | **Ported**. |
| `_l10n_ae_get_predefined_buyer_endpoint` | `95-120` | `getAePredefinedBuyerEndpoint` | **Ported**: sale documents only; Deemed Supply 9900000097, a Peppol-verified buyer keeps its endpoint, Exports 9900000099, otherwise 9900000098. The Peppol verification itself is a network check and is an input. |
| `_compute_l10n_ae_invoice_type` | `122-138` | `computeAeInvoiceType` | **Ported**: none for a self-billed purchase document, the existing type kept when posted with one, none outside AE, else tax for a company buyer and simplified for an individual. |
| `_get_import_file_type` | `140-150` | `classifyPintAeImportFileType` | **Ported**: both PINT AE customization ids are recognized before the parent identification, which handles the rest. |
| `_get_ubl_cii_importable_models` | `152-154` | none | **Out of scope**: registry list. |
| `_l10n_ae_pint_get_errors` | `156-206` | `getAeMoveErrors` | **Ported** for the five rules and their messages; `is_html_empty(narration)` and the preceding-invoice recordset are inputs. |
| `_l10n_ae_is_credit_note` | `208-211` | `isAeCreditNote` | **Ported**: a customer refund or a self-billed vendor refund. |
| `_l10n_ae_get_preceding_invoices` | `213-221` | `getAePrecedingInvoices` | **Ported** for the named-invoice filtering of the reconciled invoices and the reversed-entry fallback. |
| `l10n_ae_get_payment_means_details` | `223-231` | `getAePaymentMeansDetails` | **Ported**: cash 10, bank or partner bank 30, else 1, with Odoo's names. |

### `account.move.line` (`account_move_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `8-46` | none | **Out of scope**: storage and computes. |
| `_compute_l10n_ae_item_values` | `52-62` | `getAeLineItemValues` | **Ported**: a product line of a draft AE invoice follows its product (item type, goods type, HS and SAC codes); null means no update. |
| `_l10n_ae_pint_get_errors` | `64-80` | `getAeLineErrors` | **Ported**: a product line needs a tax, goods an HS code, services a SAC code, both one of each; no item type requires nothing. |

### `res.partner`, `res.company` and formats

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.partner` fields | `res_partner.py:8-24` | `AE_REGISTRATION_IDENTIFIER_TYPES` | **Out of scope**: storage; the selection is exported as data. |
| `_l10n_ae_pint_get_errors` | `res_partner.py:26-47` | `getAePartnerErrors` | **Ported**: Passport without issuing country, Trade licence without authority name, other types or no identifier none, with Odoo's messages. |
| `_get_edi_builder` | `res_partner.py:50-54` | `getAeEdiBuilder` | **Ported**: pint_ae gives `account.edi.xml.pint_ae`, another format the parent builder. |
| `_get_ubl_cii_formats_info` | `res_partner.py:56-60` | `getAeFormatsInfo` | **Ported**: pint_ae added for AE, on Peppol, no sequence; a copy is returned. |
| `res.company` related fields | `res_company.py:5-8` | none | **Out of scope**: related storage. |
| `_peppol_modules_document_types` | `res_company.py:12-38` | `addAePintDocumentTypes` | **Ported**: the eight billing/self-billing invoice and credit-note types with wildcards under `l10n_ae_ubl_pint`, other modules kept, a copy returned. |

### `account.tax`, `l10n_ae.transaction.type`, `product.product`, `product.template`, `account.payment.term`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.tax` selections and fields | `account_tax.py:14-24` | `AE_EXEMPTION_REASON_CODES`, `AE_TAX_CATEGORY_CODES` | **Out of scope**: storage; the tables are exported as data. |
| `_compute_ubl_cii_available_tax_category_codes` | `account_tax.py:27-31` | `getAeAvailableTaxCategoryCodes` | **Ported**: AE offers S, E, O, AE, Z, N, another country keeps the parent codes. |
| `_compute_ubl_cii_available_tax_exemption_reason_codes` | `account_tax.py:33-36` | `getAeAvailableTaxExemptionReasonCodes` | **Ported**: AE offers the four AE reasons, another country keeps the parent codes. |
| `l10n_ae.transaction.type` fields | `l10n_ae_transaction_type.py:8-32` | `AE_TRANSACTION_TYPE_SELECTION` | **Out of scope**: storage and the unique constraint; the selection is exported as data. |
| `_get_flags_code` | `l10n_ae_transaction_type.py:34-40` | `getAeFlagsCode` | **Ported**: bitwise or of the codes, 8 characters, false when none. |
| `_get_from_flags_code` | `l10n_ae_transaction_type.py:42-49` | `getAeTransactionTypeCodes` | **Ported**: one code per set flag position; the record search is the caller's. |
| `product.product._l10n_ae_pint_get_item_type` | `product_product.py:7-17` | `getAeItemType` | **Ported**: B for both, S for a service, G otherwise, false without an HS or SAC code. |
| `product.template` selection and fields | `product_template.py:5-23` | `AE_GOODS_SERVICE_TYPE_SELECTION` | **Out of scope**: storage; the goods-type selection is exported as data. |
| `account.payment.term.l10n_ae_billing_frequency` | `account_payment_term.py:7-21` | `AE_BILLING_FREQUENCY_SELECTION` | **Out of scope**: storage; the selection is exported as data. |

### `account.move.send` and the rest

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_generate_and_send_invoices` | `account_move_send.py:8-24` | none | **Out of scope**: Peppol endpoint verification (network) and the send/cron pipeline. |
| `_is_applicable_to_move` | `account_move_send.py:26-30` | `isAeSentByPeppol` | **Out of scope**: the method's Peppol applicability plumbing; its AE decision is ported. |
| `_get_alerts` | `account_move_send.py:32-39` | none | **Out of scope**: `moves_data` and format filtering. |
| `_l10n_ae_pint_get_moves_alerts` | `account_move_send.py:41-98` | `isUnregisteredAePartner` | **Gap**: the unregistered predicate is ported, the recordset union, partner/company selection and `_get_records_action()` actions are ORM/UI. The per-record errors it aggregates are ported. |
| `_l10n_ae_pint_get_alerts` | `account_move_send.py:100-118` | `getAeAlerts` | **Ported** for the grouping: records grouped by the whole error value, one alert per code, later codes overwriting earlier ones, custom action records supported. The `_get_records_action()` payload is the caller's. |
| `account.chart.template._get_ae_ubl_pint_account_tax` | `account_chart_template.py:9-11` | none | **Out of scope**: CSV parsing and tax loading. |
| Wizards, views, data, security, hooks | the other files | none | **Out of scope**: reversal/send wizards, XML views, payment-term and transaction-type data, access rules, pre/post-init and uninstall hooks. |

## Intentional differences

- Recordsets are plain values and ids are strings or numbers; unset values
  are `null` (or `false` where Odoo returns False, such as the item type and
  the flags code).
- Node builders return plain objects keyed by Odoo tag names with
  `{ _text, ...attrs }` leaves; the XML serialization is the caller's.
- Functions Odoo mutates in place return copies.
- Formatted decimals are stored as `FloatFmt` strings: Odoo stores the float
  subclass, whose `__str__` is exactly this text and which the XML writer
  stringifies.
- Translated texts are English source strings; Odoo runs them through `_`
  in the user language.

## Verified versus unknown

Verified by `packages/addon-l10n-ae-ubl-pint/tests/`: the filename and
customization ids, both type-code nodes, the document type codes, every party
and routing node, the address subentity, payment means, order and billing
references, both tax category nodes, every AE constraint branch and message,
the document values, the exchange rate and AED total, delivery terms, invoice
periods, every line node and grouping helper, the move/partner/line errors,
the transaction type flags and their compute, the import decoding and file
identification, the tax code selections, the Peppol document types and the
alert aggregation.

Unknown or not implemented:

- Whole-document XML output: the QWeb templates and XML writer are not
  ported, so no full-document comparison is made; the expected documents only
  supply individual values.
- The ORM computes and writes, the Peppol send/verification pipeline, the
  import pipeline, the chart-template tax loading and the data files.
- The recordset selection and actions of `_l10n_ae_pint_get_moves_alerts`.
- The parent PINT/UBL node builders this addon extends: their own values are
  mapped in [Account EDI UBL/CII](account-edi-ubl-cii.md).
