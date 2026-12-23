# Saudi Arabia POS e-invoicing behavior

## Scope

Odoo 20 `l10n_sa_edi_pos` is the Saudi ZATCA bridge for the Point of Sale on
top of `l10n_sa_pos` and `l10n_sa_edi`. Its Python side is five small model
files (`account_edi_xml_ubl_21_zatca.py`, `account_move.py`,
`l10n_sa_edi_document.py`, `pos_order.py`, `res_company.py`) and
`receipt/pos_order_receipt.py`; its client side is the `pos.order`,
`pos.store`, payment-validation, invoice-button and printer patches. The rest
of the addon is presentation: `receipt/*.xml`, `static/src/**` assets,
tours and `i18n/`.

The rewrite lives in `packages/addon-l10n-sa-edi-pos`: one root entry point,
`index.ts`, with `lib/company.ts` (country checks, company POS fields),
`lib/zatca.ts` (the legal-state decision), `lib/settle.ts` (settlement line
detection), `lib/account-move.ts` (account-move extensions),
`lib/pos-order.ts` (`pos.order` and order frontend decisions),
`lib/receipt.ts` (receipt data and template conditions) and
`lib/payment-validation.ts` (checkout, settlement and invoice-download
decisions) private. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_sa_edi_pos/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-sa-edi-pos` and unit-tested;
it does not mean the ORM wiring, the ZATCA submission, the QWeb rendering, the
POS frontend or the translation around it is ported. The two parent
localizations (`l10n_sa_pos`, `l10n_sa_edi`) and `point_of_sale` are not
present in this worktree: the values their methods compute are inputs here.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's source semantics; "Unknown" means no
evidence.

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_qr_code_str` | `7-12` | `qrCodeStr` | **Ported, verified**: an invoice linked to any settlement/deposit POS order has no QR (Odoo `False`, null here), otherwise the inherited value is kept. The inherited compute is an input. |
| `_move_has_settle_or_deposit_pos_order` | `14-22` | `hasSettleOrDepositLine` | **Ported, verified**: without the `pos_settle_due` method the answer is false; with it, any line of `sudo().pos_order_ids.lines` decides. The capability flag and the per-line flags are inputs. |
| `l10n_sa_pos_ensure_invoice_pdf` | `24-38` | `invoicePdfPlan` | **Ported decision**: generate only when `invoice_pdf_report_id` is unset, with `sending_methods=[]` (no email, no ZATCA resubmission). Generation and sending are out of scope. |
| `_load_pos_data_read` | `40-49` | `posMoveDataWithAlerts` | **Ported, verified**: for a Saudi company each loaded move gets `_l10n_sa_alerts` as `[{message}]` in the alert dict's order; records without alerts, unknown ids and an empty data list are unchanged. The country and the `_l10n_sa_get_alerts()` result are inputs (the alert validator belongs to `addon-l10n-sa-edi`). Returns copies instead of mutating. |

### `account.edi.xml.ubl_21.zatca` (`models/account_edi_xml_ubl_21_zatca.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_sa_get_payment_means_code` | `7-14` | `paymentMeansCode` | **Ported, verified**: a `simplified` invoice with POS payments uses the first payment's `payment_method_id.type`; otherwise the `super()` code is kept. The base code and the ordered payment method types are inputs. The UN/ECE 4461 mapping (`PAYMENT_MEANS_CODE`) belongs to `addon-l10n-sa-edi`, not this addon. |

### `l10n_sa_edi.document` (`models/l10n_sa_edi_document.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_sa_get_resource_field_mapping` | `8-12` | `resourceFieldMapping` | **Ported, verified**: merges `'pos.order': 'pos_order_id'` into the inherited mapping, overriding an existing key like the Python dict literal. The parent `_compute_resource` switch is out of scope. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_sa_invoice_qr_code_str`, `l10n_sa_invoice_edi_state` | `7-8` | none; `qrCodeStr`/`ediState` inputs | **Out of scope**: related ORM fields and their storage. |
| `_is_settle_or_deposit_order` | `10-18` | `isSettleOrDepositOrder` | **Ported, verified**: same capability-guarded line check as the move method, over `self.lines`. |
| `_l10n_sa_is_phase_2_applicable` | `20-23` | `isSaPosPhase2Applicable` | **Ported, verified**: phase 1, a `done` or `paid` state, an onboarded journal and (unless the document check is skipped) an EDI document. Phase 1 and journal readiness are inputs from `l10n_sa`/`l10n_sa_edi`. |
| `_get_l10n_sa_journal` | `25-27` | none | **Out of scope**: ORM relation traversal (`session_id.config_id.journal_id`); its result feeds the journal readiness input. |
| `_generate_pos_order_invoice` | `29-45` | `restoreZatcaAfterInvoice`, `orderNeedsInvoice`, `shouldPostZatcaEdi` | **Ported decisions**: the ZATCA restore branch runs only with `generate_pdf` false and a Saudi company; orders without an account move are the ones needing an invoice; ZATCA is posted only for an existing invoice that is phase-2 applicable with no alerts. Invoice creation and `_l10n_sa_post_zatca_edi` are out of scope. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_pos_data_fields` | `7-14` | `posDataFields` | **Ported, verified**: the four ZATCA identification fields are appended to the inherited list, unconditionally (unlike other localizations). |

### Receipt (`receipt/`)

| Odoo 20 method or template | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `order_receipt_generate_data` | `pos_order_receipt.py:9-17` | `posOrderReceiptPlan` | **Ported, verified**: sets `code_sa` from the company country and `l10n_sa_not_legal` from the QR/EDI state; a legal document stores the QR source, an illegal one removes `sa_qr_code`. The image rendering is out of scope, so the plan returns the QR source or null for removal. |
| Header notice template | `pos_order_receipt.xml:4-11` | `notLegalNotice` | **Ported flags**: show when not a settlement, not legal and Saudi; the Arabic line needs a bilingual receipt and the notice. QWeb rendering is out of scope. |
| Company information rows | `pos_receipt_common.xml:5-20` | `companyIdentificationRows` | **Ported**: building, plot and additional identification rows with the scheme-prefixed label. QWeb rendering is out of scope. |

### POS frontend (`static/src/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosOrder.setup` | `overrides/models/pos_order.js:8-13` | `initialToInvoice` | **Ported decision**: a mandatory order starts with `to_invoice` true. |
| `PosOrder.isSACompany` | `overrides/models/pos_order.js:15-17` | `isSaCompany` | **Ported, verified** for `SA`, another code and no country. |
| `PosOrder.isInvoiceMandatoryForSA` | `overrides/models/pos_order.js:19-23` | `isInvoiceMandatoryForSa` | **Ported, verified**: Saudi and neither a settlement nor settling an account; a missing `uiState` is not settling. |
| `PosOrder.isToInvoice` | `overrides/models/pos_order.js:25-30` | `isToInvoice` | **Ported**: mandatory returns true, otherwise the base answer. |
| `PosOrder.setToInvoice` | `overrides/models/pos_order.js:31-38` | `toInvoicePlan` | **Ported decision**: mandatory asserts editability and forces true; otherwise the base setter runs. |
| `PosOrder.setPartner` | `overrides/models/pos_order.js:40-50` | `partnerChangeForcesNoInvoice` | **Ported decision**: a Saudi order that is not mandatory turns invoicing off after the partner change. |
| `PosOrder.notLegal` | `overrides/models/pos_order.js:52-57` | `isNotLegal` | **Ported, verified**: no QR or an EDI state other than `accepted`/`warning`. |
| `PosOrder.generateQrcode` | `overrides/models/pos_order.js:59-64` | `shouldGenerateQrCode` | **Ported decision**: only a Saudi legal document generates the QR; the data-URL rendering is out of scope. |
| `PosOrder.l10n_sa_alerts` | `overrides/models/pos_order.js:66-68` | `saAlerts` | **Ported**: the account move's `_l10n_sa_alerts` or an empty list. |
| `PosStore.getSyncAllOrdersContext` | `overrides/models/pos_store.js:5-13` | `syncAllOrdersContext` | **Ported, verified**: a Saudi company sets `generate_pdf = false`; other companies keep the context. Returns a copy. |
| `OrderPaymentValidation.shouldDownloadInvoice` | `app/utils/order_payment_validation.js:8-16` | `shouldDownloadInvoice` | **Ported, verified**: a Saudi order returns false; without an order or for another company the base answer is kept. |
| `OrderPaymentValidation.finalizeValidation` | `app/utils/order_payment_validation.js:17-57` | `finalizeValidationPlan` | **Ported decisions**: only a mandatory finalized order; the error dialog for `rejected`/`error`/`unknown` with the invoice link or the backend path, and the alerts dialog with one dash line per alert. Dialogs, markup and translations are out of scope; the English source strings are returned. |
| `OrderPaymentValidation.validateOrder` | `app/utils/order_payment_validation.js:59-72` | `settlementValidationPlan` | **Ported, verified**: mixed settlement and regular lines are blocked with the alert; an all-settlement, no-settlement or empty order proceeds. Lines without the optional `isAnySettleLine` never count. |
| `InvoiceButton._downloadInvoice` | `components/invoice_button/invoice_button.js:4-21` | `invoiceDownloadPlan` | **Ported decision**: a Saudi company reads the order and ensures the PDF when it has an account move. The read and RPC are out of scope. |
| `GeneratePrinterData.generateReceiptData` | `utils/printer/generate_printer_data.js:7-13` | `printerReceiptConditions` | **Ported**: `code_sa` follows `isInvoiceMandatoryForSA` (not the company country) and `l10n_sa_not_legal` the order's `notLegal`. |
| Manifest, assets, i18n, tours, `__init__.py` files | `__manifest__.py`, `static/`, `i18n/` | none | **Out of scope** (per the wave scope: data loading, assets and translations belong to the ledger as out of scope). |

## Out of scope

- ORM fields, computes, `@api.depends`, recordsets, `ensure_one`, `sudo`,
  access rights, writes and constraints.
- ZATCA XML generation/signing/submission, the HTTP client, certificate
  handling, QR image rendering, PDF generation and email sending.
- RPC calls, dialogs and the POS frontend runtime.
- QWeb templates and their rendering (`receipt/*.xml`), assets and tours.
- Translations (`i18n/`): English source strings are returned.
- The base implementations this addon inherits:
  `l10n_sa_pos`, `l10n_sa_edi`, `l10n_sa`, `point_of_sale` and the
  `pos_settle_due` enterprise capability. Their computed values are inputs.
- `l10n_sa_edi.document._compute_resource` and the parent EDI document
  lifecycle; only the mapping extension is ported.

## Unknown

- No differential run against Odoo. The addon's own tests are invoice/PDF and
  tour tests; no unit test pins these decisions, so expected values come from
  the source.
- The `l10n_sa_edi_pos` override `_l10n_sa_get_payment_means_code(self,
  invoice)` declares an argument while `zatca.ubl.mixin` declares the method
  without one. The port takes the `super()` value as an input; how the ORM
  dispatches the mismatched signature at runtime is not investigated.
- `uiState` absent is treated as "not settling", matching the optional
  chaining in JavaScript.
- Multi-record iteration: Odoo loops over recordsets and flattens POS lines;
  each function here decides one record or takes an already-flat list.
- Float, date and locale behavior: none of the ported decisions reads one.

## Intentional differences

- Recordsets and ORM fields are plain input values; Odoo `False` is `false`
  or `null` in TypeScript.
- Patched methods that mutate data return a plan instead
  (`posOrderReceiptPlan`, `posMoveDataWithAlerts`, `syncAllOrdersContext`);
  the inputs are never mutated.
- Dialog decisions return `{title, body}` data instead of opening a dialog.
- Messages are English source strings; translation happens in the caller.

Evidence: `odoo-old/addons/l10n_sa_edi_pos/` at `67611077d3ee`
(`models/account_move.py`, `models/account_edi_xml_ubl_21_zatca.py`,
`models/l10n_sa_edi_document.py`, `models/pos_order.py`,
`models/res_company.py`, `receipt/pos_order_receipt.py`,
`receipt/pos_order_receipt.xml`, `receipt/pos_receipt_common.xml`,
`static/src/overrides/models/pos_order.js`,
`static/src/overrides/models/pos_store.js`,
`static/src/app/utils/order_payment_validation.js`,
`static/src/overrides/components/invoice_button/invoice_button.js`,
`static/src/overrides/utils/printer/generate_printer_data.js`) and the tests
under `packages/addon-l10n-sa-edi-pos/tests/`.
