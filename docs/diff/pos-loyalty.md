# POS loyalty

## Scope

Odoo 20 `pos_loyalty` extends `loyalty` and `point_of_sale` with loyalty
programs, rules, rewards and cards on the POS order: point scoring on the
server and in the cart, reward point costs, gift card / eWallet funding,
refund reversal, program/config availability and the POS data-loading
payload.

The rewrite adds `packages/addon-pos-loyalty`: one root entry point,
`packages/addon-pos-loyalty/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-loyalty` sits in tier 4, beside `addon-loyalty` and
`addon-point-of-sale`: it imports `addon-loyalty`'s root entry point, and the
Odoo module extends both.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_loyalty/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-pos-loyalty` and unit-tested; it
does not mean the ORM wiring, views, data, assets, controllers or DML around it
are ported. Recordsets, searches, writes and mail are the caller's, and the
functions take plain values instead.

## Method mapping

### `loyalty.program` (`models/loyalty_program.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos_config_ids`, `pos_order_count`, `pos_ok`, `pos_report_print_id` fields | `11-27` | none | **Out of scope**: storage; their decisions are the computes below. |
| `_load_pos_data_domain` | `30-31` | `getProgramLoadDomain` | **Ported**: `[('id', 'in', program_ids)]`. |
| `_load_pos_data_fields` | `34-40` | `getProgramLoadFields` | **Ported**: the payload field list. |
| `_load_pos_data_read` | `43-44` | none | **Out of scope**: sudo record read. |
| `_get_pos_order_points` | `46-54` | `getProgramPoints` | **Ported**: coupons earn nothing, other programs sum their rules (each rule via `getPosOrderPoints`). |
| `_unrelevant_records` | `56-58` | `getUnrelevantProgramIds` | **Ported**. |
| `_compute_pos_report_print_id` | `61-63` | `getPosReportPrintId` | **Ported**: first truthy communication-plan report id. |
| `_inverse_pos_report_print_id` | `65-91` | `planPosReportPrintInverse` | **Ported** for the decision: gift cards and eWallets only, a report needs a mail template (error message), then a create or a write plan. The labels and the writes are the caller's. |
| `_compute_pos_config_ids` | `94-97` | `computePosConfigIds` | **Ported**: an unpublished program loses its configs. |
| `_compute_pos_order_count` | `99-118` | `getPosOrderCount` | **Ported** for the row mapping (`sum` per program, 0 when absent); the SQL aggregate is out of scope. |
| `_compute_total_order_count` | `120-123` | `computeTotalOrderCount` | **Ported**: base count plus POS count. |

### `loyalty.reward` (`models/loyalty_reward.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_pos_points_cost` | `14-44` | `getPosPointsCost` | **Ported**: clear-wallet costs the available points; a payment program costs paid / discount; a product reward costs `ceil(qty / reward_product_qty) * required_points`; a per-point discount costs the currency-rounded reduction / discount; otherwise `required_points`. Odoo cases: `tests/test_pos_loyalty_points.py` `test_free_product_cost_depends_on_qty`, `test_points_cost_recomputed_not_trusted`; `tests/test_loyalty_mirror.py` `test_loyalty_mirror_reward_cost_overspend`. |
| `_load_pos_data_domain` | `47-61` | `getRewardLoadDomain` | **Ported**: program filter AND (non-product OR active product OR active tag product/template). |
| `_load_pos_data_fields` | `64-68` | `getRewardLoadFields` | **Ported**: the payload field list. |
| `_load_pos_data_read` | `71-74` | none | **Out of scope**: read plus the domain replacement below. |
| `_get_reward_product_domain_fields` | `77-91` | `getRewardProductDomainFields` | **Ported**: every field of every three-element condition of the non-null reward domains. |
| `_replace_ilike_with_in` | `93-110` | `replaceIlikeWithIn` | **Ported**: ilike/not ilike on many2one/many2many product fields becomes in/not in with the matching display-name ids; field lookup and search are caller-supplied, JSON ids are written as numbers. |
| `_parse_domain` | `112-117` | `parseDomain` | **Ported**: three-element conditions by index. |
| `unlink` | `119-122` | `planRewardUnlink` | **Ported**: a single reward used by a POS order line is archived, anything else unlinked. Odoo case: `tests/test_unlink_reward.py`. |

### `loyalty.rule` (`models/loyalty_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `any_product`, `valid_product_ids`, `promo_barcode` fields | `9-21` | none | **Out of scope**: storage; their computes are below. |
| `_load_pos_data_domain` | `25-26` | none | **Out of scope**: plain search domain over the config programs. |
| `_read_pos_data_from_metadata` | `29-41` | `shouldInvalidateRuleCache` | **Ported** for the cache decision: no cached product date or a newer product/template date drops the cached rules. Odoo case: `tests/test_product_loading.py` `test_incremental_load_rule_valid_products_of_changed_products`. |
| `_load_pos_data_fields` | `44-47` | `getRuleLoadFields` | **Ported**: the payload field list. |
| `_compute_valid_product_ids` | `50-63` | `getValidProductGroupParts`, `getValidProductGroupKey`, `isAnyProductGroup`, `getValidProductSearchDomain` | **Ported** for the grouping key (default domains normalized), the any-product branch and the search domain; the search and assignment are the caller's. |
| `_compute_promo_barcode` | `66-68` | `computePromoBarcode` | **Ported**: a card code from a uuid (via `addon-loyalty` `generateCode`). |
| `_in_domain` | `70-76` | `inDomain` | **Ported**. |
| `_counts_for_points` | `78-84` | `countsForPoints` | **Ported**: combo children and tips do not count. |
| `_qualifying_lines` | `86-95` | `qualifyingLines` | **Ported**: non-reward, counted and in the product domain. |
| `_is_fulfilled` | `97-120` | `isFulfilled` | **Ported**: code applied, customer for a nominative program, qualifying lines, minimum quantity, minimum amount tax included/excluded and negated on refunds. |
| `_get_pos_order_points` | `122-154` | `getPosOrderPoints` | **Ported**: order/money/unit modes, DOWN rounding at 0.01, own-program and payment reward exclusions, refund negation and pricelist guard. Odoo cases: `tests/test_pos_loyalty_points.py`, `tests/test_loyalty_mirror.py` `test_loyalty_mirror`. |

### `loyalty.card` (`models/loyalty_card.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `source_pos_order_id` field | `8-14` | none | **Out of scope**: storage. |
| `_load_pos_data_domain` | `19-21` | none | **Out of scope**: returns False (load everything). |
| `_load_pos_data_fields` | `23-25` | `getCardLoadFields` | **Ported**: the payload field list. |
| `_has_source_order` | `27-28` | `hasSourceOrder` | **Ported**: base decision or a POS source order. |
| `_is_new_receipt_coupon` | `30-40` | `isNewReceiptCoupon` | **Ported**: sourced by one of the orders, future applies_on, not a gift card or eWallet. |
| `_compute_use_count` | `42-48` | none | **Out of scope**: read_group of order lines plus the base compute. |
| `get_card_status` | `50-64` | `getCardStatus` | **Ported** for the decision: unknown code accepted; a known card accepted only when its program is in the config, unexpired, with points, a gift card without customer and no order history. The payload read is the caller's. |
| `_get_or_create_pos_card` | `66-94` | `planGetOrCreatePosCard` | **Ported**: nominative needs a customer and reuses the partner card, a code reuses its card, otherwise the create values (program, partner, zero points, expiration or program end, optional code and source order). The search and create are the caller's. |
| `_send_creation_communication` | `96-105` | none | **Out of scope**: mail creation and chatter. |

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_program_ids` | `11-26` | `filterProgramIds` | **Ported**: POS-enabled, config-bound or unbound, date window, pricelist intersection, config currency and optional usage limit. Odoo cases: `tests/test_loyalty_history.py` `test_programs_loaded` (currency), `tests/test_load_data.py`. |
| `_load_pos_data_read` | `28-46` | `getSpecialDisplayProductTmplIds` | **Ported** for the id union: special loyalty products plus eWallet trigger products, mapped to templates. The ref resolution and product search are the caller's. |

### `pos.order.line` (`models/pos_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| loyalty fields | `7-23` | none | **Out of scope**: storage. |
| `_load_pos_data_fields` | `25-29` | `getPosOrderLineFields` | **Ported**: the extension of the base payload fields. |
| `_get_loyalty_program` | `31-41` | `getLoyaltyProgram` | **Ported**: the card's program, or the pending `gift_card_vals` program. |
| `_get_loyalty_price` | `43-54` | `getLoyaltyPrice` | **Ported**: combos priced through their leaf children, tax included or excluded. Odoo case: `tests/test_pos_loyalty_points.py` `test_combo_minimum_amount_counts_combo_lines`. |
| `_has_discount` | `56-57` | `hasLoyaltyDiscount` | **Ported**: base discount or a discount reward line. |
| `_get_discount_amount_for_report` | `59-62` | `getDiscountAmountForReport` | **Ported**: a reward line reports its absolute tax-included subtotal. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `applied_codes`, `active_rewards`, `active_payment_programs`, `disabled_program_ids` fields | `11-16` | none | **Out of scope**: storage. |
| `_process_saved_order` | `20-27` | none | **Out of scope**: ORM lifecycle; the decisions it delegates to are ported with `_process_loyalty`. |
| `read_pos_data` | `30-76` | `getNewCouponCardIds`, `getGiftCardReportByCard`, `getRewardProgramIds` | **Ported** for the payload extras (receipt barcode cards, gift-card report ids, reward program reload); the base read, the barcode image and the report rendering are out of scope. |
| `_process_loyalty` | `78-261` | `isTopupLineForPrograms`, `computeTopupPoints`, `shouldProcessProgram`, `shouldSkipProgramForUsage`, `planCardsToCredit`, `allocateRewardCosts`, `groupHistoryMovements`, `getNewCardsToCommunicate` | **Ported** for the decisions: top-up selection and prorated refund points, gift-card source order, program continue and usage limit, card resolution, reward cost allocation with the insufficient-points error values, award-before-consume movement ordering and creation communications. Row locks, searches, writes, history creation and mail are **out of scope**. Odoo cases: `tests/test_pos_loyalty_points.py`, `tests/test_loyalty_history.py`, `tests/test_gift_card_communication.py`. |
| `_get_mail_attachments` | `263-296` | none | **Out of scope**: report rendering and attachment creation. |
| `_get_refund_reversal_points` | `298-341` | `getRefundReversalPoints` | **Ported**: ratio of refunded base to origin base applied to the origin history's issued and used points, both negated. Odoo cases: `test_refund_prorates_earned_points`, `test_refund_reverses_earned_and_returns_spent`, `test_refund_prorates_earned_and_spent`. |
| `_get_refund_reversal_cards` | `343-355` | `getRefundReversalCardIds` | **Ported**: deduplicated history cards of the origin orders for the program. |
| `_get_loyalty_cards_to_credit` | `357-386` | `planCardsToCredit` | **Ported** as a plan; the searches and create are the caller's. |
| `_is_program_pricelist_valid` | `388-395` | `isProgramPricelistValid` | **Ported**. Odoo case: `test_pricelist_restricted_program_earns_only_with_its_pricelist`. |

### `pos.session` (`models/pos_session.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_pos_data_models` | `10-13` | `getPosSessionModels` | **Ported**: the loyalty models appended to the POS models. |
| `filter_local_data` | `15-22` | `mergeLocalProgramIds` | **Ported**: existing ids plus cached programs no longer valid for the config. Odoo case: `tests/test_load_data.py` `test_removed_programs_are_removed_from_local_data`. |

### Product and account extensions

| Odoo 20 model and method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `product.product._load_pos_data_fields` | `product_product.py:7-18` | `getPosProductFields` | **Ported**: base fields, all tags, and the real reward-domain fields. |
| `product.product._load_pos_data_read` | `product_product.py:20-32` | `getSpecialProductVariantIds` | **Ported**: first variant of reward templates not loaded by the POS is flagged special. Odoo cases: `tests/test_product_loading.py` `test_loyalty_product_loading`. |
| `product.template._load_pos_metadata` | `product_template.py:7-20` | `getLoyaltyTmplIdsToLoad` | **Ported** for the id union of reward and trigger templates, restricted to readable records. The payload merge is the caller's. |
| `account.move.line._get_discount_lines` | `account_move_line.py:9-22` | `getDiscountLineIds` | **Ported**: base lines plus the lines whose product is a discount reward product of a POS order on the move. |
| `loyalty.mail.pos_report_print_id` | `loyalty_mail.py:8-12` | none | **Out of scope**: storage. |
| `barcode.rule.type` selection | `barcode_rule.py:9-12` | none | **Out of scope**: selection storage. |

### POS frontend models (`static/src/app/models/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `LoyaltyCard.isExpired` | `loyalty_card.js:9-17` | `isCardExpired` | **Ported**: no date never expires, else compare with the day. |
| `LoyaltyProgram.getEarnedPoints` | `loyalty_program.js:13-32` | `getEarnedPoints` | **Ported**. |
| `LoyaltyProgram._getRefundReversalPoints` | `loyalty_program.js:34-82` | `getRefundReversalPoints` | **Ported** (same arithmetic as the backend, with `payment_program_id` excluded when supplied). |
| `LoyaltyProgram.getAvailablePoints` | `loyalty_program.js:84-110` | `getAvailablePoints` | **Ported**: unfulfilled coupon rules give nothing, unexpired cards count by applied code or nominative customer. |
| `LoyaltyProgram.getSpentPoints` | `loyalty_program.js:112-129` | `getSpentPoints` | **Ported**. |
| `LoyaltyProgram.getPoints` | `loyalty_program.js:131-136` | `getPoints` | **Ported**: future programs spend the card balance, others the new balance. |
| `LoyaltyProgram.getNewBalance` | `loyalty_program.js:138-145` | `getNewBalance` | **Ported**. |
| `LoyaltyReward.getRewardLines` | `loyalty_reward.js:21-156` | `getPosPointsCost` for the points cost | **Partially ported**: the points cost is ported, the tax grouping and the order-line creation are **out of scope** (they need pkg-tax and the order model). |
| `LoyaltyReward.getDiscountApplicableLines` | `loyalty_reward.js:158-206` | `getDiscountApplicableLines` | **Ported**: candidate filter, cheapest unit price, specific products and order-wide. |
| `LoyaltyReward.getDiscountProductIds` | `loyalty_reward.js:208-229` | `getDiscountProductIds` | **Ported** for the server list and domain shape; the `@web` Domain evaluation is the caller's `contains`. |
| `LoyaltyRule._inDomain` | `loyalty_rule.js:14-19` | `inDomain` | **Ported**. |
| `LoyaltyRule.matchCode` | `loyalty_rule.js:27-36` | `matchCode` | **Ported**. |
| `LoyaltyRule._countsForPoints` | `loyalty_rule.js:38-43` | `countsForPoints` | **Ported**. |
| `LoyaltyRule._qualifyingLines` | `loyalty_rule.js:50-63` | `qualifyingLines` | **Ported** (the caller excludes payment-program top-ups, as the backend scores them separately). |
| `LoyaltyRule.isFulfilled` | `loyalty_rule.js:69-92` | `isFulfilled` | **Ported**. |
| `LoyaltyRule.getPoints` | `loyalty_rule.js:101-140` | `getPosOrderPoints` | **Ported**. |
| `PosOrder.isProgramCodeActivated` | `pos_order.js:33-45` | `isProgramCodeActivated` | **Ported**. |
| `PosOrder.isProgramUsageExceeded` | `pos_order.js:47-54` | `isProgramUsageExceeded` | **Ported**. |
| `PosOrder.isProgramPricelistValid` | `pos_order.js:56-66` | `isProgramPricelistValid` | **Ported**. |
| `PosOrder.appliedPrograms` | `pos_order.js:69-95` | `getAppliedProgramIds` | **Ported**. |
| `PosOrder.availableRewards` | `pos_order.js:97-132` | `getAvailableRewards` | **Ported** for the filters and reward selection; the program points are the caller's `getPoints`. |
| `PosOrder.applyPaymentProgram` | `134-190` | none | **Out of scope**: creates order lines and tax details; its points cost is `getPosPointsCost`. |
| `PosOrder.applyCode` | `192-244` | `planApplyCode` | **Ported** as a plan: rejections (invalid, already applied, pricelist, other customer), partner set, payment activation, applied code and auto-claim. |
| `PosOrder._autoClaimSingleProductReward` | `246-264` | `getAutoClaimReward` | **Ported**. |
| `PosOrder.isSaleDisallowed` | `266-278` | `isSaleDisallowed` | **Ported**. |
| `PosOrder._isItemCountExcludedLine` | `280-282` | `isItemCountExcludedLine` | **Ported**. Odoo case: `tests/test_order_receipt.py` `test_total_item_count_excludes_reward_line`. |
| `PosOrder.applyReward` | `292-313` | none | **Out of scope**: order-line creation. |
| `PosOrder.getLineDiscountablePrice` | `315-323` | `getLineDiscountablePrice` | **Ported**. |
| `PosOrder.recomputeReward`, `recomputeRewards`, `_selectRewardLine`, `removeNominativeRewards`, `removeOrderline` | `325-499` | none | **Gap**: stateful cart orchestration and model mutation; the individual decisions they call (points, costs, applicability) are ported. |
| `PosOrder.setPricelist` | `501-505` | none | **Out of scope**: event wiring. |
| `PosOrderLine.payment_program_id` | `pos_order_line.js:10-17` | `getLoyaltyProgram` | **Ported**. |
| `PosOrderLine.linePriceTaxIncluded`, `linePriceTaxExcluded` | `pos_order_line.js:19-41` | `getLoyaltyPrice` | **Ported**. |
| `PosOrderLine.getPaymentProgramBalance` | `pos_order_line.js:43-51` | `getPaymentProgramBalance` | **Ported**. |
| `PosOrderLine.canBeMergedWith` | `pos_order_line.js:103-107` | `canBeMergedWith` | **Ported**. |
| `PosOrderLine.isGlobalDiscountApplicable` | `pos_order_line.js:121-132` | `isGlobalDiscountApplicable` | **Ported**. |
| `PosOrderLine.isServiceFeeApplicable` | `pos_order_line.js:134-151` | `isServiceFeeApplicable` | **Ported**. Odoo cases: `tests/test_service_fee.py`. |
| `PosOrderLine.isRefund` | `pos_order_line.js:168-169` | `isRefund` | **Ported**. |
| `PosOrderLine.setQuantity`, `setUnitPrice`, `setDiscount`, `getDisplayClasses`, `orderDisplayProductName`, `displayPrice` | `pos_order_line.js:55-182` | none | **Out of scope** or **Gap**: model mutation, CSS classes and translated display values. `displayPrice` (gift card absolute price) is a gap. |

### Other frontend files

The plugins, services, screens, popups, receipt/printer utilities and tours
(`static/src/app/plugins`, `services`, `screens`, `components`, `utils`,
`static/src/customer_display`, `static/src/portal`) are **out of scope**: OWL
components, DOM, printer and portal rendering. The `data/`, `views/`,
`security/`, `receipt/` and `i18n/` folders are **out of scope**: data, XML,
access rules and translations.

### Tests

The Odoo test suite of the addon mixes HTTP tours and unit tests of the
frontend (`tests/test_frontend.py`, `static/tests/unit`); those are **out of
scope** as UI tests. Their backend-observable expectations are transcribed
into the `addon-pos-loyalty` unit tests where a ported function covers them
(point scoring, refunds, reward costs, usage limits, gift-card communication,
program loading and product loading).
