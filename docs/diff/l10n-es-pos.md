# Spain Point of Sale localization behavior

`packages/addon-l10n-es-pos` ports the pure part of Odoo 20's `l10n_es_pos`
addon (Odoo 20 @ 67611077d3ee). The public entry point is
`packages/addon-l10n-es-pos/index.ts`; the implementation stays private under
`lib/`. The functions take plain values (ids, booleans, amounts, field lists)
and return the computed value or the plan a patched method would apply.
Recordsets, ORM fields, dialogs, RPC calls, writes, the QWeb receipt and the
Point of Sale frontend are not ported, so no database or UI behavior is
claimed. `point_of_sale` itself is not ported in this repository: the
`super()` answers the patches extend are inputs (`baseValue`, `currentType`,
`canInvoice`, `journalId`, `partnerId`).

The only dependency is `@odoo/pkg-currency`, used for `res.currency.round`
in `canBeSimplifiedInvoiced`; no addon package is imported, so the package
declares no addon tier.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos.config._compute_is_spanish` | `models/pos_config.py:19-22` | `isSpanishPos` | **Ported, verified** for ES with a journal, ES without one, a non-ES company and no country. Odoo assigns the journal recordset to a Boolean field; an unset Many2one is false and a set one true. |
| `pos.config._compute_simplified_partner_id` | `models/pos_config.py:24-26` | `simplifiedPartnerId` input | **Gap**: the `l10n_es.partner_simplified` xmlid lookup needs the data registry. `invoicePartnerId` takes the resolved id as an input. |
| `pos.config.get_limited_partners_loading` | `models/pos_config.py:28-34` | `limitedPartnerRows` | **Ported, verified** for an absent partner, an already loaded `(id,)` row, a wider row holding the id (Odoo compares tuples, so it appends) and an empty list. The SQL query and the 100-partner limit are out of scope. |
| `pos.order._compute_l10n_es_simplified_invoice_number` | `models/pos_order.py:10-16` | `simplifiedInvoiceNumber` | **Ported, verified** for simplified with and without a move name and non-simplified with a move. Odoo's Char `False` is null. |
| `pos.order._generate_pos_order_invoice` (Spanish partner extension) | `models/pos_order.py:18-28` | `invoicePartnerId` | **Ported, verified** for the simplified partner assignment and every skip branch (existing move, no invoice request, not simplified, existing partner). Invoice creation itself is out of scope. |
| `pos.order._prepare_invoice_vals` (journal extension) | `models/pos_order.py:30-34` | `invoiceJournalId` | **Ported, verified** for Spanish simplified, Spanish regular, non-Spanish and an unset simplified journal (Odoo reads `.id`, giving `False`). The rest of the invoice values is out of scope. |
| `pos.order.get_invoice_name` | `models/pos_order.py:36-37` | `orderInvoiceName` | **Ported** as the pure `account_move.name` value the JS assigns for a Spanish POS; the RPC endpoint and the service call are out of scope. |
| `res.company._load_pos_data_fields` | `models/res_company.py:7-12` | `posDataFields` | **Ported, verified** for ES (address fields plus the limit) and a non-ES or unset country. The caller passes `env.company.country_id.code`. |
| `res.config.settings.pos_l10n_es_simplified_invoice_journal_id` | `models/res_config_settings.py:7-10` | none | **Out of scope**: a related ORM field with `readonly=False`, no decision of its own. |
| `pos.order.receipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-13` | `receiptExtraData` | **Ported, verified** for a simplified receipt, an empty move name (the key is written with `False`, not omitted) and a regular receipt. QWeb rendering and printing are out of scope. |
| `PosOrder.canBeSimplifiedInvoiced` | `static/src/app/models/pos_order.js:6-12` | `canBeSimplifiedInvoiced` | **Ported, verified** for the strict `<` limit (exactly 1000 is not simplified), rounding before the comparison (999.995 rounds to 1000), the l10n_es default limit 400, a rounding-1 currency and a non-Spanish POS. Uses `@odoo/pkg-currency` `roundCurrency`. |
| `PosOrder.waitForPushOrder` | `static/src/app/models/pos_order.js:13-15` | `waitForPushOrder` | **Ported, verified** for Spanish (always true) and non-Spanish (keeps the base answer). |
| `PosStore._getCreateOrderContext` | `static/src/app/services/pos_store.js:5-16` | `shouldDisableInvoicePdf` | **Ported, verified** for all-simplified-uninvoiced batches, an empty batch (JS `every` on `[]` is true), one invoiced order, one non-simplified order and a non-Spanish POS. |
| `OrderPaymentValidation.shouldDownloadInvoice` | `static/src/app/utils/order_payment_validation.js:7-11` | `shouldDownloadInvoice` | **Ported, verified** for Spanish simplified (false), Spanish regular with `canInvoice` false (true: the guard is bypassed) and non-Spanish with and without `canInvoice`. |
| `OrderPaymentValidation.beforePostPushOrderResolve` | `static/src/app/utils/order_payment_validation.js:12-20` | `orderInvoiceName` | **Ported** as the assignment decision; the `get_invoice_name` RPC is out of scope. |
| `OrderPaymentValidation.askBeforeValidation` | `static/src/app/utils/order_payment_validation.js:21-62` | `simplifiedInvoiceValidationPlan` | **Ported, verified** for the non-Spanish and skipped branches, the simplified flag, the over-limit alert, the pay-later customer requirement, forcing `to_invoice` from the simplified journal, assigning the simplified partner and restoring a manual pricelist/fiscal position. Dialogs and writes are out of scope. |
| `OrderPaymentValidation.skipAutomaticInvoicing` | `static/src/app/utils/order_payment_validation.js:64-74` | `skipAutomaticInvoicing` | **Ported, verified** for the full condition and each missing one. |
| `GeneratePrinterData.generateReceiptData` | `static/src/app/utils/printer/generate_printer_data.js:8-16` | `receiptExtraData` | **Ported, verified** like the Python receipt extension; the JS reads the previously assigned `order.invoice_name`. |

`_askForCustomerIfRequired` (`order_payment_validation.js:392-406`) is folded
into `simplifiedInvoiceValidationPlan` as `needsCustomer`: a `pay_later`
payment without a partner stops validation.

## Out of scope

- ORM field definitions, storage, compute/store wiring, access rights and the
  related settings field.
- Views (`views/pos_order_views.xml`, `views/res_config_settings_views.xml`),
  the receipt template (`receipt/pos_order_receipt.xml`), assets and i18n.
- The Point of Sale frontend, dialogs, tours (including
  `spanish_pos_tour`) and every browser test in `tests/test_frontend.py`.
- The invoice generation, posting and payment reconciliation behind the
  `pos.order` methods; only their decisions are ported.
- The base `l10n_es` invoice-type compute: `currentType` is its input.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-es-pos/tests/`: all rows
marked "verified" above.

Unknown:

- `currency.round` for currencies other than the tested rounding values
  (0.01 and 1); the port deliberately delegates to `pkg-currency`.
- Float edge cases beyond the tested limit boundaries.
- Multi-record iteration: Odoo loops over recordsets, while each function
  decides one record (the partner rows and the order list are the
  exceptions).
- Whether an integration into a future Point of Sale port would preserve the
  patch order between `l10n_es_pos` and other localizations.

Evidence: `odoo-old/addons/l10n_es_pos/models/pos_config.py`,
`models/pos_order.py`, `models/account_move.py`, `models/res_company.py`,
`models/res_config_settings.py`, `receipt/pos_order_receipt.py`,
`static/src/app/models/pos_order.js`, `static/src/app/services/pos_store.js`,
`static/src/app/utils/order_payment_validation.js`,
`static/src/app/utils/printer/generate_printer_data.js`,
`static/tests/tours/spanish_pos_tour.js`, `tests/test_es_pos.py`,
`tests/test_order_receipt.py`, `tests/test_frontend.py`, and the tests under
`packages/addon-l10n-es-pos/tests/`.
