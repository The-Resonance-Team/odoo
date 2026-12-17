# Sale purchase behavior

Pure `sale_purchase` behavior lives in `packages/addon-sale-purchase/lib/` and is
exported from `@odoo/addon-sale-purchase`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_purchase/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

The sale-side bridge to purchase: subcontracting service tracking on
`product.template`, the generated `purchase.order` and `purchase.order.line`
values and decisions, and the cancellation activities in both directions. The
UoM arithmetic is `@odoo/addon-uom`'s `computeQuantity`/`floatCompare`, and the
supplier tax mapping is `@odoo/addon-purchase`'s `computePurchaseLineTaxIds`
(its `_compute_tax_id` port, with `pkg-tax`'s `mapTax`). Views, data, report
SQL, controllers, wizards and ORM/DML are out of scope.

## product_template.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Purchasable flag | `_compute_purchase_ok` (`:15-18`) | `computePurchaseOk` in `lib/product-template.ts` | **Ported**: a subcontracting service is always purchasable. Evidence: `tests/product-template.test.ts`, 2 tests. |
| Service tracking | `_compute_service_tracking` (`:20-23`) | `computeServiceTracking` in `lib/product-template.ts` | **Ported**: subcontracting is reset to `no` when not purchasable or reinvoiced. Evidence: `tests/product-template.test.ts`, 4 tests. |
| Saleable tracking types | `_get_saleable_tracking_types` (`:25-27`) | `getSaleableTrackingTypes` in `lib/product-template.ts` | **Ported**: appends `subcontract`. Evidence: `tests/product-template.test.ts`, 1 test. |
| Vendor check on create/write | `create` (`:29-34`), `write` (`:36-40`) | `checkVendorForSubcontract` in `lib/product-template.ts` | **Partial**: the validation decision and message are ported. **Out of scope**: the create/write and the seller search. Evidence: `tests/product-template.test.ts`, 2 tests, after `test_no_supplier` (`tests/test_sale_purchase.py:129-135`). |
| Copy values | `copy_data` (`:42-48`) | `computeCopiedServiceTracking` in `lib/product-template.ts` | **Ported**: a copied subcontracting service without vendors is not subcontracted. Evidence: `tests/product-template.test.ts`, 3 tests, after `test_copy_service_tracking_subcontract` (`tests/test_sale_purchase.py:137-141`). |
| Tooltip | `_prepare_service_tracking_tooltip` (`:50-53`) | none | **Out of scope**: a translated UI tooltip. |
| Vendor validation | `_check_vendor_for_service_tracking_subcontract` (`:55-57`) | `checkVendorForSubcontract` in `lib/product-template.ts` | **Ported**: the message is returned, the caller raises. Evidence: the same 2 tests as the vendor check above. |

## purchase_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Sale order count | `_compute_sale_order_count` (`:20-23`), `_get_sale_orders` (`:60-61`) | `computeSaleOrderCount` in `lib/purchase-order.ts` | **Ported**: distinct sale orders behind the lines and the boolean flag. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| Destination address | `_compute_dest_address_id` (`:26-33`), `_should_set_dest_address` (`:84-86`) | `computeDestAddressId`, `shouldSetDestAddress` in `lib/purchase-order.ts` | **Ported**: a set destination is replaced by the single shared shipping partner. Evidence: `tests/purchase-order.test.ts`, 4 tests. |
| Sale orders action | `action_view_sale_orders` (`:35-53`) | `planSaleOrdersAction` in `lib/purchase-order.ts` | **Ported** for the action dictionary: one order opens the form, several the filtered list. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| Cancel activity | `_activity_cancel_on_sale` (`:63-82`) | `groupPurchaseLinesBySaleOrder`, `computeSaleActivityUserId` in `lib/purchase-order.ts` | **Partial**: the grouping of purchase lines per sale order and the activity user (responsible or current user) are ported. **Out of scope**: the activity schedule and mail view rendering. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| Cancellation hook | `button_cancel` (`:55-58`) | none | **Out of scope**: calls the activity helper after the state change. |
| Purchase line relation fields | `sale_order_id`, `sale_line_id` (`:89-93`) | none | **Out of scope**: schema. |

## sale_order_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Create | `create` (`:42-49`) | none | **Out of scope**: an ORM create; its generation is ported as `planPurchaseServiceGeneration` and the state/expense filter is a one-line lambda. |
| Purchase line count | `_compute_purchase_count` (`:19-23`) | none | **Out of scope**: an ORM `_read_group`; the id-to-count mapping is trivial. |
| Quantity onchange warning | `_onchange_service_product_uom_qty` (`:26-36`) | `computePurchaseServiceWarning` in `lib/purchase-service.ts` | **Ported**: a decreased quantity on a confirmed subcontracting service line warns unless already delivered above it. The English strings are exported. Evidence: `tests/purchase-service.test.ts`, 4 tests. |
| Quantity write classification | `write` (`:51-69`) | `classifyQuantityChanges` in `lib/purchase-service.ts` | **Partial**: the increased/decreased line maps (subcontracting service with purchase lines, `floatCompare` at Product Unit precision) are ported. **Out of scope**: the write and the activity calls. Evidence: `tests/purchase-service.test.ts`, 2 tests. |
| Decrease activities | `_purchase_decrease_ordered_qty` (`:75-97`) | none | **Out of scope**: activities and mail rendering. |
| Increase handling | `_purchase_increase_ordered_qty` (`:99-112`) | `classifyPurchaseQuantityIncrease` in `lib/purchase-service.ts` | **Ported** for the decision: a draft/sent/to-approve line is updated in its UoM, a confirmed/cancelled one creates a line for the difference, any other state does nothing. The writes and searches are the caller's. Evidence: `tests/purchase-service.test.ts`, 3 tests, after `test_purchase_service_qty_increase_with_uom_conversion` (`tests/test_sale_purchase.py:498-...`). |
| Purchase order date | `_purchase_get_date_order` (`:114-117`) | `computePurchaseDateOrder` in `lib/purchase-line.ts` | **Ported**: commitment date or now, minus the supplier delay (truncated). Naive datetimes are treated as UTC. Evidence: `tests/purchase-line.test.ts`, 2 tests. |
| Company accessor | `_purchase_service_get_company` (`:119-120`) | none | **Out of scope**: returns `company_id`. |
| Purchase order values | `_purchase_service_prepare_order_values` (`:122-141`) | none | **Out of scope**: record values, fiscal position and currency searches. |
| Price unit and taxes | `_purchase_service_get_price_unit_and_taxes` (`:143-156`) | `computePurchaseServicePriceAndTaxes` in `lib/purchase-line.ts` | **Ported** for the price decision (no seller gives 0, otherwise the tax-included fix then the currency conversion when currencies differ) and the tax mapping. Gaps: the tax-included fix and the currency conversion are callbacks; the company-filtered supplier taxes are caller inputs. Evidence: `tests/purchase-line.test.ts`, 4 tests. |
| Product description | `_purchase_service_get_product_description` (`:158-164`) | `computePurchaseLineDescription` in `lib/purchase-line.ts` | **Partial**: the concatenation of the purchase description and the variant description is ported. **Out of scope**: the translated purchase description (`get_lang`). Evidence: `tests/purchase-line.test.ts`, 2 tests. |
| Purchase line values | `_purchase_service_prepare_line_values` (`:166-212`) | `computePurchaseLineQuantity`, `computePurchaseLineDatePlanned`, `computePurchaseLineDescription` in `lib/purchase-line.ts` | **Partial**: the quantity conversions (sale UoM to product UoM, then to seller UoM), the planned date and the description are ported. **Out of scope**: the seller search and the remaining record values. Evidence: `tests/purchase-line.test.ts`, 3 quantity tests after `test_uom_conversion` (`tests/test_sale_purchase.py:118-127`). |
| Supplier match error | `_purchase_service_match_supplier` (`:214-219`) | `computePurchaseServiceMatchError` in `lib/purchase-service.ts` | **Ported**: the user error message when no seller matches. The caller raises. Evidence: `tests/purchase-service.test.ts`, 2 tests, after `test_no_supplier`. |
| Purchase order line domain | `_get_additional_domain_for_purchase_order_line` (`:221-222`) | none | **Out of scope**: a search domain. |
| Purchase order match | `_purchase_service_match_purchase_order` (`:224-236`) | none | **Out of scope**: an ORM search. |
| Create purchase order | `_create_purchase_order` (`:238-240`) | none | **Out of scope**: a create. |
| Match or create | `_match_or_create_purchase_order` (`:242-246`) | none | **Out of scope**: search then create. |
| Purchase partner | `_retrieve_purchase_partner` (`:248-252`) | none | **Out of scope**: returns False, an override hook. |
| Purchase creation | `_purchase_service_create` (`:254-285`) | `computePurchaseOrderOrigin` in `lib/purchase-service.ts` | **Partial**: appending the sale order name to the purchase origin is ported. **Out of scope**: the create, the supplier map and the line creates. Evidence: `tests/purchase-service.test.ts`, 2 tests. |
| Generation plan | `_purchase_service_generation` (`:287-298`) | `planPurchaseServiceGeneration` in `lib/purchase-service.ts` | **Ported**: a subcontracting line without purchase lines generates. Evidence: `tests/purchase-service.test.ts`, 1 test, after `test_reconfirm_sale_order` (`tests/test_sale_purchase.py:143-189`). |

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Purchase order count | `_compute_purchase_order_count` (`:15-18`), `_get_purchase_orders` (`:54-55`) | `computePurchaseOrderCount` in `lib/sale-order.ts` | **Ported**: distinct purchase orders behind the sale lines. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| Confirm hook | `_action_confirm` (`:20-24`) | none | **Out of scope**: calls the generation plan. |
| Cancel hook | `_action_cancel` (`:26-32`) | none | **Out of scope**: activities. |
| Purchase orders action | `action_view_purchase_orders` (`:34-52`) | `planPurchaseOrdersAction` in `lib/sale-order.ts` | **Ported** for the action dictionary: one order opens the form, several the filtered list. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| Cancel activity | `_activity_cancel_on_purchase` (`:57-79`) | `matchesCancelActivityPurchaseLine`, `groupSaleLinesByPurchaseOrder`, `computePurchaseActivityUserId` in `lib/sale-order.ts` | **Partial**: the line domain predicate, the sale-line grouping per purchase order and the activity user are ported. **Out of scope**: the search and activity schedule. Evidence: `tests/sale-order.test.ts`, 6 tests. |

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source.
- The seller record (`_select_seller`) is an `addon-product` gap: the seller
  price, currency, UoM, delay and discount are caller inputs.
- The tax-included price fix and the currency conversion are callbacks
  (account/product ORM logic not ported).
- The translated purchase description needs `get_lang`; the port uses the
  given description.
- The purchase order matching, origin accumulation on concurrent creates, and
  activity scheduling are ORM behavior: their results are caller inputs.
- Translations are not ported: all strings are English.
- `fields.Datetime` is naive UTC in Odoo; the date helper parses the string as
  UTC and returns Odoo's datetime format.

## Intentional differences

- Odoo's empty recordset and `False` are `null`; record ids are `bigint`.
- The action dictionaries omit the ORM-only keys (context, views) and keep the
  pure branch shape.
- The recordset unions are modelled as ordered distinct id lists.
- The ports return new objects and never mutate their inputs.
