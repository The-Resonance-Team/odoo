# DIN 5008 sale localization behavior

`packages/addon-l10n-din5008-sale` ports the pure, DB-free behavior of
Odoo 20's `l10n_din5008_sale` addon, which layers the DIN 5008 document
layout over the sale order and quotation reports. The public entry point is
`packages/addon-l10n-din5008-sale/index.ts`; implementation stays private
under `lib/`. The addon has no Python model or data code: its whole payload is
two QWeb template files (`report/din5008_sale_templates.xml` and
`report/din5008_sale_order_layout.xml`) plus one report test. The port is the
pure decision in each template: the `sale.order` model guard, the
quotation/order state split, the information block rows, the secondary
address block, the main-address override with its VAT line, the document
title, the position column and the unit-price monetary options. ORM loading,
view inheritance, QWeb rendering and translations are not ported.

The base layout is `packages/addon-l10n-din5008` (ledger entry:
[DIN 5008 localization](l10n-din5008.md)). It is not a dependency of this
package: the ported functions take plain values, so the two packages stay
independently importable.

Status is per method, not general parity. "Verified" means the listed cases
are checked against expected values transcribed from the Odoo source; one
Odoo report test ships (`tests/test_din5008_sale_report.py:14-31`) and is
cited for the unit-price rows. No differential against a running Odoo was
run. "Unknown" means no evidence.

## Method mapping

| Odoo 20 unit | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `doc and doc._name == 'sale.order'` guard | `l10n_din5008_sale/report/din5008_sale_templates.xml:6,53,94`; `report/din5008_sale_order_layout.xml:6` | `isSaleOrder` | **Ported, verified** for a sale.order record, another model, null and undefined. The record itself stays in the caller. |
| Quotation state set | `din5008_sale_templates.xml:8,96` | `isQuotationState` | **Ported, verified** for draft, sent, sale, cancel and null. The state selection belongs to `sale.order`. |
| `din5008_document_information` block | `:5-50` | `saleInformationRows` | **Ported, verified** for the row order, labels, conditions, date formatting and the empty block of another model. The `<div class="information_block">` and `<table>` markup are out of scope. |
| Quotation rows (name, order date, expiration) | `:9-20` | `saleInformationRows` | **Ported, verified** for draft and sent: the quotation labels and the expiration row, which the order branch does not render. |
| Order rows (name, order date, delivery date) | `:23-34` | `saleInformationRows` | **Ported, verified**: every non-quotation state renders the order labels and the delivery date (`commitment_date`), and no expiration. |
| Customer reference row | `:36-39` | `saleInformationRows` (`clientOrderRef`) | **Ported, verified**: `doc.client_order_ref` truthiness and value. |
| Salesperson row | `:40-43` | `saleInformationRows` (`salespersonName`) | **Ported, verified**: the row renders when `doc.user_id` is set, and the name is its value; an empty name still renders the row. A null name models the unset user. |
| Incoterm row | `:44-47` | `saleInformationRows` (`hasIncotermField`, `incotermCode`) | **Ported, verified**: `'incoterm' in doc._fields` and `doc.incoterm`, with `doc.incoterm.code` as the value. |
| QWeb date widget `dd.MM.yyyy` | `:15,19,29,33` | `formatDdMmYyyy` | **Ported, verified** for two-digit day and month, leap day and invalid dates. Odoo converts the stored datetimes to the user timezone first; that conversion is ORM context, so the caller supplies the calendar day. |
| `din5008_address_block` row | `:52-91` | `saleAddressBlockPlan` | **Ported, verified** for the proforma cells, equal-partner skips, both non-proforma branches, two empty partners and another model. The address rendering is out of scope. |
| Proforma delivery cell | `:59-62` | `saleAddressBlockPlan` | **Ported, verified**: renders only for a delivery partner that is not the commercial one. |
| Proforma beneficiary cell and VAT | `:63-70` | `saleAddressBlockPlan`, `taxIdentifierLine` | **Ported, verified**: the cell reads the commercial partner (not the invoice partner), and its VAT line needs the commercial partner's VAT. |
| Non-proforma outer condition | `:72` | `saleAddressBlockPlan` | **Ported, verified**: either the invoice or the delivery partner differs from the commercial one. |
| Combined address cell | `:73-78` | `saleAddressBlockPlan` | **Ported, verified** when invoice and delivery are equal, with the delivery partner rendered. |
| Separate shipping/invoicing cells | `:79-88` | `saleAddressBlockPlan` | **Ported, verified** when invoice and delivery differ. |
| Address contact widget fields | `:61,65,76,82,86`; `din5008_sale_order_layout.xml:9,17` | `SALE_ADDRESS_CONTACT_FIELDS` | **Ported** as the field list (`address`, `name`, `phone`) and `no_marker` is noted. The widget rendering and partner values are out of scope. |
| Main-address override | `din5008_sale_order_layout.xml:6-24` | `mainAddressPlan` | **Ported, verified** for the proforma invoice partner, the order partner otherwise, the no-partner guard and the VAT conditions. The contact widget and markup are out of scope. |
| VAT identifier line | `din5008_sale_order_layout.xml:11-14,19-22`; `din5008_sale_templates.xml:66-69` | `taxIdentifierLine` | **Ported, verified** for the VAT presence and the fiscal-country label fallback "Tax ID". The `<div>`/`<span>` markup is out of scope. |
| `din5008_document_title` | `din5008_sale_templates.xml:93-99` | `saleDocumentTitle` | **Ported, verified** for proforma, draft, sent, sale, cancel, null state, another model and no record. The span markup is out of scope. |
| Position column header | `:106-111` | `positionColumnPlan` | **Ported, verified**: `doc.company_id.has_position_column` gates the "Position" header. |
| Section alignment filler | `:112-117` | `positionColumnPlan` | **Ported, verified**: the empty cell after the section name is gated the same way. |
| Section summary colspan | `:118-120` | `positionColumnPlan` | **Ported, verified**: 2 with the position column, else 1. |
| Product line numbering | `:121-131` | `positionLineNumbers` | **Ported, verified**: `line_number` starts at 1 and increments per product line; sections do not consume a number. |
| Unit-price monetary options | `:132-138` | `unitPriceMonetaryOptions` | **Ported, verified**: both unit-price spans carry the monetary widget with `line.currency_id` as the display currency. The widget output is out of scope. |
| Unit-price span choice | `sale/report/ir_actions_report_templates.xml:334-348` | `unitPricePlan` | **Ported, verified** for the plain span, the negative-discount span and the collapsed-price case; the Odoo test amounts 33.53 and 11.00 are reproduced numerically. The float/monetary formatting is out of scope. |
| QWeb inheritance and `t-call` attribute wiring | `din5008_sale_templates.xml:4,101-105`; `din5008_sale_order_layout.xml:4-5` | none | **Out of scope**: view inheritance and the `t-set`/`attribute` wiring of the variables. |
| Consumption by the base layout | `l10n_din5008/report/din5008_report.xml:80-93`, `:101-103`, `:105-114` | none | **Out of scope** here: inherited unchanged from the base layout, whose ledger is `l10n-din5008.md`. |
| Translations | `i18n/` | none | **Out of scope**: no translated strings are ported; the English source strings are returned. |
| Manifest metadata | `__manifest__.py` | none | **Out of scope**: `depends`, `data` and `auto_install` are module metadata. |

## Verified versus unknown

Verified by `packages/addon-l10n-din5008-sale/tests/`:

- `document-title.test.ts`: the proforma precedence, every state branch, an
  unknown state, another model, no record and the title constants.
- `document-information.test.ts`: the date format (including leap day and
  invalid input), the quotation and order row lists in QWeb order, sent as a
  quotation, unset fields, the empty salesperson name, the incoterm conditions
  and the non-sale model.
- `address-block.test.ts`: the proforma delivery and beneficiary cells,
  equal-partner skips, the beneficiary VAT line and its label, the three
  non-proforma branches, two empty partners, the non-sale model, the contact
  fields and the labels.
- `main-address.test.ts`: the model and partner guard, both address sources,
  every VAT condition, the empty proforma address and the label fallback.
- `position-column.test.ts`: the enabled/disabled plans, unset booleans, the
  header label and the product line numbers.
- `unit-price.test.ts`: both spans, the discount sign, null and zero
  discounts, collapsed prices, the Odoo test amounts and the line currency of
  the monetary options.

Unknown or not implemented:

- QWeb view inheritance, the `t-set` variables and the actual report
  rendering (HTML/PDF).
- The contact widget output, partner values and the address markup.
- Datetime-to-user-timezone conversion before date formatting.
- Float/monetary widget formatting and currency rounding.
- ORM recordsets, report actions, translations and assets.

Evidence: `odoo-old/addons/l10n_din5008_sale/` (all files cited above),
`odoo-old/addons/l10n_din5008/report/din5008_report.xml`,
`odoo-old/addons/sale/report/ir_actions_report_templates.xml` and the tests
under `packages/addon-l10n-din5008-sale/tests/`.