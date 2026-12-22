# GCC Point of Sale localization behavior

`packages/addon-l10n-gcc-pos` ports the pure part of Odoo 20's `l10n_gcc_pos`:
the receipt conditions it adds to `pos.order.receipt`, the client settlement
check, the GCC country predicate and the dual-language label/title choices of
its receipt templates. The public entry point is
`packages/addon-l10n-gcc-pos/index.ts`; `lib/countries.ts`,
`lib/receipt.ts` and `lib/receipt-layout.ts` stay private. Recordsets, ORM
fields, QWeb rendering, assets and translations are not ported, so no database
or endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Ported, verified" means the listed
cases are pinned by tests against the Odoo source's expected values.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosOrder.isGccCountry` getter | `l10n_gcc_pos/static/src/app/models/pos_order.js:5-7` | `isGccCountry`, `GCC_COUNTRY_CODES` | **Ported, verified** for all six codes, a non-GCC code, the empty string, wrong case, `null` and `undefined`. The Python duplicate (`receipt/pos_order_receipt.py:11`) uses the same list. The list is hardcoded as in Odoo; `l10n_gcc_invoice`'s country-group check is a different test (see below). |
| `PosOrderReceipt.order_receipt_generate_data` | `l10n_gcc_pos/receipt/pos_order_receipt.py:9-17` | `receiptConditions` | **Ported, verified** for the three conditions it adds (`gcc_country`, `l10n_gcc_dual_language_receipt`, `l10n_gcc_is_settlement`): country in/out, flag on/off, empty order, negative/positive/zero `pay_later` and a negative payment of another method. Base conditions and the `super()` data are not rebuilt. |
| `GeneratePrinterData.generateReceiptData` | `l10n_gcc_pos/static/src/app/utils/printer/generate_printer_data.js:7-15` | `receiptConditions` | **Ported** as the same three keys: the JS copy reads `order.isGccCountry`, `config.l10n_gcc_dual_language_receipt` and `order.isSettlement()`. No separate entry point; `receiptConditions` fed the client's values returns the same shape. |
| `PosOrder.isSettlement` | `l10n_gcc_pos/static/src/app/models/pos_order.js:8-24` | `isSettlement` | **Ported, verified** for empty/non-empty orders and negative/positive/zero/non-`pay_later` payments. It combines emptiness and a negative `pay_later` payment with **and**; the Python condition uses **or**. Both are ported as written and a test pins the divergence. |
| Receipt header title block | `l10n_gcc_pos/receipt/pos_order_receipt.xml:17-52` | `receiptHeaderTitle`, `taxInvoiceTitle` | **Ported, verified** for the outer guard (dual-language, `show_title`, basic receipt) and every inner branch (dual/single language × simplified/normal × Arabic/English partner language). Spans and markup are out of scope. |
| Receipt labels | `l10n_gcc_pos/receipt/pos_order_receipt.xml:5-16,55-96` | `receiptLabel`, `GCC_RECEIPT_LABELS` | **Ported, verified**: all seven anchors choose the bilingual text only when the company is GCC and dual-language is on, else the base label. Classes and markup are out of scope. |
| `PosConfig.l10n_gcc_dual_language_receipt` | `l10n_gcc_pos/models/pos_config.py:4-7` | input flag of `receiptConditions` | **Out of scope**: ORM field storage; the pure functions consume the boolean. |
| `ResConfigSettings.l10n_gcc_dual_language_receipt` | `l10n_gcc_pos/models/res_config_settings.py:4-7` | — | **Out of scope**: ORM related field on a transient model. |
| Settings block visibility | `l10n_gcc_pos/views/res_config_settings_views.xml:9-15`, `l10n_gcc_invoice/models/res_company.py:8-13` | `isGccCountry` covers the country test only | **Out of scope / Gap**: the view hides on `company_id.l10n_gcc_country_is_gcc`, computed by `l10n_gcc_invoice` from the `GCC` country group; that addon is not ported here and the view is not rendered. At the pinned commit both checks agree (the group holds exactly the six codes), but they could disagree if the group changes. |
| Receipt QWeb templates and assets | `l10n_gcc_pos/receipt/pos_order_receipt.xml`, `__manifest__.py:11-22` | — | **Out of scope**: template inheritance, HTML/CSS, asset bundle registration and the browser tour. No rendering is claimed. |
| Tour test | `l10n_gcc_pos/static/tests/pos/tours/gcc_receipt_header_tour.js` | expected strings pinned in `tests/receipt-layout.test.ts` | **Out of scope**: browser tour; its expected bilingual title strings are covered by unit tests instead. |

## Verified versus unknown

Verified by `packages/addon-l10n-gcc-pos/tests/` (25 tests, 75 expects):

- `countries.test.ts`: the six-code list and the predicate's boundary cases.
- `receipt.test.ts`: the three receipt conditions, the settlement predicate in
  both Odoo copies, and their divergence on an empty order without a negative
  `pay_later` payment.
- `receipt-layout.test.ts`: every bilingual/base label and every reachable
  title branch.

Unknown or not implemented:

- ORM field definitions, compute/store wiring, translations and the
  `res.config.settings` related field.
- QWeb rendering: the templates' markup, CSS classes, span ids and the
  `show_title` / `show_simplified_title` `t-set` ordering across inheritances
  (`l10n_gcc_pos` sets both to `false` first and `l10n_sa_pos` sets them from SA
  conditions). The title function takes the final values as input.
- The country-group-based settings visibility from `l10n_gcc_invoice`.
- The browser tour and asset bundles.

Evidence: `odoo-old/addons/l10n_gcc_pos/models/pos_config.py`,
`models/res_config_settings.py`,
`receipt/pos_order_receipt.py`, `receipt/pos_order_receipt.xml`,
`static/src/app/models/pos_order.js`,
`static/src/app/utils/printer/generate_printer_data.js`,
`views/res_config_settings_views.xml`, `__manifest__.py`,
`odoo-old/addons/point_of_sale/receipt/pos_order_receipt.xml`,
`odoo-old/addons/l10n_gcc_invoice/models/res_company.py`,
`odoo-old/odoo/addons/base/data/res_country_data.xml`, and the tests under
`packages/addon-l10n-gcc-pos/tests/`.
