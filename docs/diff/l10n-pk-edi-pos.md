# Pakistan FBR Point of Sale behavior

`packages/addon-l10n-pk-edi-pos` ports the pure part of Odoo 20's
`l10n_pk_edi_pos` addon, the POS side of Pakistan's FBR e-invoicing built on
`l10n_pk_edi`. The public entry point is
`packages/addon-l10n-pk-edi-pos/index.ts`; every module under `lib/` stays
private. The functions take plain values instead of recordsets - the order,
its lines, products, payments, partner and configuration, plus pkg-tax
`TaxInput`s - and the tax math is pkg-tax's document computation.

Recordsets, ORM fields and computes, views, receipt rendering, assets,
translations, data loading and the IAP/HTTP client are not ported, so no
database or endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_pk_edi_pos_credentials` | `pos_config.py:40-46` | `pkPosCredentials` | **Ported, verified** for sandbox, production and unset values. The sandbox token is an argument; `SANDBOX_TOKEN_PARAM` names the `ir.config_parameter` key. |
| `_create_cash_payment_method` | `pos_config.py:48-53` | `pkCashPaymentMethodCode` | **Ported, verified** for PK (code '1'), another country and no country. Creating the method and its journal is out of scope. |
| `_get_special_products` | `pos_config.py:55-62` | `pkServiceFeeProductIds` | **Ported**, PK contribution only: the default fee product plus every configuration's fee product. The base special products are the caller's. |
| `pos.config` FBR fields | `pos_config.py:7-38` | `PkPosConfig` | **Out of scope**: ORM storage and defaults. |
| `res.config.settings` related fields | `res_config_settings.py:7-13` | `POS_FBR_SETTINGS_FIELDS` | **Out of scope** (ORM related fields); the field mapping is represented as a table. |
| `pos.payment.method` fields | `pos_payment_method.py:7-15` | `PkPaymentMethod`, `FBR_PAYMENT_CODES` | **Out of scope** storage; the payment-code selection is represented. |
| `product.template.l10n_pk_is_fbr_3rd_schedule` | `product_template.py:7-11` | `PkPosProduct.isFbr3rdSchedule` | **Out of scope** storage; the payload reads the flag. |
| `pos.order` FBR fields and selection | `pos_order.py:20-57` | `PkPosOrder`, `FBR_STATES`, `FBR_DONE_STATES` | **Out of scope** storage; the state selection and `DONE_STATES` (`:15`) are represented. |
| `_compute_l10n_pk_edi_pos_payload` | `pos_order.py:59-65` | `pkDownloadablePayload` | **Ported, verified** for a failed Pakistani order, no error and a non-PK order. Returns the JSON string; the Binary storage is out of scope. |
| `download_l10n_pk_edi_pos_payload` | `pos_order.py:67-76` | `pkPayloadDownloadAction` | **Ported, verified** with the exact `/web/content/?` URL (model, id, field, filename, mimetype, download). |
| `_connect_to_server` | `pos_order.py:78-101` | - | **Out of scope**: the IAP proxy HTTP client, its URL, headers, timeout and error logging. |
| `_l10n_pk_edi_pos_parse_response` | `pos_order.py:103-114` | `pkParseResponse` | **Ported, verified** for an accepted answer, a string or int Code, dict and string errors, Errors/Response fallbacks and a missing invoice number. Non-string FBR error values are stringified (a Text write in Odoo); exotic shapes are unknown. |
| `_l10n_pk_edi_pos_fee_lines` | `pos_order.py:116-121` | `pkFeeLines` | **Ported, verified** with and without a configured fee product. |
| `_l10n_pk_edi_pos_reported_lines` | `pos_order.py:123-126` | `pkReportedLines` | **Ported, verified**: fee lines and zero quantities are dropped. |
| `_l10n_pk_edi_pos_untaxed_lines` | `pos_order.py:128-132` | `pkUntaxedLines` | **Ported, verified** for no tax, further tax only and a percent tax. Reads `tax_ids` (`PkPosLine.taxIds`, defaulting to the fiscal-position taxes). |
| `_l10n_pk_edi_pos_wrong_way_lines` | `pos_order.py:134-137` | `pkWrongWayLines` | **Ported, verified** for a sale with a negative line and for a refund with a positive one. |
| `_l10n_pk_edi_pos_check_lines` | `pos_order.py:139-155` | `pkCheckLines` | **Ported, verified** for the untaxed and wrong-way messages. Odoo raises a `UserError`; the messages are returned and `pkSendPlan` reports `blocked`. |
| `_l10n_pk_edi_pos_check_data` | `pos_order.py:157-183` | `pkCheckData` | **Ported, verified** for a complete order, the Odoo five-error order (shop id, payment code, negative price, HS code, internal reference, in that order) and a missing sandbox token. Each error carries a code next to Odoo's message. |
| `_l10n_pk_edi_pos_usin` | `pos_order.py:185-187` | `pkOrderUsin` | **Ported, verified** for a POS reference with spaces, an empty one and an unset one (falls back to the order name). |
| `_l10n_pk_edi_pos_payment_mode` | `pos_order.py:189-198` | `pkPaymentMode` | **Ported, verified** for no payment, one code, repeated codes, mixed codes and the `int(False)` = 0 edge of a lone unset code. |
| `_l10n_pk_edi_pos_tax_rate` | `pos_order.py:200-212` | `pkTaxRate` | **Ported**, verified through the tax-shape vectors (percent, derived rate, further tax excluded, two-decimal rounding). |
| `_l10n_pk_edi_pos_sale_base` | `pos_order.py:214-218` | `pkSaleBase` | **Ported**, verified through SaleValue and the 3rd Schedule vectors. |
| `_l10n_pk_edi_pos_line_details` | `pos_order.py:220-280` | `pkLineDetails` | **Ported**, verified on the Odoo tax-shape vectors: further tax apart, discount, tax-included discount, 3rd Schedule invoice types 11/12, retail-price rate, derived rates. The product-field `code` tax scenarios inline `product.lst_price` (see below). |
| `_l10n_pk_edi_pos_generate_json` | `pos_order.py:282-312` | `pkGeneratePayload` | **Ported, verified** against the Odoo payload test: POSID, USIN, DateTime, buyer fields, totals, payment mode, invoice type, items, refund and service fee. |
| `_l10n_pk_edi_pos_send` | `pos_order.py:314-337` | `pkSendPlan`, `pkSubmissionOutcome` | **Ported decisions**: skip, blocked, mark failed, submit (mode, token, payload) and the answer outcome. The HTTP call is out of scope. |
| `_l10n_pk_edi_pos_mark_successful` | `pos_order.py:339-352` | `pkSuccessValues`, `pkSuccessMessage` | **Ported values**, verified: state by mode, invoice number as QR, cleared error, chatter body and attachment name. The write and `message_post` are out of scope. |
| `_l10n_pk_edi_pos_mark_failed` | `pos_order.py:353-358` | `pkFailureValues` | **Ported values**, verified: unsuccessful state, error, `to_invoice` false. The write is out of scope. |
| `action_l10n_pk_edi_pos_resend` | `pos_order.py:360-362` | `pkResendPlans`, `pkResendable` | **Ported, verified**: only orders whose state is not done are sent. |
| `action_pos_order_paid` | `pos_order.py:364-368` | `pkPaidSendPlan` | **Ported decision**, verified for to-send, unsuccessful, done and disabled. The paid transition itself is `point_of_sale`'s. |
| `is_refund_or_negative` | `point_of_sale/models/pos_order.py:412-413` | `pkIsRefundOrNegative` | **Ported**, verified through the refund payload. |
| `account.move._l10n_pk_edi_pos_qr` | `account_move.py:9-12` | `pkInvoiceQr` | **Ported, verified**: the first POS order QR wins, null when none. The `sudo` is an access concern. |
| `account.move._l10n_pk_edi_pos_qr_code_src` | `account_move.py:14-23` | `pkQrCodeSrc` | **Ported, verified** with the exact barcode URL. |
| `pos.order.receipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:7-15` | `pkReceiptQrValue` | **Gap**: the decision (Pakistani company and order QR) is ported; the QR image encoding and data URI are rendering and not ported. |
| `data/l10n_pk_edi_pos_data.xml` | - | `SANDBOX_TOKEN_PARAM` | **Out of scope**: data loading. The sandbox token is an input. |
| `data/product_data.xml` | - | `PkPosConfig.serviceFeeProductId` | **Out of scope**: the FBR Service Fee product record. The fee product is identified by its id. |
| `views/`, `static/`, translations, tours | - | - | **Out of scope**: views, assets, translations and browser tours. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-pk-edi-pos/tests/`:
`payload.test.ts` (the Odoo payload test values, buyer NTN/CNIC, refund,
service fee, payment modes), `tax-shapes.test.ts` (the Odoo tax-shape
vectors), `validation.test.ts` (cart and data errors, send plans),
`response.test.ts` (the FBR answer, recorded values, downloadable payload)
and `mapping.test.ts` (USIN, credentials, payment code set, special
products, settings fields, receipt decision, invoice QR and URL, UTC datetime,
JSON encoding, base-line sign).

Unknown, approximated or not implemented:

- Product fields in `code` tax formulas. pkg-tax's document path
  (`computeBaseLinesTaxDetails`) does not forward the base line's product to
  `_get_tax_details`, so a formula reading `product.lst_price` evaluates it as
  0. The Odoo tax-shape tests that use such a formula inline the same value in
  the test formula; the rest of the vector is unchanged. This is a pkg-tax
  seam, not an FBR mapping decision.
- `pkPayloadJson` reproduces Python's int/float split from the known FBR
  fields (POSID, PaymentMode and InvoiceType are ints; TotalQuantity is an int
  only for an order without items) and `ensure_ascii`. Python's float repr
  outside the money range (scientific-notation thresholds) and
  `default=str` of exotic objects are not covered.
- Caller-supplied ORM values: `price_subtotal_incl`, `amount_total`,
  `date_order` (a naive UTC datetime, passed as a `Date`), the formatted
  `PK_CN` identifier, and `currency_rate`.
- `l10n_pk_is_further_tax` is an `account.tax` field of `l10n_pk_edi`; that
  package is not in this branch, so `PkTax` carries the flag itself. It is
  read per leaf tax, so a group tax never counts as further tax.
- Multi-record behavior. Each function handles one order (or its line list);
  the caller loops and raises, as Odoo does over recordsets.
- The IAP endpoint and proxy transport, the sandbox credentials, chatter
  attachments, receipt images and every view or asset behavior.

Evidence: `odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py`,
`pos_config.py`, `pos_payment_method.py`, `product_template.py`,
`res_config_settings.py`, `account_move.py`, `receipt/pos_order_receipt.py`,
`data/l10n_pk_edi_pos_data.xml`, `tests/test_l10n_pk_edi_pos.py`,
`odoo-old/addons/point_of_sale/models/pos_order.py`,
`odoo-old/addons/point_of_sale/models/pos_order_line.py`,
`odoo-old/addons/account/models/account_tax.py` and the tests under
`packages/addon-l10n-pk-edi-pos/tests/`.
