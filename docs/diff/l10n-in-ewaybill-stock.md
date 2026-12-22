# Indian e-waybill for stock behavior

## Scope

Odoo 20 `l10n_in_ewaybill_stock` is the Indian GST e-waybill bridge for
inventory: it lets a `stock.picking` produce an e-waybill or a delivery
challan without an invoice. Its Python is three model extensions:
`models/l10n_in_ewaybill.py` (292 lines, the document, checks, tax details and
payload), `models/stock_move.py` (53) and `models/stock_picking.py` (65). The
rest is presentation and loading: the e-waybill type data XML, views, a report
inherit, security and translations.

The rewrite lives in `packages/addon-l10n-in-ewaybill-stock`: one root entry
point, `index.ts`, with the implementation private under `lib/` (document,
checks, tax details, payload, picking, stock move and the shared value
helpers). Tests import only the root file. The package imports `@odoo/pkg-tax`
(the `account.tax.compute_all` port) and `@odoo/pkg-currency/float-round`
(the `float_round` port), no other addon, so it has no addon tier in
`.dependency-cruiser.cjs`.

This checkout does not contain the base `addon-l10n-in-ewaybill` package, so
the `l10n_in` helpers this addon calls are either reimplemented privately with
their Odoo citations (`lib/values.ts`) or taken as plain inputs and callbacks
(fiscal position lookup, order taxes, UoM price). Nothing is imported from an
addon that is not in the repository.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_in_ewaybill_stock/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM wiring, the government HTTP call, the PDF report or the
translation around it is ported. Inputs are plain data interfaces that mirror
the Odoo fields.

## Method mapping

### `l10n.in.ewaybill` (`models/l10n_in_ewaybill.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`state` + challan, `type_description`, `picking_id`, `move_ids`, `fiscal_position_id`) | `13-31` | none | **Out of scope**: ORM fields, related/compute stores. Their values are inputs of the ported functions. |
| `_compute_display_name` | `33-37` | `ewaybillDisplayName` | **Ported**: challan is always "Challan", pending "Pending", otherwise the number. Evidence `tests/document.test.ts`. |
| `_get_ewaybill_dependencies` | `39-40` | `EWAYBILL_DEPENDENCIES` | **Ported** as the field-name list. Evidence `tests/document.test.ts`. |
| `_get_ewaybill_company` | `42-46` | `ewaybillCompany` | **Ported**: picking company, else the base account move company. Evidence `tests/document.test.ts`. |
| `_get_ewaybill_document_details` | `48-60` | `ewaybillDocumentDetails` | **Ported**: picking name and `date_done`; the base move branch is kept (purchase documents use `ref` falling back to `name`). Evidence `tests/document.test.ts`. |
| `_get_seller_buyer_details` | `62-88` | `sellerBuyerDetails` | **Ported**: incoming/outgoing mappings, invoice-partner preference and the dropship swap. The `_l10n_in_get_invoice_partner` and `_get_l10n_in_dropship_dest_partner` results are inputs (their `l10n_in_*_stock` overrides are other addons). Evidence `tests/document.test.ts`. |
| `_is_incoming` | `90-94` | `isIncomingEwaybill` | **Ported**: picking type code `incoming`, else the base outbound-move rule. Evidence `tests/document.test.ts`. |
| `_compute_fiscal_position` | `96-107` | `computeEwaybillFiscalPosition` | **Ported** as the decision: only a pending e-waybill with a picking is set, partner lookup then picking fallback. `account.fiscal.position._get_fiscal_position` and `_l10n_in_get_fiscal_position` are injected. Evidence `tests/document.test.ts`. |
| `action_reset_to_pending` | `109-123` | `resetToPendingDecision` | **Ported**: the allowed states and the values written; with no picking the base cancel-only rule applies. The write is out of scope. Evidence `tests/checks.test.ts`. |
| `action_set_to_challan` | `125-133` | `setToChallanDecision` | **Ported**: pending only, value `challan`. Evidence `tests/checks.test.ts`. |
| `action_print` | `135-144` | `printDecision` | **Ported** as the branch decision (base report, challan PDF label, error). The PDF rendering and attachment are a **Gap**. Evidence `tests/checks.test.ts`. |
| `_check_lines` | `146-166` | `checkStockEwaybillLines` | **Ported** for a picking: each move product's HSN digits must be present. The invalid branch is unreachable once digits are extracted; documented in the code. The base invoice-line branch belongs to `l10n_in_ewaybill`. Evidence `tests/checks.test.ts`. |
| `_check_state` | `168-178` | `checkEwaybillState` | **Ported**: the base posted-move check then the picking check (outgoing done, incoming done or ready), with Odoo's selection labels. Evidence `tests/checks.test.ts`. |
| `_l10n_in_tax_details_for_stock` | `180-195` | `taxDetailsForStock` | **Ported**: per-move details keyed by move id and totals aggregated by tax name. Evidence `tests/tax-details.test.ts`. |
| `_l10n_in_tax_details_by_stock_move` | `197-216` | `taxDetailsByStockMove` | **Ported**: `compute_all` from `@odoo/pkg-tax`, tag classification (last of igst/sgst/cgst, cess override) and rate/amount accumulation. Evidence `tests/tax-details.test.ts` (Odoo's 5% IGST and price-included 18% vectors). |
| `_get_l10n_in_ewaybill_line_details` | `218-256` | `ewaybillLineDetails` | **Ported**: 100-code-point truncation, HSN digits, UoM before `-` or `OTH`, rounded taxable amount, GST/cess rates and the all-zero GST fallback. Evidence `tests/tax-details.test.ts`. |
| `_prepare_ewaybill_tax_details_json_payload` | `258-286` | `prepareStockTaxDetailsJsonPayload` | **Ported**: item list and rounded totals. Odoo reads `cessNonAdvolValue` and `otherValue` from the outer details dict (`:276-281`), where those keys never exist; the port keeps that bug, so both are always 0. Evidence `tests/tax-details.test.ts`. |
| `_prepare_ewaybill_base_json_payload` (stock part) | `288-292` | `prepareBaseJsonPayloadForStock` | **Ported**: sub supply type '8' on a picking adds `subSupplyDesc` (null description kept as a null key). Evidence `tests/payload.test.ts`. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`l10n_in_ewaybill_ids`, `company_currency_id`, `ewaybill_price_unit`, `ewaybill_tax_ids`) | `13-29` | none | **Out of scope**: ORM fields and stores. |
| `_compute_l10n_in_ewaybill_price_unit` | `31-36` | `computeEwaybillPriceUnit` | **Ported** as the guard and the stored value; `_l10n_in_get_product_price_unit` (the UoM conversion, `l10n_in_stock`) is an input. Evidence `tests/stock-move.test.ts`. |
| `_compute_l10n_in_tax_ids` | `38-53` | `computeEwaybillTaxIds` | **Ported**: order taxes are kept unmapped and unfiltered; otherwise fiscal-position mapping (`mapTaxes` callback) then the company domain (`company_id in [company, False]`). `_l10n_in_get_product_tax` is an input. Evidence `tests/stock-move.test.ts`. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`l10n_in_ewaybill_ids`, `l10n_in_ewaybill_name`, feature flag) | `10-15` | none | **Out of scope**: ORM fields. |
| `_get_l10n_in_ewaybill_form_action` | `17-18` | none | **Out of scope**: XML-id lookup of an action. |
| `action_l10n_in_ewaybill_create` | `20-38` | `createEwaybillPlan`, `missingHsnProductNames` | **Ported** as the decision: HSN guard first, existing e-waybill second, then the type XML id (sales return for incoming, "others" otherwise). Creating the record and returning the action are out of scope. Evidence `tests/picking.test.ts`. |
| `action_open_l10n_in_ewaybill` | `40-44` | none | **Out of scope**: action dict for an existing e-waybill. |
| `_compute_l10n_in_ewaybill_details` | `46-56` | `pickingEwaybillName` | **Ported**: an Indian picking shows the number only for a challan or generated e-waybill. Evidence `tests/picking.test.ts`. |
| `_unlink_l10n_in_ewaybill_picking` | `58-65` | `pickingUnlinkError` | **Ported** as the guard and message; the unlink itself is out of scope. Evidence `tests/picking.test.ts`. |

### Data and presentation

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| E-waybill types | `data/ewaybill_type_data.xml` | `createEwaybillPlan` returns their XML ids | **Out of scope** for loading; only the two XML ids the action selects are represented as strings. |
| Views, report inherit, security, translations | `views/`, `report/`, `security/`, `i18n/` | none | **Out of scope**: UI, QWeb report, access rules and translation. |

### Helpers from `l10n_in` and the tax engine called by this addon

| Odoo 20 helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_in_extract_digits`, `_l10n_in_round_value` | `l10n_in/models/account_invoice.py:559-580` | `extractDigits`, `l10nInRoundValue` | **Ported** privately (`lib/values.ts`), because `addon-l10n-in` is not in this checkout. Rounding reuses `floatRound` and re-reads the fixed representation like `json_float_round`. |
| `account.tax.compute_all` | `account/models/account_tax.py:4872-4989` | `computeAll` in `@odoo/pkg-tax` | **Ported** by `pkg-tax`; this package calls it with the move price unit and quantity. Currency rounding defaults to 0.01, which is INR's rounding. |
| `account.fiscal.position._get_fiscal_position` | `account/models/partner.py:259-291` | callback input | **Gap**: not ported here; the caller supplies the result. |
| `_l10n_in_get_product_price_unit`, `_l10n_in_get_product_tax` | `l10n_in_stock/models/stock_move.py:8-23` | inputs | **Gap**: not ported here; the caller supplies the price unit and tax details. |
| `_l10n_in_get_invoice_partner`, `_get_l10n_in_dropship_dest_partner`, `_l10n_in_get_fiscal_position` | `l10n_in_stock/models/stock_picking.py:13-33` and the `l10n_in_*_stock` overrides | inputs and callbacks | **Gap**: not ported here; the caller supplies the resolved partners and fiscal position. |
| `stock.picking.state` selection labels | `stock/models/stock_picking.py:54-61` | `STOCK_PICKING_STATE_LABELS` | **Ported** as the label table. |

## Verified versus unknown

Verified by the package tests:

- Odoo's `test_ewaybill_stock` tax portion: 5 units at 500 with 5% IGST gives
  the item `product_a` (HSN 111111, UNT, taxable 2500, IGST rate 5), totals
  totalValue 2500, igstValue 125, totInvValue 2625 and the zero cess/other
  values.
- Odoo's `test_ewaybill_stock_price_include`: 5 units at 300 with an 18%
  price-included IGST gives taxable 1271.19, IGST 228.81 and total 1500.
- The seller/buyer mapping for incoming, outgoing (with and without an invoice
  partner) and dropship pickings; document details and company precedence;
  challan/pending display names; fiscal position decisions.
- HSN line checks, picking-state checks, and the reset/challan/print guards.
- `subSupplyDesc` for sub supply type 8; picking e-waybill name and unlink
  guard.

Unknown or not implemented:

- ORM fields, computes and stores, the create/write/unlink side effects, the
  action dicts and the XML data loading.
- The PDF challan/e-waybill rendering, attachments, the government HTTP API,
  security rules and translations.
- Odoo raises on unknown selection values and `int()` failures; the port
  falls back to the raw value and does not model those exceptions.
- Odoo's translation `_()` formatting with a False product or picking name
  would fail or print `False`; the port uses an empty string. The product
  names in the HSN error follow the input order, not the product recordset
  order.
- The base `l10n_in_ewaybill` branches for invoice documents are only kept where
  the stock override calls them (document details, company, incoming, state,
  reset); the invoice payload, partners and lines belong to that addon.
- `compute_all` currency rounding: the port relies on `pkg-tax`'s 0.01 default,
  correct for INR but not a general currency input.

Evidence: `odoo-old/addons/l10n_in_ewaybill_stock/` (`__manifest__.py`,
`models/`, `tests/test_ewaybill_stock.py`), `odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py`,
`odoo-old/addons/l10n_in_stock/models/`,
`odoo-old/addons/l10n_in/models/account_invoice.py`, and the tests under
`packages/addon-l10n-in-ewaybill-stock/tests/`.
