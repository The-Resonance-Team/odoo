# United Arab Emirates point of sale localization behavior

`packages/addon-l10n-ae-pos` ports the pure, database-free behavior of Odoo
20's `l10n_ae_pos` addon: the AE company predicate, the `code_ae` receipt
condition and the receipt header title flags. The public entry point is
`packages/addon-l10n-ae-pos/index.ts`; implementation stays private under
`lib/`.

The addon has no models, no fields, no domains and no context builders of its
own: it is three small extensions of `point_of_sale` receipt data plus the
receipt template. Recordsets, QWeb rendering and asset loading belong to the
ledger/ORM layers and are out of scope here.

## Method mapping

Status is per method, not general parity. "Verified" means the listed behavior
is checked by tests under `packages/addon-l10n-ae-pos/tests`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosOrder.isAECompany` | `static/src/overrides/models/pos_order.js:5-7` | `isAeCompany` | **Ported, verified**: true only for the exact country code `AE`; any other code, null and undefined are false (the optional chain `country_id?.code`). |
| `PosOrderReceipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-12` | `withAeReceiptCondition` | **Ported, verified**: adds `conditions.code_ae = company.country_id.code == 'AE'`, keeps every other condition and overwrites an existing `code_ae`. The function returns a copy instead of mutating the dict. |
| `GeneratePrinterData.generateReceiptData` | `static/src/overrides/utils/printer/generate_printer_data.js:8-11` | `withAeReceiptCondition` | **Ported, verified**: the JS copy sets the same `data.conditions.code_ae` from `order.isAECompany()`. Both generators share one function because the value is identical. |
| Receipt header template override | `receipt/pos_order_receipt.xml:4-13` | `aeReceiptHeaderFlags` | **Ported as decision, verified**: when `conditions.get('code_ae')` is truthy, `show_title` becomes `order['state'] != 'draft'` (lines 5-7) and `show_simplified_title` becomes `not partner or not partner['is_company']` (lines 8-12); otherwise both keep the l10n_gcc_pos defaults false. |
| Manifest, assets and translations | `__manifest__.py`, `static/src/**`, `i18n/` | none | **Out of scope**: module installation, asset bundles and translation catalogs. |

## Semantics carried from the source

- `l10n_ae_pos` depends on `l10n_gcc_pos`, which initializes
  `show_title` and `show_simplified_title` to false
  (`l10n_gcc_pos/receipt/pos_order_receipt.xml:18-19`) and renders the title
  block only when `l10n_gcc_dual_language_receipt and show_title and not
  basic_receipt`. The AE override only re-sets the two flags, so the flags
  function models exactly that contribution and the rendering decision stays
  with the GCC localization.
- A draft order is the pro forma receipt (`point_of_sale` renders "Pro forma
  receipt" for `order['state'] == 'draft'`), which is why AE hides the tax
  invoice title for it.
- `partner` may be false when the order has no customer; the AE template
  treats that as a simplified (B2C) invoice, matching
  `l10n_ae`'s `_l10n_ae_is_simplified` idea that a non-company is B2C.
- Odoo mutates the `conditions` dictionary in place. `withAeReceiptCondition`
  returns a new object with the same resulting values; callers that need the
  Odoo mutation can assign it back.

## Verified versus unknown

Verified by `packages/addon-l10n-ae-pos/tests/receipt.test.ts`: the country
predicate for `AE`, other GCC and non-GCC codes, lowercase `ae`, null,
undefined and the empty string; condition preservation, overwrite and
copy-on-write; and the header flag matrix for no `code_ae`, draft, paid, done
and cancel orders, no partner, a B2C partner and a company partner.

Unknown or not implemented:

- ORM models, recordsets, fields and compute/store wiring: the addon has none,
  and the receipt data builder of `point_of_sale` is not ported here.
- QWeb template inheritance, rendering and the receipt title strings: owned
  by `point_of_sale` and `l10n_gcc_pos`.
- The POS frontend JavaScript asset bundle and translations from `i18n/`.
- `l10n_gcc_pos` conditions other than the two header flags (dual-language
  setup, settlement detection, subtotal/rounding/total/discount/change labels).
- Multi-record behavior: every function decides one receipt at a time; the
  caller loops.

Evidence: `odoo-old/addons/l10n_ae_pos/` at commit 67611077d3ee,
`odoo-old/addons/l10n_gcc_pos/receipt/pos_order_receipt.xml`,
`odoo-old/addons/point_of_sale/receipt/pos_order_receipt.py` and the tests
under `packages/addon-l10n-ae-pos/tests/`.
