# Website sale loyalty

## Scope

Odoo 20 `website_sale_loyalty` is the e-commerce bridge on top of
`website_sale`, `website_links` and `sale_loyalty`: it restricts loyalty
programs and triggers to the order's website, decides which coupons and rewards
the cart offers, keeps reward lines out of the cart's quantities and tracking,
merges the per-tax discount lines for display, collects coupons from abandoned
orders, polices promo code uniqueness per website, draws promotion progress
bars and powers the coupon share wizard.

The rewrite adds `packages/addon-website-sale-loyalty`: one root entry point,
`packages/addon-website-sale-loyalty/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-sale-loyalty` sits in tier 5, above
the sale, website-adjacent and loyalty-adjacent addons. It imports no other
package: its inputs are structural types, since `addon-website-sale` and
`addon-loyalty` are not present in this worktree.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_sale_loyalty/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-sale-loyalty` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or DML
around it are ported. Odoo's own tests are `TransactionCase`/`HttpCase`
integration tests that need a database, so they cannot run against the port;
the ported tests transcribe the expected values from the source, and cite an
Odoo test where one backs the case.

## Method mapping

### `loyalty.card` (`models/loyalty_card.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_coupon_share` | `9-11` | none | **Out of scope**: opens the `coupon.share` window action; the share link computation is ported in `coupon-share.ts`. |

### `loyalty.program` (`models/loyalty_program.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ecommerce_ok` field | `11` | none | **Out of scope**: storage; the domain that reads it is ported. |
| `show_non_published_product_warning` field | `12-14` | `computeShowNonPublishedProductWarning` | **Ported**: the warning is true for an eWallet program with any unpublished top-up product. |
| `_compute_show_non_published_product_warning` | `16-20` | `computeShowNonPublishedProductWarning` | **Ported**. |
| `action_program_share` | `22-24` | none | **Out of scope**: window action. |

### `loyalty.rule` (`models/loyalty_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_id` related field | `12` | none | **Out of scope**: storage. |
| `_constrains_code` | `14-42` | `checkPromoCodeUniqueness` | **Ported** for the decision: only active `with_code` rules are checked; a rule with a website occupies both its website's code and the generic code, so it conflicts with a generic rule, with another rule of the same website, and with itself across the batch; the existing rules are the caller's scoped `search_read`; a program code shared with an active coupon is refused. The `ValidationError` is returned as a result. Odoo case: `tests/test_website_sale_loyalty_delivery.py` `test_prevent_unarchive_when_conflicting_active_program_exists_on_same_website` and `test_unarchive_when_conflicting_active_program_exists_on_different_website`. |

### `product.product` (`models/product_product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_can_return_content` | `9-24` | `canReturnContent` | **Ported** for the decision: the five image fields of a reward's discount-line product are readable by public users; every other field keeps the base result. The access token and the `sudo` search are the caller's. |
| `_get_product_placeholder_filename` | `26-49` | `getProductPlaceholderFilename` | **Ported**: a gift-card reward product gets the gift card image, another reward product the discount thumbnail, and everything else the base placeholder. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_line_header` | `11-14` | `getLineHeader` | **Ported**: a reward line is its own header. |
| `_is_reorder_allowed` | `16-18` | `isReorderAllowed` | **Ported**: no reward line can be reordered. |
| `unlink` | `20-28` | `collectDisabledAutoRewards` | **Ported** for the grouping: rewards of deleted lines are grouped per order, without duplicates. The unlink is the caller's. |
| `_should_show_strikethrough_price` | `30-32` | `shouldShowStrikethroughPrice` | **Ported**. |
| `_is_sellable` | `34-42` | `isSellable` | **Ported**: reward lines are only sellable for free-product rewards. Odoo case: `tests/test_free_product_reward.py` `test_zero_priced_reward_line_does_not_block_checkout`. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `disabled_auto_rewards` field | `18-19` | none | **Out of scope**: storage. |
| `_get_program_domain` | `21-30` | `getWebsiteProgramDomain` | **Ported**: with a website, the `sale_ok` leaf becomes `ecommerce_ok` and the programs are restricted to that website or the shared ones, as a conjunction. Odoo case: `tests/test_sale_coupon_multiwebsite.py` `test_01_multiwebsite_checks`. |
| `_get_trigger_domain` | `32-44` | `getWebsiteTriggerDomain` | **Ported**: same replacement on `program_id.sale_ok`/`program_id.ecommerce_ok` and `program_id.website_id`. Odoo case: the same multi-website test. |
| `_get_program_timezone` | `46-48` | `getProgramTimezone` | **Ported**: the website salesperson's timezone wins over the base one. |
| `_try_pending_coupon` | `49-63` | `planPendingCoupon` | **Ported** for the status decision: an error keeps the code pending, a single coupon with a single non multi-product reward is applied immediately, anything else is dropped from the session. The request session and the reward application are the caller's. Odoo case: `tests/test_apply_pending_coupon.py`. |
| `_update_programs_and_rewards` | `65-68` | none | **Out of scope**: ORM update loop; its pending-coupon step is `planPendingCoupon`. |
| `_auto_apply_rewards` | `70-101` | `isAutoClaimableReward`, `planAutoApplyRewards` | **Ported** for the decision: one reward on the program, not nominative, not a multi-product product reward, not disabled, not already applied. Applying the reward and swallowing `UserError` are the caller's. Odoo case: `tests/test_free_product_reward.py` `test_remove_free_product_reward`. |
| `_compute_website_order_line` | `103-154` | `mergeWebsiteRewardLines` | **Ported** for the merge: lines are grouped by reward, coupon and reward identifier; only discount rewards produce a merged, taxless line with summed amounts and the first short name. Appending to `website_order_line` is the caller's. Odoo case: `tests/test_shop_sale_coupon.py` `test_03_remove_coupon_with_different_taxes_on_products` (four tax groups). |
| `_compute_cart_info` | `156-160` | `computeCartQuantity` | **Ported**: cart quantity minus the truncated sum of reward quantities. Odoo case: `tests/test_apply_pending_coupon.py` `test_02_pending_coupon_with_existing_program`. |
| `get_promo_code_error` | `162-168` | `takePromoCodeError` | **Ported** for the session decision: read, optionally delete, return. `html_sanitize` stays at the caller's web boundary. Odoo case: `tests/test_shop_sale_coupon.py` `test_04_apply_coupon_code_twice`. |
| `get_promo_code_success_message` | `170-176` | `takePromoCodeSuccessMessage` | **Ported** for the session decision. |
| `_set_delivery_method` | `178-180` | none | **Out of scope**: calls the ORM update after the base method. |
| `_remove_delivery_line` | `182-184` | none | **Out of scope**: calls the ORM update after the base method. |
| `_cart_update_order_line` | `186-191` | `shouldMarkRewardLineDeleted` | **Ported** for the decision: a removed reward line is updated with the delete context. The context write is the caller's. |
| `_verify_cart_after_update` | `193-198` | none | **Out of scope**: update, auto-apply and session write. |
| `_get_non_delivery_lines` | `200-202` | `getNonDeliveryLines` | **Ported**: the base lines without the free shipping lines. |
| `_get_free_shipping_lines` | `204-206` | `getFreeShippingLines` | **Ported**. |
| `_get_no_effect_on_threshold_lines` | `208-210` | `getNoEffectOnThresholdLines` | **Ported**: base lines plus donation lines. |
| `_get_order_tracking_info` | `212-216` | `getOrderTrackingInfo` | **Ported**: the coupon key is only added when a code exists. |
| `_get_applied_coupon_codes` | `218-224` | `getAppliedCouponCodes` | **Ported**: coupon ids are deduplicated in order before their codes are joined. |
| `_get_order_tracking_lines` | `226-228` | `getOrderTrackingLines` | **Ported**: reward lines are excluded. |
| `_allow_nominative_programs` | `230-235` | `areNominativeProgramsAllowed` | **Ported**: the public user of a website never gets nominative programs. Odoo case: `tests/test_shop_sale_coupon.py` `test_confirm_points_as_public_user` (the base side). |
| `_gc_abandoned_coupons` | `237-250` | `getAbandonedCouponValidityDays`, `getAbandonedCouponCutoff`, `getAbandonedCouponDomain` | **Ported** for the validity (configured days, else 4), the datetime cutoff and the selection domain (draft website orders older than the cutoff with applied coupons). The search, the coupon reset and the recompute are the caller's. Odoo case: `tests/test_shop_sale_coupon.py` `test_01_gc_coupon`. |
| `_get_claimable_and_showable_rewards` | `252-293` | `buildClaimableCardsDomain`, `isRewardShowable`, `collectShowableRewards` | **Ported** for the card domain, the per-reward filters (enough points, no worse global discount, no discount on a zero total) and the grouping. The ORM search and the lazy discountable are the caller's. Odoo cases: `tests/test_free_product_reward.py` `test_get_claimable_free_shipping`, `tests/test_shop_multi_reward.py`. |
| `_cart_find_product_line` | `295-302` | `filterCartFindProductLines` | **Ported**: reward lines are filtered out. Odoo case: `tests/test_free_product_reward.py` `test_add_product_to_cart_when_it_exist_as_free_product`. |
| `_update_cart_taxes_and_prices` | `304-315` | `getCartTaxesAndPricesResult` | **Ported** for the decision: a new automatic reward returns `changed` true with the review warning, else the base flag is kept. The alert and the recompute are the caller's. |
| `_get_promotion_progress_bars` | `317-451` | `getPromotionProgressBars` | **Ported** with the ORM reads injected: program search and usage filter, applied program completed bars on the first rule with an amount, product quantities in the product's UoM, valid products per rule for both the not-rewarded products and all order products, automatic-discount and combo lines excluded from the amounts, and the first under-threshold rule of each unapplied program with its percentage. |

### `coupon.share` wizard (`wizard/coupon_share.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and their domains | `26-38` | none | **Out of scope**: storage and view domains. |
| `_get_default_website_id` | `13-21` | `getDefaultShareWebsiteId` | **Ported**: the program's website, else the only website, else none. |
| `_check_program` | `48-53` | `getCouponShareProgramError` | **Ported**: a coupon is required for coupon programs. |
| `_check_website` | `55-64` | `getCouponShareWebsiteError` | **Ported**: the shared website must be the program's website when it has one. |
| `_compute_promo_code` | `66-72` | `computeSharePromoCode` | **Ported**: the coupon code, else the first rule code. |
| `_compute_share_link` | `74-88` | `urlEncode`, `buildShareLink` | **Ported** for the URL: `/coupon/<code>?r=<encoded redirect>` on the website base URL, or the short link when one is resolved. The `link.tracker` lookup and creation are ORM writes and are the caller's. |
| `action_generate_short_link` | `90-100` | none | **Out of scope**: window action dict. |
| `create_share_action` | `102-122` | `validateShareTarget` | **Ported** for the input check (exactly one of coupon or program). The action dict and the program-type label are the caller's. |

### Controllers and frontend

The controllers (`controllers/cart.py`, `main.py`, `delivery.py`, `portal.py`)
and the frontend assets under `static/` are **out of scope**: they are HTTP
routes, QWeb templates, tours and JavaScript interactions. Their pure decisions
that belong to the models above are ported there; for instance the reward
selection of `pricelist` and `claim_reward` is the claimable-reward filter,
and the delivery discount totals are the free-shipping line selection.

## Gaps

- The ORM is not ported: no record creation, writes, searches or context flags.
  Every entry point takes plain facts and returns a decision or values.
- The e-commerce controllers, views, data, security rules and assets are not
  ported.
- `loyalty.card.action_coupon_share` and `loyalty.program.action_program_share`
  only open window actions and are not ported.
- The `link.tracker` short-link creation in the share wizard is an ORM write and
  is not ported; `buildShareLink` takes the resolved short URL.
- `html_sanitize` of the promo code error is a web-layer tool and is not ported.
