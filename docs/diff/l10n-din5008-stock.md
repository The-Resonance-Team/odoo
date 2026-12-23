# DIN 5008 stock localization behavior

`packages/addon-l10n-din5008-stock` ports the pure, DB-free behavior of Odoo
20's `l10n_din5008_stock` addon, which layers the DIN 5008 document layout over
the stock delivery slip and picking report. The public entry point is
`packages/addon-l10n-din5008-stock/index.ts`; implementation stays private
under `lib/`.

The addon has no Python model and no data of its own: its whole payload is two
QWeb templates (`report/din5008_stock_templates.xml`,
`report/din5008_stock_picking_layout.xml`) that inherit stock reports and fill
variables consumed by the DIN 5008 layout. ORM loading, view inheritance, QWeb
rendering and translations are not ported.

The base layout is `packages/addon-l10n-din5008` (ledger entry
[DIN 5008 localization](l10n-din5008.md)). It is not a dependency of this
package: the ported functions take plain values, so the packages stay
independently importable.

Status is per method, not general parity. "Verified" means the listed cases are
checked against expected values transcribed from the Odoo source; no Odoo unit
tests ship for this addon. "Unknown" means no evidence.

## Method mapping

| Odoo 20 unit | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `o and o._name == 'stock.picking'` guard | `din5008_stock_templates.xml:6,12`, `din5008_stock_picking_layout.xml:6` | `isStockPicking` | **Ported, verified** for a stock.picking record, another model, null and undefined. The record stays in the caller. |
| `stock.picking.type._get_code_report_name` | `stock/models/stock_picking_type.py:692-699` | `pickingTypeReportName` | **Ported, verified** for outgoing, incoming, internal, an unlisted code (None, including a `selection_add` code and Object prototype keys), empty and null. |
| `stock.picking._is_to_external_location` | `stock/models/stock_picking.py:772-774` | `isToExternalLocation` | **Ported, verified**: only `outgoing` is an external location. |
| `stock.picking.should_print_delivery_address` | `stock/models/stock_picking.py:768-770` | `shouldPrintDeliveryAddress` | **Ported, verified** for move presence, the first move partner, the picking partner fallback and the outgoing restriction. It returns the truthiness of Odoo's partner recordset or False. addon-stock does not port the method, so it lives here with its source. |
| `din5008_document_title` | `din5008_stock_templates.xml:5-10` | `stockDocumentTitle` | **Ported, verified** for the three codes, an unlisted code, a missing code or name, both empty, another model and no record. The span markup and the t-set truthiness are out of scope; the visible text joins the parts with one space, as HTML collapses the source whitespace. |
| `main_address_box` | `din5008_stock_templates.xml:23` | `mainAddressPartnerId` | **Ported, verified**: the first move partner when the delivery address prints (even when it is empty), else the picking partner. |
| `din5008_address_block` row | `din5008_stock_templates.xml:11-13,37-39` | `stockAddressBlockPlan` (`showRow`) | **Ported, verified** for a picking with a partner, without one, another model and no record. |
| Incoming "Vendor Address:" cell | `din5008_stock_templates.xml:14-17` | `stockAddressBlockPlan` (vendor cell) | **Ported, verified**: the picking partner, contact fields address/name/phone, no marker. |
| Internal "Warehouse Address:" cell | `:18-21` | `stockAddressBlockPlan` (warehouse cell) | **Ported, verified**: same partner and widget options. |
| Outgoing "Beneficiary:" cell | `:22-26` | `stockAddressBlockPlan` (beneficiary cell) | **Ported, verified**: renders when the main address id differs from the commercial partner id, and renders the commercial partner. |
| Outgoing VAT identifier line | `:27-30` | `taxIdentifierLine` | **Ported, verified** for the VAT guard, the Tax ID fallback, and the source asymmetry where the `t-if` reads the partner company's `vat_label` but the `t-out` reads the report company's. |
| Outgoing "Customer Address:" cell | `:32-35` | `stockAddressBlockPlan` (customer cell) | **Ported, verified**: renders when the main address id differs from the picking partner id, and renders the commercial partner. |
| Delivery-slip main address override | `din5008_stock_picking_layout.xml:6-16` | `deliverySlipAddressPlan` | **Ported, verified** for the model guard, the show condition, the address partner and the contact options. |
| Contact widget options | `din5008_stock_templates.xml:16,20,26,34`, `din5008_stock_picking_layout.xml:10,13` | `STOCK_ADDRESS_CONTACT_FIELDS`, `DELIVERY_ADDRESS_CONTACT_FIELDS`, `noMarker` | **Ported** as the field list (address, name, phone) and no_marker; the widget rendering and partner values are out of scope. |
| Information block rows | `din5008_stock_templates.xml` (none) | — | **Out of scope**: the addon contributes no `din5008_document_information` rows; the base layout's block is unchanged and stays in `l10n-din5008.md`. |
| Domain/context builders | both templates (none) | — | **Out of scope**: the addon adds no domains or contexts; it only sets report variables. |
| `report_delivery_document` inheritance | `din5008_stock_templates.xml:3-4,40` | — | **Out of scope**: QWeb view inheritance and the `t-set` wiring of the two variables. |
| `external_layout_din5008_deliveryslip` inheritance | `din5008_stock_picking_layout.xml:4-5,17-18` | — | **Out of scope**: QWeb view inheritance and the `address` variable insertion. |
| Base layout consumption | `l10n_din5008/report/din5008_report.xml:78-93,101-114` | — | **Out of scope** here: inherited unchanged; see `l10n-din5008.md`. |
| Translations | `i18n/de.po`, `fr.po`, `it.po`, `l10n_din5008_stock.pot` | — | **Out of scope**: no translated strings are ported; the English source strings are returned. |
| Manifest metadata | `__manifest__.py` | — | **Out of scope**: `depends` (`l10n_din5008`, `stock`), `data` and `auto_install` are module metadata. |

## Intentional differences (rewrite)

- The ported functions take plain values instead of recordsets: a picking is an
  object with the ids and codes the templates read, and the model guard is
  explicit (`model`) rather than implicit in QWeb.
- Odoo compares recordset identity and truthiness. The port uses nullable ids
  (null is the empty recordset) and returns plan objects instead of Markup.
- The `din5008_document_title` markup is returned as its parts plus the visible
  text; the span and whitespace nodes are not reproduced.
- `t-field` and `t-out` both render the contact widget here, so the port does
  not distinguish them.

## Verified versus unknown

Verified by `packages/addon-l10n-din5008-stock/tests/`:

- `picking-record.test.ts`: the model guard.
- `picking-type.test.ts`: the three report names, unlisted and null codes,
  prototype-key codes and the external-location test.
- `delivery-address.test.ts`: the print decision (moves, first move partner,
  picking partner fallback, outgoing), the main address partner and the
  delivery-slip plan.
- `address-block.test.ts`: the row guards, every cell branch, the id comparisons
  (including the empty main address), the VAT line and its absence on other
  cells.
- `tax-identifier.test.ts`: the VAT guard, the fallback label and the
  partner-company/report-company label asymmetry.
- `document-title.test.ts`: every title branch and the joined text.

Unknown or not implemented:

- QWeb view inheritance, the `t-set` variables and the actual report rendering
  (HTML/PDF).
- The contact widget output, partner values and the address markup.
- ORM recordsets, report actions, translations and assets.
- Whether the rewrite's stock package will expose
  `should_print_delivery_address` and `_get_code_report_name`; this package
  ports them locally until then.

Evidence: `odoo-old/addons/l10n_din5008_stock/` (all files cited above),
`odoo-old/addons/stock/models/stock_picking.py:768-774,1902-1904`,
`odoo-old/addons/stock/models/stock_picking_type.py:73-76,692-699`,
`odoo-old/addons/l10n_din5008/report/din5008_report.xml` and the tests under
`packages/addon-l10n-din5008-stock/tests/`.
