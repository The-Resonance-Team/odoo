# Taiwan ECPay e-invoicing POS (l10n_tw_edi_ecpay_pos)

`packages/addon-l10n-tw-edi-ecpay-pos` ports the pure, DB-free behavior of
Odoo 20's ECPay e-invoice bridge for Point of Sale. Its public entry point is
`packages/addon-l10n-tw-edi-ecpay-pos/index.ts`; every implementation file in
`lib/` stays private. Functions take plain values: no recordset, ORM,
database, HTTP session, dialog or asset bundle is involved. Odoo's `False`
values are kept as `false` in the returned values, and a `dict.get` miss is
`null` where the ORM would store `False`/`0` (see the notes per item).

The package has no runtime dependency: the parent addon
`l10n_tw_edi_ecpay` is not present on this branch, so the one shared decision
(`_is_ecpay_enabled`) is repeated locally with the same semantics.

Status is per item, not general parity. **Ported** means the rewrite decides
what the Odoo method decides; **Gap** means a known difference; **Out of
scope** means the ORM, storage, UI, HTTP or rendering part is not ported.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_tw_edi_ecpay_pos/`, with the imported helpers in
`addons/l10n_tw_edi_ecpay/` and `point_of_sale`).

## Method mapping

### Python models and receipt

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.order` ECPay fields (`l10n_tw_edi_is_print`, `l10n_tw_edi_love_code`, `l10n_tw_edi_carrier_type`, `l10n_tw_edi_carrier_number`, `l10n_tw_edi_carrier_number_2`, `l10n_tw_edi_is_b2b`, `invoice_month`, `iis_number`, `iis_create_date`, `iis_random_number`, `l10n_tw_edi_invoice_amount`, `iis_tax_amount`, `l10n_tw_edi_ecpay_seller_identifier`, `pos_barcode`, `qrcode_left`, `qrcode_right`, `ecpay_error`) | `models/pos_order.py:17-42` | - | **Out of scope**: storage, selection labels and compute wiring. The selection values `"1"`..`"5"` are consumed as the stored strings. |
| `_compute_l10n_tw_edi_is_b2b` | `models/pos_order.py:44-47` | `computeIsB2b` | **Ported, verified**: the commercial partner company flag. An empty partner resolves to `False` in Odoo, so the caller passes that boolean. |
| `_prepare_invoice_vals` | `models/pos_order.py:49-73` | `prepareInvoiceVals` | **Ported, verified**: the five ECPay values copied from the first order, both consolidation errors (different companies whatever the country; several orders with any ECPay config for TW), the non-TW no-op and the refund values (original invoice id/date, offline agreement, e-mail notification). Odoo raises `UserError` and mutates the `super()` dict; the rewrite returns the error string and a merged copy. |
| `_l10n_tw_edi_set_invoice_month` | `models/pos_order.py:75-99` | `invoiceMonth` | **Ported, verified** against Odoo `test_03` and the docstring: the Minguo year (year - 1911) and the bimonthly period, even months closing and odd months opening it. Parsing is Python `strptime`, including unpadded fields and impossible dates. |
| `_generate_qr_code_image` | `models/pos_order.py:101-105` | `generateQrCode` input of `uniformInvoicePlan` | **Out of scope**: the external `qrcode` library and the PNG bytes. The callback seam keeps the payload-to-stored-value mapping testable. |
| `l10n_tw_edi_get_uniform_invoice` | `models/pos_order.py:107-167` | `uniformInvoicePlan`, `uniformInvoiceCall` | **Ported, verified** for the request values, the no-invoice error, the `RtnCode != 1` error template (including Python `%s` of `None`/`False`), the `"+"`-to-space date fix, the invoice month and UTC creation date, the carrier-type fallback, and the JSON returned to the POS. The HTTP call and the `self.write` are out of scope. |
| `_generate_pos_order_invoice` | `models/pos_order.py:169-174` | `posOrderInvoiceSendPlan` | **Ported, verified** as the send decision (TW company with complete ECPay credentials) and the `skip_invoice_sync=True` context. Sending and `_generate_and_send` are out of scope. |
| `account.tax._load_pos_data_fields` | `models/account_tax.py:9-14` | `posDataFields` | **Ported, verified** for TW and a non-TW or unset country. Odoo mutates the `super()` list; the rewrite returns a new list. |
| `ir.ui.view._get_xml_ids_to_load` | `models/ir_ui_view.py:8-15` | `xmlIdsToLoad` | **Ported** as the pure list extension; loading and rendering the templates are out of scope. |
| `pos.config.is_ecpay_enabled` field | `models/pos_config.py:9` | - | **Out of scope**: storage and compute wiring; the compute below is ported. |
| `_compute_is_ecpay_enabled` | `models/pos_config.py:11-14` | `isEcpayEnabled` | **Ported, verified** for complete, empty and partial credentials. It is `l10n_tw_edi_ecpay/models/res_company.py:14-17` `_is_ecpay_enabled`, repeated locally because the parent addon is not a dependency on this branch; `sudo()` and the recordset are the caller's. |
| `get_limited_partners_loading` | `models/pos_config.py:16-23` | `limitedPartnerRows` | **Ported, verified** for an absent customer, an already loaded `(id,)` row, a wider row holding the id (Odoo compares tuples, so it appends) and a non-TW company. The SQL query, offset and 100-partner limit are out of scope. |
| `_load_pos_data_read` | `models/pos_config.py:25-31` | `posConfigReadValues` | **Ported, verified** for a TW company with and without the walk-in xmlid and a non-TW company. Odoo mutates the first record in place; the rewrite returns shallow copies. The RPC is out of scope. |
| `pos.session.l10n_tw_edi_check_mobile_barcode` | `models/pos_session.py:12-20` | `mobileBarcodeRequest`, `mobileBarcodeError` | **Ported, verified** for the request body and the `RtnCode != 1 or IsExist != "Y"` error ("Mobile barcode is invalid!"), including the string `"1"` that Python also rejects. The HTTP call and `UserError` raise are out of scope. |
| `pos.session.l10n_tw_edi_check_love_code` | `models/pos_session.py:22-31` | `loveCodeRequest`, `loveCodeError` | **Ported, verified** the same way ("Love code is invalid!"). |
| `_order_receipt_generate_line_data` | `receipt/pos_order_receipt.py:14-20` | `receiptLineAmounts` | **Ported, verified** for the tax-included subtotal and unit price, including a zero quantity. The currency formatter is a caller callback. |
| `order_receipt_generate_data` | `receipt/pos_order_receipt.py:22-63` | `receiptExtraData`, `shouldPrintEcpayInvoice` | **Ported, verified** for the print guard (country, config, print flag, B2B, error) and every added `extra_data`/`image` key: formatted amounts, total as amount minus tax, Taipei creation date, Code128 URL with Python `quote`, and the QR data URIs. Odoo mutates the `super()` dict; the rewrite returns copies and leaves the input untouched. QWeb is out of scope. |
| `order_receipt_generate_html` | `receipt/pos_order_receipt.py:65-85` | `receiptTemplatesToRender`, `ECPAY_RECEIPT_SEPARATOR` | **Ported** as the render decision and the separator; the `ir.qweb` rendering is out of scope. |

### Data, views and templates

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Walk-in customer record | `data/res_partner_data.xml:4-12` | `walkInCustomerId` input | **Out of scope**: XML data loading. The resolved id is an input to the config functions. |
| ECPay tab and field visibility/required expressions | `views/pos_order_view.xml:5-33` | - | **Out of scope**: views. |
| ECPay receipt templates and styles | `receipt/ecpay_certificate_receipt.xml`, `receipt/ecpay_transaction_receipt.xml`, `receipt/pos_order_receipt.xml` | `ECPAY_RECEIPT_TEMPLATE_IDS` | **Out of scope**: QWeb rendering, styling and the carrier-label expressions. Only the template ids are carried as data. |
| Manifest, assets, tours and translations | `__manifest__.py`, `static/src/**`, `i18n/` | - | **Out of scope**: module installation, asset bundles, browser tours and i18n. The English source strings are returned unchanged. |

### POS frontend

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosOrder.setup` | `static/src/app/models/pos_order.js:8-18` | `orderSetupPlan` | **Ported, verified**: the walk-in assignment and the B2B flag in a TW ECPay POS. `this.update` is a caller write. |
| `PosOrder.setPartner` | `static/src/app/models/pos_order.js:20-33` | `partnerEcpayPlan` | **Ported, verified**: a partner sets `to_invoice`, the print flag (resetting the other four values) and B2B; no partner clears all of them. |
| `PosOrder.setEcpayInvoiceInfo` | `static/src/app/models/pos_order.js:35-47` | `ecpayInvoiceInfo` | **Ported, verified**: all five fields are assigned and omitted keys default to `false`. |
| `PosOrder.isPrintEcpayInvoice` | `static/src/app/models/pos_order.js:49-58` | `isPrintEcpayInvoice` | **Ported, verified** for every condition: TW ECPay POS, to invoice, print, not B2B, no refunded line. |
| `PosOrder.askAndSetEcpayInvoiceInfo` | `static/src/app/models/pos_order.js:60-118` | `askEcpayInfoPlan`, `ecpayInfoFromPopup` | **Ported** as the ask/clear decision and the popup-payload rename. The dialogs, the dismiss result and the `setEcpayInvoiceInfo`-versus-`Object.assign` branch stay with the caller. |
| `PaymentScreen.setup` | `static/src/app/screens/payment_screen/payment_screen.js:5-15` | `paymentScreenSetupPlan` | **Ported, verified**: with a partner the order is set to invoice with the print flag. |
| `PaymentScreen.toggleIsToInvoice` | `static/src/app/screens/payment_screen/payment_screen.js:17-31` | `paymentTogglePlan` | **Ported, verified**: a dismissed/cancelled ECPay dialog clears invoicing and the ECPay info and skips `super()`. The dialog itself is out of scope. |
| `InvoiceButton.onWillInvoiceOrder` | `static/src/app/screens/ticket_screen/invoice_button/invoice_button.js:5-32` | `invoiceButtonWriteValues` | **Ported** as the write values: carrier fields for a non-print order, the print flag otherwise. `ormWrite` and the dialog guards are out of scope. |
| `TicketScreen.setPartnerToRefundOrder` | `static/src/app/screens/ticket_screen/ticket_screen.js:5-21` | `refundPartnerPlan` | **Ported, verified**: a new partner is set only when the destination has none or has the walk-in customer. |
| `PosStore._getUniformInvoiceData` | `static/src/app/services/pos_store.js:10-53` | `posStoreInvoicePlan` | **Ported, verified**: an error on a singly invoiced order is kept on the order and alerted (HTML stripped) or logged; otherwise the invoice values are copied. The RPC, dialogs and console logging are out of scope. |
| `PosStore.syncAllOrders` | `static/src/app/services/pos_store.js:56-66` | `ordersNeedingUniformInvoice` | **Ported** as the filter (`isPrintEcpayInvoice`); the RPC loop is out of scope. |
| `GeneratePrinterData.generateReceiptData` | `static/src/app/utils/printer/generate_printer_data.js:10-53` | `receiptExtraData` | **Ported** for the shared data mapping. See the gaps: the JS copy builds the barcode URL with `encodeURIComponent` and no base URL, and formats `iis_create_date` from Luxon/Date; the ported mapping follows the Python receipt (`quote`, base URL, Asia/Taipei). |
| `GeneratePrinterData.generateLineData` | `static/src/app/utils/printer/generate_printer_data.js:55-69` | `printerLineAmounts` | **Ported, verified** for its differences from the Python receipt: `|| 0` on a missing subtotal and the raw-subtotal division (NaN when absent). |
| `PosTicketPrinterPlugin.printOrderReceipt` | `static/src/app/plugins/pos_ticket_printer_plugin.js:5-42` | `ecpayPrintPlan` | **Ported** as the guard shared by both branches (not a bill print, online, printable ECPay order, no error). Fetching, iframe generation and printing are out of scope. |
| `EcpayInfoPopup` carrier constants and getters | `static/src/app/components/popups/ecpay_info_popup.js:8-109` | `CARRIER_TYPES`, `CARRIER_TYPE_SELECTION`, `CARRIER_TYPE_POPUP_LABELS`, `CARRIERS_REQUIRE_NUMBER`, `SMART_CARD_CARRIERS`, the regex constants, `carrierStateFromOrder`, `show*`, `carrierNumberPlaceholder` | **Ported, verified**: every constant, the initial state defaults and each visibility getter. Translations are out of scope; English source strings are returned. |
| `EcpayInfoPopup._validateData` / `confirm` | `static/src/app/components/popups/ecpay_info_popup.js:150-227` | `validateCarrierInfo` | **Ported, verified**: the first failing rule in Odoo's order with its exact message, and the payload for a valid result. The alert dialog is out of scope. |
| `EcpayInfoPopup._onClickValidateCarrierNumber` / `_onClickValidateLoveCode` | `static/src/app/components/popups/ecpay_info_popup.js:118-148` | `mobileBarcodeError` / `loveCodeError`, `showValidate*` | **Ported** as the validation outcome and button visibility; the RPC and state flags are out of scope. |

### Odoo tests

| Odoo test | Source | Rewrite test | Status |
| --- | --- | --- | --- |
| `test_01_pos_data_to_invoice` | `tests/test_edi_pos_order.py:39-61` | `tests/pos-order.test.ts` | **Ported as expectations**: the five invoice values equal the order values. The ORM order/session/invoice creation is not modeled. |
| `test_02_invoiced_order_then_invoiced_refund` | `tests/test_edi_pos_order.py:63-80` | `tests/pos-order.test.ts` | **Ported as expectations**: the refund carries the original ECPay invoice id and creation date. |
| `test_03_invoice_month_calculation` | `tests/test_edi_pos_order.py:82-96` | `tests/invoice-month.test.ts` | **Ported**: all four asserted strings, verbatim. |
| `test_04_barcode_validation_valid` / `test_05_love_code_validation_valid` | `tests/test_edi_pos_order.py:98-124` | `tests/pos-session.test.ts` | **Ported as expectations**: accepted responses produce no error. The session and HTTP mock are not modeled. |
| `L10nTWITestEdiPosOrderUI` tours | `tests/test_edi_pos_order_ui.py:13-67`, `static/tests/tours/ecpay_tour.js` | - | **Out of scope**: browser tours. |
| `set the default customer and check the invoice button by default` | `static/tests/unit/ecpay_info_popup.test.js:9-...` | `tests/pos-frontend.test.ts` | **Ported as expectations**: no partner assigns the walk-in customer and a partner on the payment screen sets `to_invoice`. |
| `ECPay error of an invoiced order is kept on the order` | `static/tests/unit/ecpay_uniform_invoice.test.js:8-...` | `tests/pos-store.test.ts` | **Ported as expectations**: the error branch keeps the message instead of applying undefined values. |

## Known gaps and differences

- Multi-record iteration: Odoo loops over recordsets; each function here
  decides one order, config or partner row and the caller loops.
- Odoo mutates dictionaries and records in place (`_prepare_invoice_vals`,
  `_load_pos_data_read`, the receipt data); the rewrite returns copies. The
  decided values are identical.
- ORM storage conversions are not modeled as storage. In
  `uniformInvoicePlan` the `dict.get` misses are returned as the values the
  ORM would store (Char/datetime `false`, Float `0`); the raw
  `IIS_Identifier`/`IIS_Category` stay `null`.
- `l10n_tw_edi_get_uniform_invoice` writes `IIS_Create_Date` through
  `transfer_time`; the ported conversion uses `Intl` for Asia/Taipei instead
  of Python `zoneinfo`. Both agree for modern dates; historical DST is only
  covered by the two-pass offset.
- The JS printer receipt (`generate_printer_data.js:10-53`) differs from the
  Python receipt: it uses `encodeURIComponent` without the base URL for the
  barcode source and formats the creation date from a Luxon DateTime or Date.
  `receiptExtraData` follows the Python receipt; `printerLineAmounts` keeps
  the JS line differences.
- Translations are not ported: messages and labels are Odoo's English
  sources.
- The QR PNG encoding, the Code128 image endpoint, the ECPay HTTP client
  (including the AES envelope), the ORM writes and all dialogs/writes are out
  of scope.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-tw-edi-ecpay-pos/tests/`:

- the Minguo invoice month for every month shape, Odoo's four vectors and its
  docstring example, plus invalid dates;
- the Taipei-to-UTC and UTC-to-Taipei conversions;
- the carrier constants, regexes, state defaults, every visibility getter,
  the placeholder mapping and every validation rule and message;
- the mobile-barcode and love-code request bodies and error decisions;
- the invoice-value mapping, both consolidation errors, the non-TW no-op, the
  refund values and the send plan;
- the uniform-invoice request, both error messages, the `None`/`False`
  formatting, the full success mapping, the JSON response and the empty-date
  case;
- every POS frontend plan (setup, partner, info defaults, print predicate,
  ask/clear, payment setup/toggle, invoice-button values, refund partner);
- the POS store apply/error/ignore plans and the print-plan guard;
- the receipt print guard, template decision, extra data, images, barcode URL
  quoting and the line amounts of both the Python and JS variants.

Unknown or not claimed:

- ORM fields, storage, compute/store wiring, access rules and company context.
- The ECPay API itself, the AES request envelope and network behavior.
- QWeb rendering, receipt printing, asset loading, browser tours and
  translations.
- The exact JS receipt variant's barcode URL and Luxon date formatting.

## Registration

The package is a Bun workspace member (`packages/*`) and was picked up by
`bun install`. It imports no other addon package, so `.dependency-cruiser.cjs`
declares no tier for it. Each package carries its own `tsconfig.json`; the
repository has no root tsconfig reference list.

## Evidence

- `packages/addon-l10n-tw-edi-ecpay-pos/tests/`: 10 files, 67 tests, 220
  expects.
- `bun check` in the package: no type errors in 21 files.
- `bun test` in the package: 67 pass, 0 fail.
- `bun fmt --check` and `bun lint` on the package: clean.
- Reference: `odoo-old/addons/l10n_tw_edi_ecpay_pos/` (Odoo 20 at
  `67611077d3ee`).