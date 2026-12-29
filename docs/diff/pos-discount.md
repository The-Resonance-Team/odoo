# pos_discount

Pure Odoo 20 `pos_discount` behavior lives in
`packages/addon-pos-discount/` and is exported from
`@odoo/addon-pos-discount` through its root entry point. Odoo references are
to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/pos_discount/` unless stated otherwise); line numbers are that
checkout's.

"Ported, verified" means the unit tests in `packages/addon-pos-discount/tests`
assert the pure behavior derived from the cited source. It is not a
differential claim against a running Odoo, database, POS frontend or
localization tax engine.

## Scope

Python: `__init__.py`, `models/pos_config.py`,
`models/product_template.py`, `models/res_config_settings.py`,
`models/account_move_line.py`, `models/report_sale_details.py` and
`data/pos_discount_data.xml`. JavaScript: the patches under
`static/src/app/` (order line, control buttons, product screen, order
summary, ticket screen, POS store). Views, receipts, translations, assets and
tours are presentation and stay out of scope.

The package imports no other workspace package. Its public entry point is
`packages/addon-pos-discount/index.ts`; files under `lib/` are private.

## Method mapping

### Python: configuration and data

| Odoo 20 method or field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.config.iface_discount`, `discount_pc`, `discount_product_id` fields and domain | `models/pos_config.py:11-14` | `POS_CONFIG_DISCOUNT_DEFAULTS`, `DISCOUNT_PRODUCT_DOMAIN` | **Ported, verified**: field list, default 10.0 and `sale_ok` domain asserted in `tests/config.test.ts` ("pos_discount defaults"). Storage and ORM field wiring are out of scope. |
| `_default_discount_value_on_module_install` | `models/pos_config.py:16-21` | `planInstallDiscountProduct`, `discountProductAllowedForCompany` | **Ported, verified**: enabled/module/company conditions asserted in `tests/config.test.ts`. The search and record writes stay with the caller. |
| `open_ui` discount-product guard | `models/pos_config.py:23-27` | `checkOpenUiDiscountProduct`, `DiscountProductRequiredError` | **Ported, verified**: throws the Odoo message only without a current session, with the module enabled and without a product; checked in `tests/config.test.ts`. `super().open_ui()` is out of scope. |
| `_get_special_products` | `models/pos_config.py:29-32` | `collectSpecialProducts` | **Ported, verified**: deduplicated union of base ids, all config discount products and the default product id asserted in `tests/config-models.test.ts`. ORM search/union is out of scope. |
| `product.template._load_pos_metadata` | `models/product_template.py:7-15` | `selectDiscountTemplateToLoad` | **Ported, verified**: the discount template is included only when `module_pos_discount` is true and read access is granted; see `tests/config-models.test.ts`. Payload merging and `_filtered_access` stay with the caller. |
| `product.template._get_special_products_to_archive` | `models/product_template.py:17-20` | `collectSpecialProductTemplatesToArchive` | **Ported, verified**: base ids plus the default discount template asserted in `tests/config-models.test.ts`. |
| `res.config.settings.pos_discount_pc`, `pos_discount_product_id` fields | `models/res_config_settings.py:11-12` | none | **Out of scope**: related/stored ORM fields. |
| `res.config.settings._compute_pos_discount_product_id` | `models/res_config_settings.py:14-22` | `computePosDiscountProductId` | **Ported, verified**: config product, default fallback, module gate and company match asserted in `tests/config-models.test.ts`. The `env.ref` lookup and field write stay with the caller. |
| `account.move.line._get_discount_lines` | `models/account_move_line.py:9-17` | `isPosDiscountInvoiceLine`, `collectDiscountLines` | **Ported, verified**: a line joins when its move has POS orders and its product is a POS config discount product; see `tests/config-models.test.ts`. The super call, sudo traversal and recordset union are out of scope. |
| `report.point_of_sale.report_saledetails.get_sale_details` additions | `models/report_sale_details.py:9-16` | `isGlobalDiscountOrderLine`, `computeGlobalDiscountSummary` | **Ported, verified**: distinct order count and negated `price_subtotal_incl` sum asserted in `tests/config-models.test.ts`. The POS order search/domain and base report data are out of scope. |
| `uninstall_hook` | `__init__.py:7-8` | `configsToDisableOnUninstall` | **Ported, verified**: selects configs with `module_pos_discount` true; asserted in `tests/config-models.test.ts`. The write is out of scope. |
| Default discount product data record | `data/pos_discount_data.xml:3-16` | `DEFAULT_DISCOUNT_PRODUCT_XMLID`, `DEFAULT_DISCOUNT_PRODUCT_VALUES` | **Ported, verified**: xmlid and record field values asserted in `tests/config.test.ts`. XML loading and record creation are out of scope. |

### JavaScript: order line patches

| Odoo 20 method or getter | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosOrderline.isGlobalDiscountApplicable` | `static/src/app/models/pos_order_line.js:9-20` | `isGlobalDiscountApplicable`, `globalDiscountApplicableLines` | **Ported, verified**: tip, discount and service-fee exclusions asserted in `tests/pos-order-line.test.ts` and `tests/apply-discount.test.ts`. `isServiceFeeLine()` is supplied as a boolean by the caller. |
| `PosOrderline.isDiscountLine` | `static/src/app/models/pos_order_line.js:21-26` | `isDiscountLine` | **Ported, verified**: module flag and product-id match asserted in `tests/pos-order-line.test.ts`, after `static/tests/unit/models/pos_order_line.test.js` ("isDiscountLine"). |
| `PosOrderline.isValidForRefund` | `static/src/app/models/pos_order_line.js:28-30` | `isValidForRefund` | **Ported, verified**: base validity and the discount-line exclusion asserted in `tests/pos-order-line.test.ts`. The base getter is supplied by the caller. |
| `PosOrderline.isServiceFeeApplicable` | `static/src/app/models/pos_order_line.js:32-44` | `isServiceFeeApplicable` | **Ported, verified**: a discount line joins only a percent fee based on `post_discount`, matching the fee preset scenario expectations in `static/tests/unit/scenario/pos_discount_flow.test.js`; asserted in `tests/pos-order-line.test.ts`. |

### JavaScript: screens and controls

| Odoo 20 method or getter | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ControlButtons.lastDiscountTypeUsedKey` / `lastDiscountTypeUsed` getter and setter | `static/src/app/screens/product_screen/control_buttons/control_buttons.js:9-17` | `lastDiscountTypeUsedKey`, `lastDiscountTypeUsed`, `LAST_DISCOUNT_TYPE_KEY_PREFIX` | **Ported, verified**: key shape and `"percent"` fallback asserted in `tests/discount-controls.test.ts`. `localStorage` reads/writes stay with the caller. |
| `ControlButtons.clickDiscount` starting value | `control_buttons.js:18-20` | `discountStartingValue` | **Ported, verified**: `discount_pc || 0` asserted in `tests/discount-controls.test.ts`, after `control_buttons.test.js` ("global discount startingValue uses locale decimal separator", raw numeric 8.33). Locale formatting stays with the caller. |
| `ControlButtons.clickDiscount` popup `types` | `control_buttons.js:21-28` | `discountTypeOptions` | **Ported, verified**: fixed currency symbol and percent `%` selection map asserted in `tests/discount-controls.test.ts`. The popup and translations stay with the caller. |
| `ControlButtons.clickDiscount` payload clamping | `control_buttons.js:29-36` | `normalizeDiscountValue` | **Ported, verified**: percentage clamped to 0..100 and fixed untouched, matching `pos_discount_flow.test.js` ("50", "100 %" expectations); asserted in `tests/discount-controls.test.ts`. Number parsing stays with the caller. |
| `ControlButtons.clickDiscount` display formatting | `control_buttons.js:37-45` | `formatDiscountDisplayedValue` | **Ported, verified**: percent displays `${value} %`; fixed delegates to the caller formatter; asserted in `tests/discount-controls.test.ts`. |
| `ControlButtons.applyDiscount` delegate | `control_buttons.js:49-51` | none | **Out of scope**: forwards to `PosStore.applyDiscount`; the store decision helpers are mapped below. |
| `ProductScreen.getNumpadButtons` | `static/src/app/screens/product_screen/product_screen.js:5-17` | `getNumpadButtonsForDiscount`, `DISCOUNT_LINE_DISABLED_NUMPAD_VALUES` | **Ported, verified**: quantity, discount, price and `-` are disabled on a selected discount line; asserted in `tests/discount-controls.test.ts`, after `product_screen.test.js` ("getNumpadButtons"). |
| `OrderSummary.updateSelectedOrderline` | `static/src/app/screens/product_screen/order_summary/order_summary.js:5-18` | `planDiscountLineKeyEdit` | **Ported, verified**: delegate on normal lines, ignore other keys, remove on Backspace/Delete in a sale with `quantity` numpad mode, error on refund; asserted in `tests/discount-controls.test.ts`, after `product_screen.test.js` ("numpad after removing the global discount line"). Buffer reset and order mutation stay with the caller. |
| `TicketScreen.onDoRefund` | `static/src/app/screens/ticket_screen/ticket_screen.js:5-15` | `refundDiscountPlan` | **Ported, verified**: copies `value` and `type` only when the refunded order has discount lines and a destination order exists; asserted in `tests/discount-controls.test.ts`. |
| `TicketScreen._onUpdateSelectedOrderline` | `ticket_screen.js:17-26` | `isDiscountLineSelection` | **Ported, verified**: detects a selected discount line before delegating; asserted in `tests/discount-controls.test.ts`, after `ticket_screen.test.js` ("refund skips discount line"). The base next-line selection stays with the caller. |
| `TicketScreen.onClickOrderline` | `ticket_screen.js:28-39` | `shouldBlockFinalizedDiscountLineClick` | **Ported, verified**: finalized order, selected line and discount product must all match; asserted in `tests/discount-controls.test.ts`. |

### JavaScript: POS store

| Odoo 20 method or getter | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosStore.setup` `updateOrderDiscount` predicate | `static/src/app/services/pos_store.js:10-24` | `shouldReapplyGlobalDiscount` | **Ported, verified**: draft state and truthy `globalDiscountPc.value` asserted in `tests/apply-discount.test.ts`. Debounce and re-apply call stay with the caller. |
| `pos.order.line` `update` listener | `pos_store.js:26-33` | `shouldReapplyDiscountOnLineUpdate` | **Ported, verified**: ignores discount and service-fee lines and accepts ordinary lines; asserted in `tests/apply-discount.test.ts`. Model lookup stays with the caller. |
| `pos.order` `update` listener | `pos_store.js:35-43` | `isDiscountAccountingFieldUpdate` | **Ported, verified**: checks `fields` against the caller-supplied accounting field set; asserted in `tests/apply-discount.test.ts`. |
| `PosStore.getLinesToMerge` | `pos_store.js:45-51` | `linesToMergeForDestination` | **Ported, verified**: filters discount lines only when the destination has a truthy global discount value; asserted in `tests/apply-discount.test.ts`. The super merge stays with the caller. |
| `applyDiscount` tax key and `discountLinesMap` | `pos_store.js:53-57,70-75` | `discountTaxKey`, `groupDiscountLinesByTaxKey` | **Ported, verified**: tax ids sorted numerically, joined with `_`, last duplicate wins; asserted in `tests/apply-discount.test.ts`. |
| `applyDiscount` missing-product alert | `pos_store.js:59-68` | `discountProductAlert`, `NO_DISCOUNT_PRODUCT_DIALOG` | **Ported, verified**: returns the alert only when the product is `undefined`; asserted in `tests/apply-discount.test.ts`. Dialog display and translations stay with the caller. |
| `applyDiscount` discountable line filter | `pos_store.js:77-78` | `globalDiscountApplicableLines` | **Ported, verified**: asserted in `tests/apply-discount.test.ts`. |
| `applyDiscount` base-line tax computation and grouping function | `pos_store.js:79-91` | none | **Gap**: `prepare_base_line_for_taxes_computation`, `add_tax_details_in_base_lines`, `round_base_lines_tax_details` and the grouping function belong to `accountTaxHelpers`; callers pass prepared base lines to `planGlobalDiscountLines`. See Gaps. |
| `applyDiscount` refund sign | `pos_store.js:93-95` | `discountAmountForOrder` | **Ported, verified**: fixed discount negated on refunds, percentages unchanged; asserted in `tests/apply-discount.test.ts`, after `pos_service.test.js` ("fixed global discount mirrors its sign when refunding"). |
| `applyDiscount` global-discount base line preparation | `pos_store.js:96-105` | none | **Gap**: `accountTaxHelpers.prepare_global_discount_lines` and `export_base_line_extra_tax_data` are tax-helper behavior; this addon consumes their base lines. See Gaps. |
| `applyDiscount` line update/create/delete loop and final selection | `pos_store.js:106-144` | `planGlobalDiscountLines` | **Ported, verified**: updates matching tax keys in place, creates missing lines with link tax commands and `discount_value`/`discount_type` extra data, deletes stale lines, and selects the last created line only on the first click with `price` numpad mode; asserted in `tests/apply-discount.test.ts`. `addLineToOrder`, `delete`, `recomputeServiceFees` and `selectOrderline` stay with the caller. |
| `PosStore.showDiscountLineEditError` | `pos_store.js:146-151` | `DISCOUNT_LINE_EDIT_ERROR` | **Ported, verified**: title and body asserted in `tests/discount-controls.test.ts`. Dialog display and translations stay with the caller. |

### Presentation and assets

| Odoo 20 item | Source | Rewrite | Status |
| --- | --- | --- | --- |
| Control button QWeb template | `static/src/app/screens/product_screen/control_buttons/control_buttons.xml` | none | **Out of scope**: QWeb view and visibility condition UI. |
| Views, receipt and settings forms | `views/`, `receipt/` | none | **Out of scope**: QWeb/ORM views. |
| Translations, assets and tours | `i18n/`, `__manifest__.py`, `static/tests/tours/` | none | **Out of scope**: presentation, asset bundle registration and browser tours. |

## Gaps

- **Tax computation and global-discount base lines.** The pure store plan
  starts at prepared base lines. `accountTaxHelpers.prepare_base_line_for_taxes_computation`,
  `add_tax_details_in_base_lines`, `round_base_lines_tax_details`,
  `prepare_global_discount_lines` and `export_base_line_extra_tax_data`
  are not ported here; `packages/pkg-tax` explicitly leaves global-discount
  manual amounts unported (`pkg-tax/lib/round-base-lines.ts:5`,
  `pkg-tax/lib/aggregate.ts:3`). Order totals, tax lines, fixed-versus-percent
  base amounts and invoice synchronization therefore remain unverified.
- **Database-backed Python tests.** `tests/test_taxes_global_discount.py`
  exercises POS orders, invoices, localization tax engines and margin/money
  assertions through tours (`test_taxes_l10n_in_pos`,
  `test_taxes_l10n_br_pos`, `test_taxes_l10n_be_pos`,
  `test_pos_global_discount_sell_and_refund`). Those runs depend on
  `point_of_sale`, `account` and localization storage; only the pure
  expectations that map to addon decisions (fixed refund sign, discount line
  identity, report aggregation) are ported and tested.
- **Browser integration tests.** `static/tests/unit/services/pos_service.test.js`
  ("changing fiscal positions reapplies the global discount") and
  `static/tests/unit/components/product_screen.test.js`
  ("addProductToOrder reapplies the global discount") assert POS model
  recomputation and order totals. The pure trigger predicates and plan are
  ported; the recomputation and totals are not.
- **Fiscal position tax preservation.** `pos_order_line.test.js` ("Test taxes
  after fiscal position with discount product (should not change)") asserts
  tax ids are not recomputed on the discount line. The plan keeps base-line tax
  ids as the grouping key, but `getTaxesAfterFiscalPosition` and tax details
  are not executed here.
- **Order/config storage and ORM.** `pos.order.globalDiscountPc`, POS models,
  `pos.config` field storage, `res.config.settings` stored relation and the
  metadata/access-filter writes are not ported. The caller owns records,
  searches, writes, sudo and `_filtered_access`.
- **Service-fee and POS model predicates.** `isServiceFeeLine()`,
  `prepareBaseLineForTaxesComputationExtraValues()`,
  `PosOrderAccounting.accountingFields`, `recomputeServiceFees()`,
  `addLineToOrder`, line deletion and orderline selection stay with the POS
  model layer (which has no package in this repo yet).
- **Browser side effects.** `localStorage`, `NumberPopup`, `AlertDialog`,
  `formatFloat`, `formatCurrency`, `parseValidFloat`, `debounce`,
  `numpadMode`, `numberBuffer` and translations are not ported.

## Unknown

- No differential runtime comparison against Odoo was performed; expected
  values come from the cited source and the unit expectations named above.
- Exact payload merging of `_load_pos_metadata` (existing records plus the
  discount template) and access-filter behavior are caller-owned and
  unverified.
- The interaction of a discount line with POS fiscal positions, tax
  localization rounding and service-fee recomputation is not verified beyond
  the predicates and plan inputs tested here.
- Locale-specific formatting of the starting value (for example `"8,33"`
  under a comma decimal separator) is caller-owned; only the raw numeric
  starting value 8.33 is verified.
- The untested `pos_discount` invoice/report super-class behavior
  (`_get_discount_lines` base lines, `get_sale_details` base keys) is not
  established here.

## Intentional differences

- Recordsets and ORM records become plain values; Odoo `False` becomes
  `null`. Product references carry `{ id, companyId }`.
- `open_ui` raises `DiscountProductRequiredError` instead of Odoo's
  `UserError`; the message text is identical.
- `planInstallDiscountProduct` returns one decision per config instead of
  mutating records, including `null` for disabled configs.
- `isPosDiscountInvoiceLine` requires a non-null product id, so two null ids
  never count as a match.
- `computeGlobalDiscountSummary` returns `0` rather than JavaScript `-0`
  for an empty sum.
- `planGlobalDiscountLines` returns updates, creations and deletions instead
  of mutating lines; creation values use the camelCase field names and an
  explicit `taxLinkCommands` list.
- `selectDiscountTemplateToLoad` takes a `canReadDiscountTemplate` boolean
  instead of calling `_filtered_access('read')`.
- `discountProductAlert` mirrors the source's `product === undefined` check
  rather than treating `null` as missing.
- `shouldReapplyGlobalDiscount` and `linesToMergeForDestination` consume
  plain order/line snapshots instead of live model instances.
