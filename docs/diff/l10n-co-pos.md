# Colombia Point of Sale localization behavior

`packages/addon-l10n-co-pos` ports the pure part of Odoo 20's `l10n_co_pos`
addon. The public entry point is `packages/addon-l10n-co-pos/index.ts`; the
modules under `lib/` stay private. The addon is two `_inherit` patches and a
receipt template: it decides a company-country predicate, whether a POS order
is awaited after being pushed, the receipt `code_co` condition, whether the
receipt prints the order name, and the DIAN credit description code of a POS
refund. Recordsets, the ORM, QWeb rendering, the POS frontend objects, the
printer transport and the account move stay in the caller, so no database or
endpoint behavior is claimed.

The addon has no tax decision of its own: the Colombian taxes, partner
identifiers and DIAN codes come from `l10n_co` (the parent localization),
which is separate work and is not imported here.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosOrder.is_colombian_country` | `static/src/app/models/pos_order.js:5-7` | `isColombianCountry` | **Ported, verified** for `'CO'`, another country, a lower-case code, an empty code and a missing country (null or undefined). Odoo compares case-sensitively and uses optional chaining, so an unset country is false. |
| `PosStore.is_colombian_country` | `static/src/app/services/pos.js:5-7` | `isColombianCountry` | **Ported, verified** by the same cases; the two Odoo copies are identical. |
| `PosOrder.waitForPushOrder` | `static/src/app/models/pos_order.js:8-12` | `waitForPushOrder` | **Ported, verified** for a false, true, missing, string and zero base answer in Colombia and elsewhere. Odoo returns `Boolean(result \|\| is_colombian_country())`, so any truthy base answer wins and the result is always a boolean; the base method returns false (`point_of_sale/static/src/app/models/pos_order.js:604-606`). |
| `PosOrder._prepare_invoice_vals` | `models/pos_order.py:7-11` | `prepareInvoiceValsForCo` | **Ported, verified** for a refund reversing an entry with no code (default `'1'`), with an existing code and with an existing null code, for a missing `account.move` field, an invoice, a refund without reversed entry and a falsy reversed entry id, plus input immutability. Odoo checks `"l10n_co_edi_description_code_credit" in self.env["account.move"]`; the caller passes that check. `dict.get(key, '1')` defaults only on a missing key. |
| `PosOrderReceipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-12` | `receiptConditions` | **Ported, verified** for a Colombian company, another country, a missing country, overwriting an existing `code_co` and keeping the other conditions. Odoo assigns `data['conditions']['code_co']` unconditionally, so the key is always present. |
| `GeneratePrinterData.generateReceiptData` | `static/src/app/utils/printer/generate_printer_data.js:8-12` | `receiptConditions` | **Ported, verified** by the same cases. The JS copy reads `this.order.company.country_id.code` without optional chaining; the port treats a missing code as not Colombia, like the Python side. |
| Receipt template `before-footer` injection | `receipt/pos_order_receipt.xml:4-10` | `showReceiptOrderName` | **Ported decision**, verified for a named Colombian order, a missing or false `code_co` and an empty, null or undefined name. The `t-if="order['name'] and conditions.get('code_co')"` predicate is ported; the QWeb rendering of the name is the caller's. |

## Out of scope

- ORM loading of the receipt template (`receipt/pos_order_receipt.xml`), the
  manifest data list and the asset bundle (`__manifest__.py`).
- The POS frontend itself: patching `PosOrder`, `PosStore` and
  `GeneratePrinterData` prototypes, the printer transport and the receipt
  QWeb rendering.
- Account move creation and the `l10n_co_edi` integration. That addon is not
  in the pinned source tree, so its field selection, its DIAN code values and
  the actual credit note behavior are unknown; the port models only the
  field-existence guard and the `'1'` default that `l10n_co_pos` applies.
- Translations (`i18n/es_419.po`, `i18n/l10n_co_pos.pot`).
- The integration test `tests/test_co_pos.py:14-29`: it runs the generic POS
  tour and asserts the order name appears in the generated receipt HTML. The
  pure predicate behind that assertion is `showReceiptOrderName`.
- `_pos_partner_pos_form_fields = ['vat', 'additional_identifiers']`
  (`tests/test_co_pos.py:11`): a test-harness attribute for the POS partner
  form view, identical to the base class default
  (`point_of_sale/tests/test_generic_localization.py:16`) and not addon
  behavior.

## Evidence

Reference: `odoo-old/addons/l10n_co_pos` (Odoo 20 @ 67611077d3ee),
`odoo-old/addons/point_of_sale` for the base methods and template.

Tests: `packages/addon-l10n-co-pos/tests/country.test.ts`,
`tests/pos-order.test.ts` and `tests/receipt.test.ts`, which import the
package through its public entry point only.
