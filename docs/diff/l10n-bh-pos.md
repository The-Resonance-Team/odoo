# Bahrain POS localization behavior

`packages/addon-l10n-bh-pos` ports the pure behavior of Odoo 20's
`l10n_bh_pos` at `odoo-old` commit 67611077d3ee. The addon is a small POS
bridge that depends on `l10n_gcc_pos` and `l10n_bh`: it has two Python hooks,
one receipt-template inheritance and two JS patches, with no tax tables,
validations, domains or contexts of its own. The public entry point is
`packages/addon-l10n-bh-pos/index.ts`; `lib/pos-data.ts` and `lib/receipt.ts`
are private implementation.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's logic; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner._load_pos_data_fields` | `l10n_bh_pos/models/res_partner.py:7-12` | `posDataFields` | **Ported, verified** for a Bahrain company (appends `commercial_partner_id`), other country codes and a missing country (list unchanged). The unconditional append is pinned (a field already present is duplicated), and the input array is not mutated. The POS data loading that consumes the list is not ported. |
| `pos.order.receipt.order_receipt_generate_data` | `l10n_bh_pos/receipt/pos_order_receipt.py:7-12` | `bhReceiptConditions` | **Ported, verified** for a Bahrain company with and without a commercial-partner VAT number, and for another company (no keys added, matching Odoo leaving the super() conditions untouched). The ORM record, `super()` and the rest of the receipt data are not modelled: the function returns only the keys this addon adds. |
| `l10n_bh_pos.pos_order_receipt_header` (title flags) | `l10n_bh_pos/receipt/pos_order_receipt.xml:5-12`, with the falsy fallback from `l10n_gcc_pos/receipt/pos_order_receipt.xml:18-19` | `bhReceiptTitleFlags` | **Ported, verified** for confirmed and draft orders, company VAT present/absent, partner VAT present/absent, a missing order state and missing Bahrain conditions. QWeb evaluation and receipt rendering are not ported. |
| `PosOrder.isBHCompany` | `l10n_bh_pos/static/src/overrides/models/pos_order.js:4-8` | `isBhCompany` | **Ported, verified** for `BH`, other GCC codes, other strings, a missing and a null country (only the exact `BH` code is Bahrain). |
| `GeneratePrinterData.generateReceiptData` | `l10n_bh_pos/static/src/overrides/utils/printer/generate_printer_data.js:8-17` | `bhReceiptConditions` | **Ported** as the JS mirror of the Python hook: both branches add the same `code_bh`/`l10n_bh_partner_has_vat` conditions, so one function is verified for both. Optional chaining in JS and `bool()` in Python both make a missing partner or VAT false. The printer data pipeline is not ported. |
| Manifest data, assets and translations | `l10n_bh_pos/__manifest__.py` | none | **Out of scope**: ORM loading of `receipt/pos_order_receipt.xml`, the POS asset bundle and `i18n/l10n_bh_pos.pot` belong to the template/asset layer. |
| `l10n_bh` parent localization | `l10n_bh` | none | **Out of scope**: this package ports only `l10n_bh_pos`; the parent's chart, taxes, data and reports are not claimed. |
| `l10n_gcc_pos` receipt behavior | `l10n_gcc_pos` | none | **Out of scope**: the GCC dual-language conditions and template are another addon's port. This package only relies on that addon's `show_title`/`show_simplified_title = false` initialization for the title decision. |

## What is represented

- The Bahrain company test: `country_id?.code === "BH"`, exact and
  null-safe.
- The POS partner field extension: `commercial_partner_id` appended when the
  current company is Bahraini.
- The receipt conditions: `code_bh = true` and
  `l10n_bh_partner_has_vat = bool(commercial_partner_id.vat)` for a Bahraini
  company only.
- The header title decision: a tax invoice for non-draft orders and a
  simplified tax invoice when the partner has no VAT, both only when the
  company is Bahraini and has a VAT number.

## Not represented

- ORM models, recordsets, fields, computes and the `super()` chains.
- QWeb template rendering, receipt XML, assets, asset bundling and
  translations.
- The POS data loader, session data, printer pipeline and the actual receipt
  output.
- Any behavior of `l10n_bh` or `l10n_gcc_pos` beyond the documented
  fallback.

Evidence: `odoo-old/addons/l10n_bh_pos/` (models/res_partner.py,
receipt/pos_order_receipt.py, receipt/pos_order_receipt.xml,
static/src/overrides/), `odoo-old/addons/l10n_gcc_pos/receipt/pos_order_receipt.xml`,
`odoo-old/addons/point_of_sale/models/res_partner.py`, and the tests under
`packages/addon-l10n-bh-pos/tests/`.
