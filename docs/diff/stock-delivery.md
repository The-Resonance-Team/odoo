# Stock delivery

## Scope

Odoo 20 `stock_delivery` (Delivery - Stock) bridges stock transfers with delivery carriers: packages and commodities for the provider API, carrier propagation, shipping weights, labels and the pay-on-delivery notice. Its model code is in `addons/stock_delivery/models/`, the wizards in `addons/stock_delivery/wizard/` and one dialog patch in `addons/stock_delivery/static/src/return_order_dialog/`.

This slice adds `packages/addon-stock-delivery`, a deep module with one root entry point, `index.ts`, and `lib/` private. It sits in tier 2 of `.dependency-cruiser.cjs`, above `addon-uom` (tier 1): it imports `@odoo/addon-uom` for `floatRound` in the commodity quantity rounding. The Odoo manifest also depends on `printer`, `sale_stock` and `delivery`; those results are plain values here, so the tier order, not an import, represents them. Tests import the package through its root entry only.

Out of scope: views, report templates, data, i18n, security, assets, the carrier provider APIs (UPS, DHL, ...), printers, and every ORM write, create hook, chatter post, activity and window action. Pure functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee` (`addons/stock_delivery/` unless stated otherwise). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-stock-delivery` and unit-tested; it does not mean the ORM wiring or DML around it is ported. "Ported, verified" means a test in `packages/addon-stock-delivery/tests/` asserts the behavior; it does not verify the ORM integration. "Gap" is behavior the port does not reproduce.

## Method mapping

### Module hook (`__init__.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_auto_install_sale_app` | 7-16 | none | **Out of scope**: a post-init hook that installs `sale_management` when `website_sale` is uninstalled. It is module installation, not a pure decision. |

### Delivery request objects (`models/delivery_request_objects.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DeliveryPackage.__init__` | 3-22 | `buildDeliveryPackage` | **Ported, verified**: order/picking ids, company resolution (`order and order.company_id or picking and picking.company_id`), dimensions from the package type, shipper code, empty commodities and the defaults. Evidence: `tests/delivery-request.test.ts`, 5 tests. |
| `DeliveryCommodity.__init__` | 24-31 | `buildDeliveryCommodity` | **Ported, verified**: `real_qty = unrounded_quantity or amount`. Evidence: `tests/delivery-request.test.ts`, 2 tests. |

### Delivery carrier (`models/delivery_carrier.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `invoice_policy` selection add | 19-25 | none | **Out of scope**: schema. The `real` value is handled by `planDeliveryLineCreate`, `planAddDeliveryCostToSo` and `computeInvoicingMessage`. |
| `route_ids` field | 27-32 | none | **Out of scope**: schema. `resolveProcurementRoutes` takes the carrier routes as ids. |
| `send_shipping` | 35-52 | `resolveCarrierMethod` | **Ported** for the provider dispatch (`<delivery_type>_send_shipping` only when the method exists). **Gap**: the provider API calls. Evidence: `tests/delivery-carrier-methods.test.ts`, 2 tests. |
| `get_return_label` | 54-62 | none | **Out of scope**: provider API and attachment token generation. `can_generate_return` is an input of `computeIsReturnPicking`. |
| `get_return_label_prefix` | 64-65 | `getReturnLabelPrefix` | **Ported, verified**: `LabelReturn-<delivery_type>`. Evidence: `tests/delivery-carrier-methods.test.ts`, 1 test. |
| `_get_delivery_label_prefix` | 67-68 | `getDeliveryLabelPrefix` | **Ported, verified**: `LabelShipping-<delivery_type>`. Evidence: the same test. |
| `_get_delivery_doc_prefix` | 70-71 | `getDeliveryDocPrefix` | **Ported, verified**: `ShippingDoc-<delivery_type>`. Evidence: the same test. |
| `get_tracking_link` | 73-83 | `resolveCarrierMethod`, `computeFixedTrackingLink` | **Ported** for the dispatch and the generic fixed/rule link (`<shipmenttrackingnumber>` replaced everywhere, unset without a URL or reference). **Gap**: provider links. Evidence: `tests/delivery-carrier-methods.test.ts`, 2 tests. |
| `cancel_shipment` | 85-92 | `resolveCarrierMethod` | **Ported** for the dispatch. **Gap**: provider cancellation. Evidence as `send_shipping`. |
| `_get_default_custom_package_code` | 94-106 | `resolveCarrierMethod`, `computeShipperPackageCode` | **Ported** for the dispatch and the onchange result. **Gap**: the provider prefix methods. Evidence: `tests/stock-package-type.test.ts`, 2 tests. |
| `_get_packages_from_order` | 108-146 | `planPackagesFromOrder`, `computePackageWeights` | **Ported, verified**: total weight (estimated plus base, context override), zero-weight error, package split with the zero-max fallback, uniform cost split and commodity value/quantity split. **Gap**: order line UoM conversion and currency conversion (caller inputs). Evidence: `tests/delivery-carrier.test.ts`, 8 tests. |
| `_get_packages_from_picking` | 148-205 | `planPackagesFromPicking` | **Ported, verified**: return picking single package, package shipping weight or weight, bulk content package, zero-weight error. **Gap**: result package grouping, quant cost and package weight recursion (caller inputs). Evidence: `tests/delivery-carrier.test.ts`, 4 tests. |
| `_get_commodities_from_order` | 207-222 | `computeCommodityQuantity`, `computeCommodityFromLine` | **Ported, verified**: the `max(1, float_round(quantity, 0))` rounding and unrounded real quantity. **Gap**: UoM conversion and the origin country fallback (caller inputs). Evidence: `tests/delivery-carrier.test.ts` and `tests/delivery-carrier-methods.test.ts`, 4 tests. |
| `_get_commodities_from_stock_move_lines` | 224-239 | `computeCommodityQuantity`, `computeCommodityUnitPrice`, `computeCommodityFromLine` | **Ported, verified**: grouping result quantity rounding and `unit_price = sum(sale_price) / rounded_qty`. **Gap**: move line grouping, UoM conversion, sale price compute and country fallback. Evidence: `tests/delivery-carrier-methods.test.ts`, 3 tests. |
| `_product_price_to_company_currency` | 241-242 | `computeProductCost` | **Ported**: `quantity * standard_price`. **Gap**: the currency conversion to the company currency. Evidence: `tests/delivery-carrier-methods.test.ts`, 1 test. |
| `fixed_send_shipping` | 248-253 | `buildFixedShippingResults` | **Ported, verified**: one result per picking with the fixed price and no tracking number. Evidence: `tests/delivery-carrier-methods.test.ts`, 1 test. |
| `fixed_get_tracking_link` | 255-258 | `computeFixedTrackingLink` | **Ported, verified**. Evidence: `tests/delivery-carrier-methods.test.ts`, 2 tests. |
| `fixed_cancel_shipment` | 260-262 | none | **Out of scope**: raises `NotImplementedError`. |
| `base_on_rule_send_shipping` | 267-275 | `planBaseOnRuleShipping` | **Ported, verified**: no matching rule is an error, the sale price is used and zero without a sale order. **Gap**: `_match_address` and `_get_price_available` (delivery). Evidence: `tests/delivery-carrier-methods.test.ts`, 2 tests. |
| `base_on_rule_get_tracking_link` | 277-280 | `computeFixedTrackingLink` | **Ported, verified**: the same generic link as fixed. Evidence: the fixed link tests. |
| `base_on_rule_cancel_shipment` | 282-284 | none | **Out of scope**: raises `NotImplementedError`. |

### Report actions (`models/ir_actions_report.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_print_jobs` | 16-42 | `planPrintJobs` | **Ported, verified**: only the two shipping reports, only with a ZPL or ePOS printer, images to ePOS and `.zpl` names to ZPL (case-insensitive). **Gap**: base64 encoding the attachment data and the super jobs. Evidence: `tests/ir-actions-report.test.ts`, 5 tests. |
| `get_reports_from_chatter` | 44-57 | `buildChatterAttachmentDomain` | **Ported, verified**: the picking domain narrowed by `Label%` or `ShippingDoc%`. **Gap**: the attachment search and its id-desc order. Evidence: `tests/ir-actions-report.test.ts`, 3 tests. |
| `_render_qweb_pdf` | 59-85 | `planRenderQwebPdf` | **Ported, verified**: no attachment, no printer and a non-PDF first attachment are errors, a PDF is downloaded, other reports use the super rendering. **Gap**: the actual PDF rendering and download response. Evidence: `tests/ir-actions-report.test.ts`, 3 tests. |

### Products and partner (`models/product_product.py`, `models/product_template.py`, `models/res_partner.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `product.product.hs_code` | 7-10 | none | **Out of scope**: schema; `computeVariantHsCode` and `addHsCodeToLabelValues` read it as an input. |
| `product.product.country_of_origin` | 12-17 | none | **Out of scope**: schema. |
| `product.template.hs_code` | 10-13 | none | **Out of scope**: schema. |
| `_compute_variant_hs_code` | 22-27 | `computeVariantHsCode` | **Ported, verified**: mirrored with one variant, unset otherwise. Evidence: `tests/product.test.ts`, 2 tests. |
| `_inverse_variant_hs_code` | 29-30 | none | **Out of scope**: the ORM write through `_set_product_variant_field`. |
| `product.template.country_of_origin` | 15-20 | none | **Out of scope**: schema. |
| `_compute_country_of_origin` | 32-37 | `computeVariantCountryOfOrigin` | **Ported, verified**. Evidence: `tests/product.test.ts`, 2 tests. |
| `_inverse_variant_country_of_origin` | 39-40 | none | **Out of scope**: the ORM write. |
| `res.partner.pickup_location_data` | 9-14 | none | **Out of scope**: schema. |

### Sale order (`models/sale_order.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_show_ship_button` | 9-10 | `computeShowShipButton` | **Ported, verified**: always False, stock's smart button replaces delivery's. Evidence: `tests/sale-order.test.ts`, 1 test. |
| `set_delivery_line` | 12-22 | `planSetDeliveryLineCarrier` | **Ported, verified**: on a confirmed order, the carrier goes to pickings neither done nor cancelled and not returns. **Gap**: the write. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| `_create_delivery_line` | 24-41 | `planDeliveryLineCreate` | **Ported, verified**: a real-cost carrier creates the line at price zero with the estimated cost. **Gap**: the super line creation, currency formatting and translated name. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| `_prepare_procurement_values` | 46-50 | `resolveProcurementRoutes` | **Ported, verified**: the line routes win, the carrier routes fill in. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| `_get_protected_fields` | 52-57 | `filterProtectedFields` | **Ported, verified**: with `allow_delivery_cost_update` on delivery lines only, price and name are freed. Evidence: `tests/sale-order.test.ts`, 2 tests. |

### Stock move (`models/stock_move.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock.route.shipping_selectable` | 11 | none | **Out of scope**: schema. |
| `stock.move.weight` field | 17-28 | none | **Out of scope**: stored column and its SQL init; the compute is ported. |
| `_cal_move_weight` | 30-35 | `computeMoveWeight` | **Ported, verified**: positive product weight times quantity, else zero. The Odoo test asserts 2.0 for 2 units of a 1 kg product. Evidence: `tests/stock-move.test.ts`, 2 tests. |
| `_get_new_picking_values` | 37-51 | `planNewPickingCarrierValues` | **Ported, verified**: no propagating rule keeps the super values, the single sale carrier is overridden by the single previous picking carrier, the first tracking reference is copied. Evidence: `tests/stock-move.test.ts`, 5 tests. |
| `_key_assign_picking` | 53-55 | `computeAssignPickingKeys` | **Ported, verified**: the sale order carrier joins the key. Evidence: `tests/stock-move.test.ts`, 1 test. |
| `_prepare_return_data` | 57-69 | `planReturnShippingLabel` | **Ported, verified**: the first return label's content URL with its access token. **Gap**: the super return data. Evidence: `tests/stock-move.test.ts`, 3 tests. |
| `stock.move.line.sale_price` field and `_compute_sale_price` | 74, 78-95 | `planMoveLineSalePrice` | **Ported, verified**: the sale line branch for the same product, else list price times quantity in the product UoM. **Gap**: the tax computation of the sale line branch (`_prepare_base_line_for_taxes_computation`, `_add_tax_details_in_base_line`), which belongs to `addon-account`; UoM conversion is the caller's. Evidence: `tests/stock-move-line.test.ts`, 2 tests. |
| `_get_aggregated_product_quantities` | 97-109 | `enrichAggregatedLinesWithHsCode` | **Ported, verified**: every aggregated line gains its product HS code. Evidence: `tests/stock-move-line.test.ts`, 1 test. |
| `_pre_put_in_pack_hook` (move line) | 111-117 | `planPutInPackContext` | **Ported, verified**: the context gains the packing carrier type unless the package wizard calls it or no line has a carrier. Evidence: `tests/stock-move-line.test.ts`, 3 tests. |
| `_post_put_in_pack_hook` (move line) | 119-125 | `computePackShippingWeight` | **Ported, verified**: the context weight wins, else a carrier picking uses the package weight, else nothing. **Gap**: stock's package weight recursion (`package._get_weight`), a caller input. Evidence: `tests/stock-move-line.test.ts`, 3 tests. |
| `_get_package_carrier_type_for_pack` | 127-139 | `resolvePackageCarrierType` | **Ported, verified**: several carriers or a carrierless line is an error, fixed and rule-based map to `none`, others keep their delivery type. Evidence: `tests/stock-move-line.test.ts`, 3 tests. |
| `_should_set_package` | 141-144 | `shouldSetPackage` | **Ported, verified**. Evidence: `tests/stock-move-line.test.ts`, 1 test. |
| `_get_potential_existing_waves_extra_domain` | 146-153 | `buildWaveCarrierDomain` | **Ported, verified**: the wave picking carriers plus `False` for a carrierless line. Evidence: `tests/stock-move-line.test.ts`, 2 tests. |
| `_is_potential_existing_wave_extra` | 155-160 | `checkExistingWaveCarrier`, `recordsetsEqual` | **Ported, verified**: Odoo recordset equality is set equality. Evidence: `tests/stock-move-line.test.ts`, 3 tests. |
| `_is_new_potential_line_extra` | 162-167 | `checkNewPotentialLineCarrier` | **Ported, verified**. Evidence: `tests/stock-move-line.test.ts`, 1 test. |

### Stock package and package type (`models/stock_package.py`, `models/stock_package_type.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock.package._compute_weight` | 9-13 | none | **Gap**: it delegates to stock's recursive `_get_weight` (nested packages, quants, contents), which is not ported in `addon-stock`. The multi-level package weight test remains an integration concern. |
| `_get_default_weight_uom`, `_compute_weight_uom_name` | 15-20 | none | **Out of scope**: `product.template._get_weight_uom_name_from_ir_config_parameter`; labels are caller inputs. |
| `_compute_weight_is_kg` | 22-28 | `computeWeightIsKg`, `computeWeightUomRounding` | **Ported, verified**: the weight UoM equals the kg UoM, and the rounding is `10 ** -digits` from the Product Unit precision. Evidence: `tests/stock-package.test.ts`, 2 tests. |
| package weight fields | 30-34 | none | **Out of scope**: schema and related fields. |
| `_pre_put_in_pack_hook` (package) | 36-46 | `selectPackageMoveLineIndices` | **Ported, verified**: only move lines with a carrier, narrowed to the picking in context. **Gap**: the carrier type resolution for the selected lines and the context write (the resolution is `resolvePackageCarrierType`). Evidence: `tests/stock-package.test.ts`, 2 tests. |
| `_post_put_in_pack_hook` (package) | 48-53 | `computePostPutInPackShippingWeight` | **Ported, verified**: a truthy context weight is the package shipping weight. Evidence: `tests/stock-package.test.ts`, 1 test. |
| `stock.package.type.shipper_package_code`, `package_carrier_type` | 9-10 | none | **Out of scope**: schema. |
| `_onchange_carrier_type` | 12-18 | `computeShipperPackageCode` | **Ported, verified**: the matching carrier's default custom code, unset otherwise. **Gap**: the carrier search and the provider prefix. Evidence: `tests/stock-package-type.test.ts`, 2 tests. |
| `_compute_length_uom_name` | 20-30 | `splitPackagesByCarrier` | **Ported, verified**: packages with a carrier integration get an empty label, the others keep the super compute. Evidence: `tests/stock-package-type.test.ts`, 1 test. |

### Picking batch and picking type (`models/stock_picking_batch.py`, `models/stock_picking_type.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock.picking.batch._is_picking_auto_mergeable` | 9-16 | `checkPickingAutoMergeableWeight` | **Ported, verified**: with a maximum batch weight, the batch plus the picking must stay under it. Evidence: `tests/stock-picking-batch.test.ts`, 2 tests. |
| `_is_line_auto_mergeable` | 18-24 | `checkLineAutoMergeableWeight` | **Ported, verified**: the same for a line weight against the wave moves. Evidence: `tests/stock-picking-batch.test.ts`, 1 test. |
| `auto_print_carrier_labels`, `auto_print_export_documents`, `batch_group_by_carrier`, `batch_max_weight`, `weight_uom_name` fields | 12-27 | none | **Out of scope**: schema; the values are inputs of the plans. |
| `_compute_weight_uom_name` | 29-31 | none | **Out of scope**: ir.config_parameter label. |
| `_get_batch_group_by_keys` | 33-35 | `appendBatchGroupByCarrierKey` | **Ported, verified**: the carrier flag is the last key. Evidence: `tests/stock-picking-type.test.ts`, 2 tests. |

### Stock picking (`models/stock_picking.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_weight_uom`, `_compute_weight_uom_name` | 16-21 | none | **Out of scope**: ir.config_parameter label. |
| picking carrier/weight fields | 23-34 | none | **Out of scope**: schema, related fields and computes that only copy values. |
| `_compute_allowed_carrier_ids` | 36-43 | `selectCompanyCarrierIds` | **Ported, verified**: companyless carriers and the picking company's are allowed. **Gap**: `available_carriers` (delivery: partner, max weight/volume, tags). Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |
| `_compute_carrier_tracking_url` | 45-48 | `shouldComputeCarrierTrackingUrl` | **Ported, verified**: the link is asked only with a carrier and a tracking reference. **Gap**: the provider link call. Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |
| `_compute_return_picking` | 50-56 | `computeIsReturnPicking` | **Ported, verified**: only a return-capable carrier looks at the moves, a returned move ending internally marks a return. The Odoo test asserts outgoing pickings are not returns. Evidence: `tests/stock-picking.test.ts`, 3 tests. |
| `_compute_return_label` | 58-63 | `buildReturnLabelDomain` | **Ported, verified**: attachments named with the carrier return label prefix. **Gap**: the attachment search. Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |
| `get_multiple_carrier_tracking` | 65-70 | `parseMultipleCarrierTracking` | **Ported, verified**: JSON parse, unset on a missing or invalid URL. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `_cal_weight` | 72-75 | `computePickingWeight` | **Ported, verified**: the sum of non-cancel move weights. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_pre_action_done_hook` | 77-91 | `planPayOnDeliveryHook` | **Ported, verified**: an exact True super result, no `skip_pay_on_delivery_notice` and pending payments open the wizard with the picking ids. Evidence: `tests/stock-picking.test.ts`, 3 tests. |
| `_filtered_pending_payment_on_delivery` | 93-100 | `selectPendingPaymentPickings`, `selectPendingPaymentOrderIds` | **Ported, verified**: customer destination, pending pay-on-delivery transaction and an unpaid amount. Evidence: `tests/stock-picking.test.ts`, 3 tests. |
| `button_validate` | 102-116 | `planCarrierPropagation` | **Ported, verified**: the carrier and tracking reference go to next transfers without a carrier whose moves follow a propagating rule. **Gap**: the write. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `_carrier_exception_note` | 118-123 | `buildCarrierExceptionNote` | **Ported, verified**: the HTML note with the picking link and the exception. Translated lines are inputs. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_send_confirmation_email` | 125-153 | `planConfirmationEmailCarrierStep`, `classifyCarrierException` | **Ported, verified**: the rate-and-ship outgoing label step and the error policy (re-raise before any processed carrier picking, notification plus warning activity after). **Gap**: the shipper call, chatter post, activity scheduling and the super email. Evidence: `tests/stock-picking.test.ts`, 5 tests. |
| `send_to_shipper` | 155-189 | `collectRelatedPickingIds`, `planTrackingRefWrites`, `shouldZeroExactPrice`, `buildShipmentMessage` | **Ported, verified**: the upstream/downstream picking graph, the tracking reference set/append, the free-over zeroing and the message join. **Gap**: the carrier API price, `_apply_margins`, the currency conversion and the chatter post. Evidence: `tests/stock-picking-delivery.test.ts`, 7 tests. |
| `print_return_label` | 190-192 | none | **Out of scope**: provider call. |
| `_get_matching_delivery_lines` | 194-199 | `selectMatchingDeliveryLineIds` | **Ported, verified**: delivery lines of the carrier product at price zero. Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |
| `_prepare_sale_delivery_line_vals` | 201-206 | `buildSaleDeliveryLineValues` | **Ported, verified**: the real price and the carrier name. **Gap**: the translated carrier name. Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |
| `_add_delivery_cost_to_so` | 208-216 | `planAddDeliveryCostToSo` | **Ported, verified**: only a sale order with a real-cost carrier and a price updates, creating the line when none matches. **Gap**: the writes. Evidence: `tests/stock-picking-fields.test.ts`, 3 tests. |
| `open_website_url` | 218-241 | `planOpenTrackingUrl`, `buildTrackingLinksMessage` | **Ported, verified**: no URL is an error, a plain URL redirects, a JSON pair list posts the links and opens the trackers action. **Gap**: the chatter post and the window action. Evidence: `tests/stock-picking-delivery.test.ts`, 5 tests. |
| `cancel_shipment` | 243-248 | `planCancelledShipments` | **Ported, verified**: every picking cancels and clears its reference. **Gap**: the provider call and the chatter message. Evidence: `tests/stock-picking-delivery.test.ts`, 1 test. |
| `_get_estimated_weight` | 250-255 | `computeEstimatedWeight` | **Ported, verified**: sum of product quantity times product weight. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_should_generate_commercial_invoice` | 257-259 | `shouldGenerateCommercialInvoice` | **Ported, verified**: the warehouse and partner countries differ. Evidence: `tests/stock-picking-fields.test.ts`, 2 tests. |
| `_create_return` | 261-266 | none | **Out of scope**: the super return picking creation. `computeCarrierResetValues` is its reset. |
| `_reset_carrier_id` | 268-275 | `computeCarrierResetValues` | **Ported, verified**: the carrier and price are cleared. Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |
| `_is_auto_batchable` | 277-285 | `checkAutoBatchableWeight` | **Ported, verified**: with a maximum weight, the picking plus the other must stay under it. Evidence: `tests/stock-picking-fields.test.ts`, 2 tests. |
| `_get_auto_batch_description` | 287-291 | `computeAutoBatchDescription` | **Ported, verified**: the carrier name is appended when batches group by carrier. Evidence: `tests/stock-picking-fields.test.ts`, 2 tests. |
| `_get_carrier_name` | 293-301 | `computeCarrierName` | **Ported, verified**: fixed and rule-based use the carrier name, others the delivery type, no carrier is None. Evidence: `tests/stock-picking-fields.test.ts`, 2 tests. |
| `_get_autoprint_report_actions` | 303-315 | `planAutoprintReportActions` | **Ported, verified**: one report per auto-print flag, labels before documents. **Gap**: `report_action`, `clean_action` and the super actions. Evidence: `tests/stock-picking-fields.test.ts`, 2 tests. |
| `_get_possible_pickings_domain` | 317-321 | `buildPossiblePickingsCarrierDomain` | **Ported, verified**: when grouping by carrier, the picking carrier (or `False`). Evidence: `tests/stock-picking-fields.test.ts`, 2 tests. |
| `_get_possible_batches_domain` | 323-327 | `buildPossibleBatchesCarrierDomain` | **Ported, verified**: the same on the batch pickings' carrier. Evidence: `tests/stock-picking-fields.test.ts`, 1 test. |

### Wizards (`wizard/choose_delivery_carrier.py`, `wizard/pay_on_delivery.py`, `wizard/product_label_layout.py`, `wizard/stock_package_label_layout.py`, `wizard/stock_put_in_pack.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `choose.delivery.carrier._compute_invoicing_message` | 9-13 | `computeInvoicingMessage` | **Ported, verified**: a real-cost carrier replaces the message. Translated messages are inputs. Evidence: `tests/choose-delivery-carrier.test.ts`, 2 tests. |
| `pay.on.delivery` fields | 11-13 | none | **Out of scope**: schema and the related currency. |
| `pay.on.delivery._compute_order_ids` | 15-27 | `selectPayOnDeliveryOrderIds`, `findMixedCurrencyError` | **Ported, verified**: the pending-payment orders, each once, and the mixed-currency error. The Odoo tests assert the selection, the sum and the error. Evidence: `tests/pay-on-delivery.test.ts`, 6 tests. |
| `_compute_amount_to_collect` | 29-31 | `computeAmountToCollect` | **Ported, verified**: the sum of the orders' unpaid amounts. Evidence: `tests/pay-on-delivery.test.ts`, 1 test. |
| `action_proceed` | 33-41 | `planActionProceed` | **Ported, verified**: re-validate the pickings from context with the notice skipped, or True. Evidence: `tests/pay-on-delivery.test.ts`, 2 tests. |
| `_get_pickings_to_validate` | 43-44 | none | **Out of scope**: browse from context. |
| `product.label.layout._prepare_label_values` | 7-13 | `addHsCodeToLabelValues` | **Ported, verified**: the HS code is added, empty when unset. Evidence: `tests/product-label-layout.test.ts`, 2 tests. |
| `stock.package.label.layout._prepare_package_label_values` | 7-31 | `planPackageLabelValues`, `countRoundingDecimals` | **Ported, verified**: shipping weight first, weight text, SSCC barcode suffix with the 310/320 application identifier and the rounding decimals, skipped above six digits. **Gap**: translated weight templates. Evidence: `tests/package-label-layout.test.ts`, 9 tests. |
| `stock.put.in.pack` fields | 9-11 | none | **Out of scope**: schema. |
| `_compute_weight_uom_name` | 13-14 | none | **Out of scope**: ir.config_parameter UoM label. |
| `_compute_shipping_weight` | 16-32 | `computePutInPackShippingWeight` | **Ported, verified**: package type base weight (else the existing package's), existing package shipping weight, move line quantity times product weight, selected package shipping weights. The Odoo tests assert 13.5, 3.0 and 18. **Gap**: UoM conversion (quantities are already in the product UoM). Evidence: `tests/put-in-pack.test.ts`, 5 tests. |
| `_onchange_package_type_weight` | 34-47 | `checkPackageMaxWeight` | **Ported, verified**: a carrier type and an exceeded maximum warn, with the package type or existing package message. **Gap**: the translated texts (codes are returned). Evidence: `tests/put-in-pack.test.ts`, 3 tests. |
| `_get_put_in_pack_context` | 49-55 | `mergePutInPackContext` | **Ported, verified**: the shipping weight joins the context only with a carrier type. Evidence: `tests/put-in-pack.test.ts`, 1 test. |

### Return order dialog (`static/src/return_order_dialog/return_order_dialog.js`)

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_getReturnLabelDialogProps` | 14-30 | `planReturnLabelDialogProps` | **Ported, verified**: with a label the cancel button becomes a download opening the URL, otherwise the props are unchanged. **Gap**: `window.open` and the translated label. Evidence: `tests/return-order-dialog.test.ts`, 2 tests. |
| `_getReturnLabelInfoProps` | 33-39 | `planReturnLabelInfoProps` | **Ported, verified**: adds `hasShippingLabel`. Evidence: `tests/return-order-dialog.test.ts`, 1 test. |
| `_getShippingLabelUrl` | 47-52 | `getShippingLabelUrl` | **Ported, verified**: the first line's URL only when all lines share one picking. Evidence: `tests/return-order-dialog.test.ts`, 3 tests. |

## Gaps

- **Carrier provider APIs** (`send_shipping`, `get_return_label`, `get_tracking_link`, `cancel_shipment` and `_get_default_custom_package_code` provider methods): only the dispatch and the generic fixed/rule link are ported. No provider (UPS, DHL, FedEx, ...) is part of this addon.
- **Currency conversion** (`_product_price_to_company_currency`, `send_to_shipper` free-over check, `_create_delivery_line` cost formatting): the amounts are computed in their own currency; conversion and formatting stay with the caller.
- **UoM conversion** (`_get_commodities_from_order`, `_get_commodities_from_stock_move_lines`, `_compute_shipping_weight`, `_compute_sale_price`): quantities are taken already converted, so no conversion is re-implemented here.
- **Tax computation of the sale price** (`stock.move.line._compute_sale_price`, the sale line branch): `planMoveLineSalePrice` only reports the branch; `_prepare_base_line_for_taxes_computation` and `_add_tax_details_in_base_line` are `addon-account`'s.
- **Package weight recursion** (`stock.package._compute_weight` and `_get_weight`): not ported in `addon-stock`, so the nested package weight test remains an integration concern.
- **Stock base package grouping** (`result_package_id` grouping and quant costs in `_get_packages_from_picking`): the caller provides one source per package with its commodities and cost.
- **ORM writes, chatter posts, activities and window actions**: every `write`, `message_post`, `activity_schedule`, `report_action`, `clean_action` and action dict is represented by a plan where it carries a decision, and otherwise left to the caller.
- **Translated user-facing texts**: the port returns codes or takes translated strings/templates as inputs (package warnings, label texts, exception note lines, invoicing messages).
- **Views, reports, data, i18n, security and assets**: not ported.

## Unknown

- `_send_confirmation_email`'s exact rollback behavior depends on the Odoo transaction; the port keeps the decision (re-raise before the first processed carrier picking, warn afterwards) but cannot verify the batch rollback.
- `open_website_url` iterates any parsed JSON in Odoo; the port only accepts a list of name/URL pairs and redirects otherwise. The behavior for other payloads is marked unknown rather than asserted.
- The carrier tracking URL graph order: Odoo's recordset union order is preserved as first-seen order, but no Odoo test asserts the order itself.
- `stock.package.label.layout` decimals come from `str(weight_uom_rounding).split('.')[1]` in Odoo, which fails for exponent notation; the port expands the exponent instead. `countRoundingDecimals` is an intentional difference for those values.
