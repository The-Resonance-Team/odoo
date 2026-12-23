# Vietnam POS e-invoicing behavior

`packages/addon-l10n-vn-edi-viettel-pos` ports the pure behavior of Odoo 20's
`l10n_vn_edi_viettel_pos` (pinned at `67611077d3ee`), the bridge that lets the
Vietnam SInvoice e-invoicing of `l10n_vn_edi_viettel` run from the Point of
Sale. The public entry point is `packages/addon-l10n-vn-edi-viettel-pos/index.ts`;
the modules under `lib/` stay private.

The addon is mostly ORM plumbing around a small set of decisions: which
symbol a POS invoice uses, which values a POS invoice gets, what the walk-in
customer sends to SInvoice, and when the POS UI blocks or warns. Those
decisions are ported; the fields, recordsets, HTTP calls, attachments, views,
security, assets, tours and translations are not. The parent addon
(`l10n_vn_edi_viettel`) is not part of this package, so the payload the POS
extends is described by its Odoo source, not rebuilt here.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's logic in
`packages/addon-l10n-vn-edi-viettel-pos/tests/`; "Unknown" means no evidence.

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosConfig.l10n_vn_auto_send_to_sinvoice` default `True` | `models/pos_config.py:9` | `AUTO_SEND_TO_SINVOICE_DEFAULT` | **Ported** as the default constant; field storage is out of scope. |
| `PosConfig._compute_l10n_vn_pos_symbol` | `models/pos_config.py:20-24` | `computePosSymbol` | **Ported, verified**: keeps an existing POS symbol, copies the company default otherwise, stays unset when both are empty. |
| `PosConfig._load_pos_data_read` | `models/pos_config.py:26-32` | `applyPosConfigSymbolData` | **Ported, verified**: `_is_vn_edi_pos_applicable` for a VN company with a POS or company symbol, and nothing outside VN or on empty data. Odoo mutates `data[0]`; the port returns a new list. |
| `PosSession._load_pos_data_read` | `models/pos_session.py:9-15` | `applyPosSessionDefaultCustomer` | **Ported, verified**: `_default_customer_id` is the walk-in customer for a VN company only, on the first record only. |
| `ResPartner._vn_unlink_except_master_data` | `models/res_partner.py:11-22` | `walkInCustomerUnlinkError` | **Ported, verified**: returns Odoo's `UserError` message when the walk-in customer is in the unlinked set, `null` otherwise. Odoo raises; the port returns the message. |
| `ResPartner._load_pos_data_domain` | `models/res_partner.py:24-31` | `posPartnerDomain` | **Ported, verified**: outside VN the base domain is returned unchanged; in VN it is `Domain.OR([domain, [('id', '=', walk_in_customer_id)]])`, kept as an `or` tree. The ORM search is out of scope. |
| `PosOrder._compute_sinvoice_has_pdf` | `models/pos_order.py:13-16` | `hasSinvoicePdf` | **Ported, verified**: `bool(account_move.l10n_vn_edi_sinvoice_pdf_file)`. |
| `PosOrder._generate_pos_order_invoice` (context only) | `models/pos_order.py:18-26` | `posOrderInvoiceContext` | **Ported, verified**: VN + auto-send adds `generate_pdf=True` and `skip_fetch_sinvoice_files=True`; otherwise `null`. The invoice generation itself is out of scope. |
| `PosOrder._prepare_invoice_vals` | `models/pos_order.py:28-49` | `preparePosInvoiceVals` | **Ported, verified**: symbol precedence (POS then company), the refund money-adjustment type and the `ref` reason suffix, plus the VN/auto-send guards. The base values are out of scope. |
| `AccountMove._get_invoice_legal_documents` | `models/account_move.py:9-16` | `posInvoiceLegalDocuments` | **Ported, verified**: a PDF request for a POS invoice with a stored SInvoice PDF returns `{filename, filetype: 'pdf', content}`; `null` means the base implementation applies. Report/print rendering is out of scope. |
| `AccountMove._l10n_vn_edi_add_buyer_information` | `models/account_move.py:18-24` | `applyPosBuyerInformation` | **Ported, verified**: for the walk-in customer, `buyerAddressLine` is deleted and `buyerNotGetInvoice` becomes 1; the strict `del` behavior (KeyError) is kept as a thrown error. The parent buyer payload is out of scope. |
| `AccountMove.l10n_vn_edi_fetch_invoice_files` | `models/account_move.py:26-31`; parent guard at `l10n_vn_edi_viettel/models/account_move.py:237-238` | `sinvoiceFetchFilesStateError` | **Ported** for the sent-state guard (returns Odoo's `UserError` message); fetching over HTTP and attaching files are out of scope. |
| `PosOrder.setup` (web client) | `static/src/overrides/models/pos_order.js:7-20` | `setupVnPosOrder` | **Ported, verified**: in VN, `to_invoice` defaults to true unless the order is a return, and the session's default customer fills an empty partner. The partner lookup itself is out of scope. |
| `PosStore.isVietnamCompany` | `static/src/overrides/models/pos_store.js:7-9` | `isVietnamCompany` | **Ported, verified**: fiscal country code is `VN`. |
| `OrderPaymentValidation.isOrderValid` | `static/src/overrides/utils/order_payment_validation.js:9-25` | `orderValidationError` | **Ported, verified**: the `Configuration Error` dialog when invoicing in VN with auto-send and no symbol; `null` means the base result stands. |
| `OrderPaymentValidation.finalizeValidation` | `static/src/overrides/utils/order_payment_validation.js:26-43` | `finalizeValidationError` | **Ported, verified**: the `SInvoice Error` dialog when the invoice is still `ready_to_send` and the network is unwarned or offline. |
| `OrderPaymentValidation.shouldDownloadInvoice` | `static/src/overrides/utils/order_payment_validation.js:44-53` | `shouldDownloadInvoice` | **Ported, verified**: returns `false` when auto-sending without a SInvoice PDF; `null` defers to the base. |
| `InvoiceButton.commandName` | `static/src/overrides/components/invoice_button/invoice_button.js:23-32` | `invoiceButtonCommandName` | **Ported, verified**: `Print Tax Invoice` for an invoiced VN order with auto-send, else the base name. |
| `InvoiceButton._downloadInvoice` (fetch decision) | `static/src/overrides/components/invoice_button/invoice_button.js:6-22` | `shouldFetchInvoiceFiles` | **Ported, verified**: fetch when VN, sent, no stored PDF and a move exists. The data read/RPC is out of scope. |
| `PaymentScreen.toggleIsToInvoice` (reason prompt) | `static/src/overrides/components/payment_screen/payment_screen.js:10-26` | `shouldPromptRefundReason` | **Ported, verified**: prompt only for an uninvoiced refund in VN with auto-send. The popup is out of scope. |
| `PaymentScreen.shouldInvoiceRefund` | `static/src/overrides/components/payment_screen/payment_screen.js:27-35` | `shouldInvoiceRefund` | **Ported, verified**: resets the base auto-invoice for a VN refund. |
| `TicketScreen.onDoRefund` | `static/src/overrides/components/ticket_screen/ticket_screen.js:7-12` | `refundOrderToInvoice` | **Ported, verified**: returns `false` in VN and `null` (unchanged) elsewhere. |
| `js_invoice` `t-att-disabled` | `static/src/overrides/components/payment_screen/payment_screen.xml:4-6` | `invoiceButtonDisabled` | **Ported, verified**: disabled outside VN when the first line refunds an invoiced order. |
| Parent SInvoice payload builders (`_l10n_vn_edi_add_general_invoice_information`, `_l10n_vn_edi_add_seller_information`, `_l10n_vn_edi_add_payment_information`, `_l10n_vn_edi_add_item_information`, `_l10n_vn_edi_add_tax_breakdowns`) | `l10n_vn_edi_viettel/models/account_move.py` | — | **Out of scope**: the parent localization owns them; this package only ports the POS extension (buyer information) and the invoice values it changes. Tax decisions therefore remain with the parent. |
| Fields `l10n_vn_credit_note_reason`, `l10n_vn_has_sinvoice_pdf`, `l10n_vn_sinvoice_state`, `l10n_vn_pos_symbol`, `l10n_vn_pos_default_symbol`, settings related fields | `models/*.py` | — | **Out of scope**: ORM fields, storage, computes and views. The decisions they feed are ported above. |
| Walk-in customer record | `data/res_partner_data.xml` | — | **Out of scope**: master-data loading. Callers pass the customer id/name. |
| Access rights, views, assets, tours, translations | `security/`, `views/`, `static/src/`, `i18n/` | — | **Out of scope**: no UI, asset pipeline or translation is built. English source strings are kept verbatim. |

## Verified versus unknown

Verified by this package's tests: symbol precedence and applicability, the
session default customer, the partner OR domain, the walk-in unlink guard,
invoice values for a normal and a refund order (with and without a reason and
a symbol), the deferred-PDF context, the legal-document selection, the
walk-in buyer payload (including the strict missing-key errors), the
fetch-files state guard, and every front-end condition above.

Unknown or not implemented:

- ORM fields, storage, computes, recordset iteration, access rules, views and
  settings.
- The actual POS data loading, the SInvoice HTTP client, attachment creation
  and the chatter.
- The base POS behavior these overrides extend (`_prepare_invoice_vals`,
  `isOrderValid`, `shouldDownloadInvoice`, `commandName`, ...) and the OWL
  component lifecycle.
- Translations: the English source strings are ported as constants.

Evidence: `odoo-old/addons/l10n_vn_edi_viettel_pos/` (models, web-client
overrides, XML views and tests), `odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py`,
`odoo-old/odoo/orm/domains.py` for `Domain.OR`, and the tests under
`packages/addon-l10n-vn-edi-viettel-pos/tests/`.
