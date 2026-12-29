# Purchase requisition behavior

Pure `purchase.requisition`, `purchase.requisition.line`, the `purchase.order`
bridge and the `product.product` seller filter live in
`packages/addon-purchase-requisition/lib/` and are exported from
`@odoo/addon-purchase-requisition`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/purchase_requisition/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Scope

The agreement header and its lines, the purchase-order onchange bridge and the
supplier filter. Models, tables, controllers, views, reports, security, mail
and translations are out of scope. Storage-backed behavior is recorded as a
gap below or in its method row.

## Seams

- **`addon-purchase`** (`packages/addon-purchase`): the fiscal-position
  mapping of supplier taxes in the purchase line plan is
  `computePurchaseLineTaxIds` (its `_compute_tax_id` port over pkg-tax
  `mapTax`).
- **`addon-uom`** (`packages/addon-uom`): `_compute_quantity` and
  `_compute_price` are `computeQuantity` / `computePrice`; the 'Product Unit'
  precision is caller-resolved.
- **`pkg-tax`** (`packages/pkg-tax`): `OpaqueId` and the fiscal position
  input types.
- **`addon-product`** (`packages/addon-product`): the seller record
  (`_select_seller`) and supplier-info storage are not ported; the caller
  resolves the seller and writes the supplier info.

## `purchase.requisition` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and selection maps | `21-45` | `REQUISITION_TYPES`, `REQUISITION_STATES`, defaults, `REQUISITION_ACTION_STATES` in `lib/selections.ts` | **Partial, verified**: the type/state labels and defaults and the button target states. Evidence: `tests/requisition.test.ts`. The schema, tracking and related fields are not ported. |
| `_onchange_vendor` | `47-62` | none | **Out of scope**: an onchange warning dict; the open blanket order search is ORM and the title/message are translated UI strings. |
| `_compute_currency_id` | `64-70` | `computeRequisitionCurrencyId` | **Ported, verified** for a vendor purchase currency and the company fallback. Evidence: `tests/requisition.test.ts`. The partner property and company currency reads are caller inputs. |
| `_compute_orders_number` | `72-75` | `computeRequisitionOrderCount` | **Ported, verified** for zero and several purchase orders. Evidence: `tests/requisition.test.ts`. |
| `_check_dates` | `77-83` | `validateRequisitionDates` | **Ported, verified** for an inverted pair, several invalid agreements, equal dates and a missing side. Returns Odoo's ValidationError message instead of raising. Evidence: `tests/requisition.test.ts`. The ORM constraint trigger is not ported. |
| `create` | `85-95` | `selectRequisitionSequenceCode` | **Partial, verified**: the sequence code choice per agreement type. Evidence: `tests/requisition.test.ts`. Gap: the `ir.sequence.with_company(...).next_by_code(...)` call and the name write. |
| `write` | `97-111` | `planRequisitionRename` | **Partial, verified**: the rename filter, the non-draft UserError, the template date reset and the sequence code. Evidence: `tests/requisition.test.ts`. Gaps: the write itself and the name assignment. |
| `unlink` | `113-116` | none | **Out of scope**: unlinks the lines, then the agreement. |
| `action_cancel` | `118-127` | `filterCancellablePurchaseOrders`, `shouldUnlinkRequisitionSupplierInfo` | **Partial, verified**: the draft-only cancellation filter. Evidence: `tests/requisition.test.ts`. Gaps: `button_cancel`, the message post and the state write. |
| `action_confirm` | `129-139` | `validateBlanketOrderConfirmation`, `shouldCreateSupplierInfo` | **Partial, verified**: the price-then-quantity checks, their order and display-line skipping. Evidence: `tests/requisition.test.ts`, `tests/requisition-line.test.ts`. Gaps: the supplier-info create values and the state write. |
| `action_draft` | `141-143` | `computeRequisitionState` | **Out of scope**: `ensure_one` and the state assignment; the target state is in `REQUISITION_ACTION_STATES`. |
| `action_done` | `145-155` | `findBlockingPurchaseOrders`, `shouldUnlinkRequisitionSupplierInfo` | **Partial, verified**: draft/sent/to-approve orders block closing. Evidence: `tests/requisition.test.ts`. Gaps: the supplier-info unlink and the state write. |
| `_unlink_if_draft_or_cancel` | `157-160` | `isRequisitionDeletable` | **Ported, verified** for draft, cancelled, confirmed and closed. Evidence: `tests/requisition.test.ts`. The ondelete trigger is ORM. |

## `purchase.requisition.line` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and selection maps | `166-196` | `REQUISITION_LINE_DISPLAY_TYPES`, `DEFAULT_REQUISITION_LINE_SEQUENCE` in `lib/selections.ts` | **Partial, verified**: the display type labels and the default sequence. Evidence: `tests/requisition.test.ts` (line display values). The schema and `_order` are not ported. |
| `_check_line_type` | `198-204` | `validateRequisitionLineType`, `getRequisitionLineTypeErrorMessage` | **Ported, verified** for a section with a product, a product line without one and both valid shapes. Evidence: `tests/requisition-line.test.ts`. The constraint trigger is ORM. |
| `_compute_price_subtotal` | `206-209` | `computeRequisitionLinePriceSubtotal` | **Ported, verified** for a display line (zero) and a product line. Evidence: `tests/requisition-line.test.ts`. |
| `_compute_parent_id` | `211-230` | `computeRequisitionLineParentIds` | **Ported, verified** for sequence order, independent input order, section reset, note inheritance and a line without agreement. Evidence: `tests/requisition-line.test.ts`. Odoo assigns only `self`; the port returns every line's parent, which is the same per line. |
| `_compute_ordered_qty` | `232-250` | `computeRequisitionOrderedQuantities` | **Ported, verified** for Odoo's same-product case, per-agreement counting, UoM conversion and rounding, confirmed-only orders, display lines and another product. Evidence: `tests/ordered-qty.test.ts`, after `test_purchase_requisition_with_same_product` (`tests/test_purchase_requisition.py:252-269`). The ORM reads are caller inputs. |
| `_compute_uom_id` | `252-255` | none | **Out of scope**: copies the product unit. |
| `_compute_price_unit` | `257-268` | `computeRequisitionLinePriceUnit` | **Partial, verified**: the skip branches, the seller price converted to the line unit and the standard-price fallback. Evidence: `tests/line-price-unit.test.ts`, after `test_09_purchase_template` (`:162-196`) and `test_purchase_template_vendor_pricelist_uom` (`:222-250`). Gap: `_select_seller` (addon-product). |
| `create` | `270-288` | `getRequisitionDisplayLineValues`, `isBlanketOrderLinePriceValid`, `shouldCreateSupplierInfo` | **Partial, verified**: the display-line values, the confirmed-blanket price guard and the supplier-info creation guard. Evidence: `tests/requisition-line.test.ts`. Gaps: the supplier-info search, the creates and the line values. |
| `write` | `290-312` | `canChangeRequisitionLineType`, `isBlanketOrderLinePriceValid` | **Partial, verified**: type immutability and the price guard on one line. Evidence: `tests/requisition-line.test.ts`. Gaps: the supplier-info product/unit/price writes. |
| `_get_display_line_vals` | `314-321` | `getRequisitionDisplayLineValues` | **Ported, verified**. Evidence: `tests/requisition-line.test.ts`. |
| `unlink` | `323-326` | `shouldUnlinkRequisitionSupplierInfo` | **Partial, verified**: the agreement state decision. Evidence: `tests/requisition-line.test.ts`. The unlink is the caller's. |
| `_create_supplier_info` | `328-341` | `shouldCreateSupplierInfo` | **Partial, verified**: the display/type/vendor guard. Evidence: `tests/requisition-line.test.ts`. Gap: the create values (a direct field copy) and the create. |
| `_get_section_totals` | `343-347` | `computeRequisitionSectionTotals` | **Ported, verified** for direct and subsection children through a field accessor. Evidence: `tests/requisition-line.test.ts`. |
| `_get_section_lines` | `349-351` | `getRequisitionSectionLines` | **Ported, verified**. Evidence: `tests/requisition-line.test.ts`. |
| `_is_line_in_section` | `353-363` | `isRequisitionLineInSection` | **Ported, verified** for a direct child, a subsection child, a non-section node, a non-subsection parent and no parent. Evidence: `tests/requisition-line.test.ts`. |
| `_prepare_purchase_order_line` | `365-388` | `prepareRequisitionPurchaseOrderLine` | **Partial, verified**: the display branch and the product branch with the variant description. Evidence: `tests/requisition-line.test.ts`. Gap: `date_planned` is a caller input; the max with the start date is `computeRequisitionPurchaseDateOrder`. |

## `purchase.order` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `9-11` | none | **Out of scope**: `requisition_id` and the related `requisition_type` schema. |
| `_onchange_requisition_id` | `13-73` | `appendRequisitionOrigin`, `computeRequisitionPurchaseDateOrder`, `shouldCreateRequisitionPurchaseOrderLines`, `computeRequisitionProductName`, `computeRequisitionPurchaseLineProductQty`, `planRequisitionPurchaseOrderLines` | **Partial, verified**: the origin segment append, the order date max, draft-only line creation, the product name with purchase description, the template quantity and the planned line values with fiscal-position tax mapping. Evidence: `tests/purchase-order.test.ts`, after `test_03_blanket_order_rfq` (`:76-105`), `test_09_purchase_template` (`:162-196`) and `test_purchase_order_taxes_from_purchase_agreement_in_child_company` (`:270-304`). Gaps: the partner/fiscal position/payment term/company/currency assignments and the fiscal position resolution; the translated product description. |
| `create` | `75-85` | none | **Out of scope**: mail origin link. |
| `write` | `87-96` | none | **Out of scope**: mail origin link. |
| `_prepare_grouped_data` | `98-101` | `appendRequisitionGroupedMatchField` | **Ported, verified** for a filled and an empty agreement id. Evidence: `tests/purchase-order.test.ts`. |

## `purchase.order.line` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_price_unit_and_date_planned_and_name` | `106-130` | `selectRequisitionLineForPurchaseLine`, `computeRequisitionPurchaseLinePriceUnit`, `computeRequisitionPurchaseLineName` | **Partial, verified**: the display/absent-product guard, exact-unit-then-last-product matching, the UoM price conversion and the variant name. Evidence: `tests/purchase-order-line.test.ts`. Gaps: `date_planned` and the translated purchase description with the seller context; the base compute for non-agreement lines stays with the caller (`addon-purchase` `computePurchaseLinePriceUnit`). |

## `product.product` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_sellers` | `17-22` | `filterSellersForRequisition` | **Ported, verified** for no order context, a requisition and an empty requisition. Evidence: `tests/product.test.ts`. The seller records are caller inputs. |

## Gaps

- **Storage**: every model, table, field, view, report, access rule and mail
  thread of the addon is unported; the ledger records only pure behavior.
- **Seller selection**: `_select_seller` (vendor pricelist, quantity, date,
  unit) is an `addon-product` gap. The line price unit takes the seller as an
  input, and the purchase line match takes the requisition lines as inputs.
- **Sequences**: `ir.sequence` numbering for blanket orders and purchase
  templates is the caller's; only the code choice and rename plan are ported.
- **Supplier info**: the search, create, update and unlink of
  `product.supplierinfo` are storage writes; only their guards and state
  decisions are ported.
- **Dates**: `fields.Datetime.now()` is an input; the planned-date max is
  ported as a string comparison over ISO values.
- **Translations**: all messages are the English source strings; `_` and
  `get_lang` are not ported.
- **ORM**: compute/store/depends wiring, onchange dispatch, constraints,
  ondelete triggers, message posts and button actions are not ported.

## Intentional differences

- Odoo's `False` is `null` (display values, missing dates, no seller).
- A compute's `continue` is `null` (`computeRequisitionLinePriceUnit`).
- Record ids are opaque `number | string`; a unit of measure is
  `addon-uom`'s `{ id, factor }`.
- Dates are ISO strings compared lexicographically, as Odoo Date/Datetime
  values compare.
- The ports return values and never raise or write: the caller raises the
  exported message and performs the DML.
- The parent compute assigns every line (Odoo assigns only the lines in
  `self`); per line the outcome is identical.

## Verified versus unknown

**Verified** by `packages/addon-purchase-requisition/tests/` (84 tests, 132
expects across 7 files): requisition currency, order count, date validation,
sequence code, rename plan, deletability, blanket confirmation checks,
cancellable and blocking purchase orders and the action state map; line type
validation, subtotal, parent nesting, section membership and totals, display
values, type immutability, blanket price guard, supplier-info guards and
purchase line values; ordered quantities with UoM conversion, rounding and the
first-line-per-product rule; line price unit skip branches, seller conversion
and standard price; origin append, order and line planned dates, draft-only
line creation, product name and quantity, grouped match field and the planned
purchase lines with tax mapping; the purchase line agreement match, price
conversion and variant name; seller filtering by agreement.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, context
values, the `ir.sequence` machinery, the seller selection and vendor pricelist
engine, supplier-info storage, mail messages, translations, and the values in
an installed database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/purchase_requisition/models/purchase_requisition.py`,
`odoo-old/addons/purchase_requisition/models/purchase.py`,
`odoo-old/addons/purchase_requisition/models/product.py`,
`odoo-old/addons/purchase_requisition/tests/test_purchase_requisition.py`,
and the tests under `packages/addon-purchase-requisition/tests/`.
