# DIN 5008 purchase localization behavior

`packages/addon-l10n-din5008-purchase` ports the pure, DB-free behavior of
Odoo 20's `l10n_din5008_purchase` addon, which layers the DIN 5008 document
layout over the purchase reports. The public entry point is
`packages/addon-l10n-din5008-purchase/index.ts`; implementation stays private
under `lib/`. The addon has no Python model or data code: its whole payload is
one QWeb template file (`report/din5008_purchase_order_templates.xml`) that
inherits the purchase order and quotation reports and fills three variables
consumed by the DIN 5008 layout. The port is the pure decision in each of
those templates: the `purchase.order` model guard, the information block
rows, the shipping-address block selection, the document title by state and
the `dd.MM.yyyy` date format. ORM loading, view inheritance, QWeb rendering
and translations are not ported.

The base layout is `packages/addon-l10n-din5008` (ledger entry:
[DIN 5008 localization](l10n-din5008.md)). It is not a dependency of this
package: the ported functions take plain values, so the two packages stay
independently importable.

Status is per method, not general parity. "Verified" means the listed cases
are checked against expected values transcribed from the Odoo source; no Odoo
unit tests ship for this addon. "Unknown" means no evidence.

## Method mapping

| Odoo 20 unit | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `o and o._name == 'purchase.order'` guard | `l10n_din5008_purchase/report/din5008_purchase_order_templates.xml:4,40,52` | `isPurchaseOrder` | **Ported, verified** for a purchase.order record, another model, null and undefined. The record itself stays in the caller. |
| `din5008_document_information` block | `:3-38` | `purchaseInformationRows` | **Ported, verified** for the row order, labels, conditions, date formatting and the empty block of another model. The `<div class="information_block">` and `<table>` markup are out of scope. |
| Order-name label by state | `:6-11` | `purchaseNameLabel` | **Ported, verified** for draft, sent, to approve, purchase, cancel and unlisted states. An unlisted state renders only the value cell, modelled as a null label. |
| Purchase representative row | `:12-15` | `purchaseInformationRows` (`representativeName`) | **Ported, verified**: the row renders when `o.user_id` is set, and the name is its value. The record is reduced to the name; an empty name still renders the row. |
| Order reference row | `:16-19` | `purchaseInformationRows` (`partnerReference`) | **Ported, verified**: `o.partner_ref` truthiness and value. |
| Order date row | `:20-23` | `purchaseInformationRows` (`orderDate`) | **Ported, verified**: `o.date_approve` and its `dd.MM.yyyy` value. |
| Order deadline row | `:24-27` | `purchaseInformationRows` (`orderDeadline`) | **Ported, verified**: `o.date_order` and its `dd.MM.yyyy` value. The label is Odoo's "Order Deadline", even though the field is the order date. |
| Expected arrival row | `:28-31` | `purchaseInformationRows` (`expectedArrival`) | **Ported, verified**: `o.date_planned` and its `dd.MM.yyyy` value. |
| Incoterm row | `:32-35` | `purchaseInformationRows` (`incotermCode`) | **Ported, verified**: `o.incoterm_id` presence and `o.incoterm_id.code`. |
| QWeb date widget `dd.MM.yyyy` | `:22,26,30` | `formatDdMmYyyy` | **Ported, verified** for two-digit day and month, leap day and invalid dates. Odoo converts the stored datetimes to the user timezone first; that conversion is ORM context, so the caller supplies the calendar day. The full `calendar-date` helper also exists in the base port; it is local here because the two packages are independent. |
| `din5008_address_block` row | `:39-50` | `purchaseAddressBlockPlan` | **Ported, verified** for the destination address, the warehouse fallback, a missing `picking_type_id` field, a missing warehouse, the still-rendered empty row and another model. The address rendering is out of scope. |
| Shipping-address contact widget | `:43,47` | `SHIPPING_ADDRESS_CONTACT_FIELDS` | **Ported** as the field list (`address`, `name`, `phone`) and `no_marker` is noted. The widget rendering and partner values are out of scope. |
| `din5008_document_title` | `:51-57` | `purchaseDocumentTitle` | **Ported, verified** for every state branch, an unlisted state, another model, null and undefined. The span markup is out of scope. |
| `report_purchaseorder_document` inheritance | `:58-70` | — | **Out of scope**: QWeb view inheritance and the `t-set` wiring of the three variables. |
| `report_purchasequotation_document` inheritance | `:71-83` | — | **Out of scope**: same, for the quotation report. |
| Consumption by the base layout | `l10n_din5008/report/din5008_report.xml:80-93`, `:101-103`, `:105-114` | — | **Out of scope** here: inherited unchanged from the base layout, whose ledger is `l10n-din5008.md`. |
| Footer sections | `din5008_report.xml:118-159` | — | **Out of scope** here: no purchase-specific change. The base footer reads company data only and is ported in `addon-l10n-din5008`. |
| Translations | `i18n/de.po`, `fr.po`, `it.po`, `l10n_din5008_purchase.pot` | — | **Out of scope**: no translated strings are ported; the English source strings are returned. |
| Manifest metadata | `__manifest__.py` | — | **Out of scope**: `depends`, `data` and `auto_install` are module metadata. |

## Verified versus unknown

Verified by `packages/addon-l10n-din5008-purchase/tests/`:

- `document-information.test.ts`: the date format (including leap day and
  invalid input), every state label, the full row list in QWeb order, the
  value-only name row, unset fields, an empty representative and incoterm
  value, and the non-purchase model.
- `document-title.test.ts`: every state branch, an unlisted state, another
  model, no record and the title constants.
- `address-block.test.ts`: destination precedence, the warehouse fallback,
  each branch condition, the empty row, the non-purchase model and the
  contact-widget field list.

Unknown or not implemented:

- QWeb view inheritance, the `t-set` variables and the actual report
  rendering (HTML/PDF).
- The contact widget output, partner values and the address markup.
- Datetime-to-user-timezone conversion before date formatting.
- ORM recordsets, report actions, translations and assets.

Evidence: `odoo-old/addons/l10n_din5008_purchase/` (all files cited above),
`odoo-old/addons/l10n_din5008/report/din5008_report.xml`,
`odoo-old/addons/purchase/report/purchase_order_templates.xml`,
`odoo-old/addons/purchase/report/purchase_quotation_templates.xml`,
`odoo-old/addons/purchase/models/purchase_order.py:108-114` (the state
selection) and the tests under `packages/addon-l10n-din5008-purchase/tests/`.
