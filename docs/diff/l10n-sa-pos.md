# Saudi Arabia POS localization behavior

## Scope

Odoo 20 `l10n_sa_pos` is the Saudi POS localization on top of `l10n_gcc_pos`
and `l10n_sa`. Its Python side is three small files: `models/pos_config.py`
(28 lines), `models/pos_order.py` (41 lines) and
`receipt/pos_order_receipt.py` (55 lines). The client side is the ZATCA QR
builder `static/src/app/utils/qr.js`, the `pos.order` patch, the printer
patch and the ZATCA refund-reason popup. The rest of the addon is presentation:
`receipt/pos_order_receipt.xml`, `static/` assets and `i18n/`.

The rewrite lives in `packages/addon-l10n-sa-pos`: one root entry point,
`index.ts`, with `lib/zatca.ts` (TLV, timestamp, payload, SVG attributes),
`lib/receipt.ts` (receipt data and template conditions), `lib/pos-order.ts`
(adjustment reasons, reason value, invoice values) and `lib/pos-config.ts`
(country guards, refund reasons) private. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_sa_pos/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-l10n-sa-pos` and unit-tested; it
does not mean the ORM wiring, the QWeb rendering, the ZXing image or the
translation around it is ported.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `compute_sa_qr_code` | `receipt/pos_order_receipt.py:21-48` | `computeSaReceiptQrCode` | **Ported**, structurally verified. Tags 1-5 from the KSA wall clock, `vat or ''` and the totals as strings. Odoo passes `str(amount_total)` of its Monetary float (lines 34-35); that Python repr is the caller's ORM boundary, not reimplemented. No expected QR exists for this path: Odoo's receipt test skips the image key (`tests/test_order_receipt.py:26`). |
| `_compute_qr_code_field` (Python) | `receipt/pos_order_receipt.py:50-55` | `encodeZatcaField` | **Ported, verified** by the Odoo unit vector and UTF-8 length cases (Arabic, emoji, ASCII). The one-byte length is enforced: above 255 bytes the port raises `RangeError` where Python raises `OverflowError`. |
| `computeSAQRCode` | `static/src/app/utils/qr.js:3-30` | `computeSaQrCode` | **Ported, verified** against the exact vector of `static/tests/unit/sa_pos_unit.test.js:7-10`, using the instant whose KSA wall clock is the vector's `12:15:17` (`2025-03-07T09:15:17Z`). Totals are numbers stringified with `Number.prototype.toString` (qr.js:15-16). |
| `_compute_qr_code_field` (JS) | `static/src/app/utils/qr.js:52-58` | `encodeZatcaField` | **Ported**, same function as the Python field encoder: both compute the UTF-8 byte length. |
| `renderQRCodeDataURL` | `static/src/app/utils/qr.js:41-50` | `qrSvgAttributes` | **Partly ported**: the viewBox from ZXing's natural size, the requested width/height and `shape-rendering: crispEdges` are tested. The ZXing writer, the DOM and the data-URL serialization are out of scope, so the rendered-size test (`sa_pos_unit.test.js:21-75`) is not ported. |
| `order_receipt_generate_data` | `receipt/pos_order_receipt.py:12-19` | `applySaReceiptData` | **Ported, verified** for a SA company (sets `conditions.code_sa` and `image.sa_qr_code`) and a non-SA company (unchanged). Returns a merged copy instead of mutating. |
| `generateReceiptData` printer patch | `static/src/app/utils/printer/generate_printer_data.js:7-16` | `applySaReceiptData` + `shouldGenerateSaQrCode` | **Ported** decisions: the JS path always sets `code_sa` for a SA company and stores the QR, which is false for a settlement. |
| `isSACompany` | `static/src/overrides/models/pos_order.js:6-8` | `isSaCompany` | **Ported, verified** for `SA`, another code, no country. |
| `generateQrcode` | `static/src/overrides/models/pos_order.js:10-25` | `shouldGenerateSaQrCode` | **Ported** decision: generate only for a SA company and not a settlement; every other case is false. The data-URL rendering is out of scope. |
| `is_settlement` | `static/src/overrides/models/pos_order.js:26-33` | none; `isSettlement` is an input | **Out of scope**: it scans POS lines for `pos_settle_due`'s `isAnySettleLine`. |
| `isSimplified` getter | `static/src/overrides/models/pos_order.js:38-40` | `isSimplifiedReceipt` | **Ported, verified** for no partner, a non-company partner and a company partner. |
| `open_ui` country guard | `models/pos_config.py:11-15` | `openUiCountryError` | **Ported**: returns Odoo's `UserError` message for a company without country, null otherwise. The recordset loop and the `super()` call are the caller's. |
| `_load_pos_data_read` | `models/pos_config.py:17-28` | `zatcaRefundReasons` | **Ported, verified**: a SA company maps `selection_ids` to `{value, name}`; another company returns undefined (the key is not set). The `if data` guard and the `ir.model.fields` lookup are ORM concerns. |
| `l10n_sa_reason`, `l10n_sa_reason_value` fields | `models/pos_order.py:11-12` | `ADJUSTMENT_REASONS`, `l10nSaReasonValue` | **Ported** as data and the compute mapping; field storage and the `@api.depends` wiring are out of scope. |
| `_get_l10n_sa_totals` | `models/pos_order.py:14-19` | `saOrderTotals` | **Ported** with Odoo's `total_amount`/`total_tax` keys. |
| `_prepare_invoice_vals` | `models/pos_order.py:21-35` | `prepareInvoiceValsSa` | **Ported, verified**: only for SA, refuses more than one distinct reason (including a set reason mixed with an unset one), keeps `date_order` for one order and uses `now` for a consolidation, and sets the reason to false when unset. |
| `_compute_l10n_sa_reason_value` | `models/pos_order.py:37-40` | `l10nSaReasonValue` | **Ported, verified** for every reason, unset and unknown. |
| `ADJUSTMENT_REASONS` | `l10n_sa/models/zatca_mixin.py:6-12` | `ADJUSTMENT_REASONS` | **Ported**, exact five pairs. `l10n_sa` is a separate package not present in this worktree, so the table is transcribed rather than imported. |
| Popup default reason | `static/src/app/add_zatca_refund_reason_popup/add_zatca_refund_reason_popup.js:16-21` | `defaultZatcaRefundReason` | **Ported**: the order reason or `BR-KSA-17-reason-4`. The OWL dialog and its confirm payload are out of scope. |
| Receipt template conditions | `receipt/pos_order_receipt.xml:4-31` | `saReceiptTemplateFlags` | **Ported** as decisions: QR hidden when not legal, full title only outside draft, simplified title for non-settlement B2C, reason block and its bilingual label. QWeb rendering is out of scope. |
| Manifest, assets, translations, tours | `__manifest__.py`, `static/` assets, `i18n/`, `static/tests/tours/` | none | **Out of scope** (per the wave scope: data loading, assets and translations belong to the ledger as out of scope). |

## Out of scope

- ORM fields, computes, `@api.depends`, recordsets and `UserError` raising.
- QWeb templates and their rendering (`receipt/pos_order_receipt.xml`).
- ZXing QR rendering, SVG/PNG images, data URLs, the DOM and printing.
- The OWL refund-reason popup, the POS screens and the browser tours.
- Assets (`static/src/**`) and translations (`i18n/`).
- `l10n_gcc_pos` and `l10n_sa` base implementations, including where
  `l10n_sa_not_legal`, `l10n_gcc_is_settlement` and
  `l10n_gcc_dual_language_receipt` come from; they are inputs here.

## Unknown

- No differential run against Odoo. The JS QR path uses Odoo's own unit
  vector; the Python receipt path has no pinned expected QR (its test skips the
  image key), so only its TLV structure is checked.
- Python `str(float)` formatting is not reimplemented: the receipt function
  takes the strings Odoo would pass, so a caller giving `'100.0'` versus
  `'100'` gets different payloads by design.
- Locale/timezone data comes from the runtime's `Intl`; Riyadh has been a fixed
  UTC+3 without DST for the tested dates, but historic instants before 1947 are
  not covered.

## Intentional differences

- Recordsets and ORM fields are plain input values; Odoo `False` is `false`
  or `null` in TypeScript.
- `applySaReceiptData` returns a merged copy instead of mutating the data dict.
- TLV values above 255 bytes throw `RangeError`: the format's length is one
  byte, Python raises `OverflowError`, and the JS source silently truncates
  modulo 256.
- Messages are English source strings; translation happens in the caller.

Evidence: `odoo-old/addons/l10n_sa_pos/` at `67611077d3ee`,
`odoo-old/addons/l10n_sa/models/zatca_mixin.py`, and the tests under
`packages/addon-l10n-sa-pos/tests/`.
