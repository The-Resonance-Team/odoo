# Sale loyalty behavior

Pure `sale_loyalty` behavior lives in `packages/addon-sale-loyalty/lib/` and
is exported from `@odoo/addon-sale-loyalty`. The functions take plain values:
no ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_loyalty/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

The pure decisions of the `sale_loyalty` models, wizards, gift-card controller
and static list patch. Records, writes, mail, controllers, views, data, assets,
translations and the `loyalty` addon itself are out of scope; the caller
supplies their values. Tax computation is `@odoo/pkg-tax`'s, rounding and
comparison are `@odoo/pkg-currency`'s, and currency conversion stays with the
caller.

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Reward total | `_compute_reward_total` (`:38-49`) | `computeRewardAmount` in `lib/reward-amount.ts` | **Ported, verified**: discount rewards add their subtotal, product rewards remove the list price of the offered quantity. The field assignment is the caller's. Evidence: `tests/reward-amount.test.ts`, 2 tests. |
| Extra total loyalty group | `_compute_extra_total_fields` (`:51-80`) | `buildLoyaltyExtraTotalGroup` in `lib/reward-amount.ts` | **Partial**: the loyalty group (issued then used, non-monetary) is ported; the other groups, the field assignment and translations are the caller's. Evidence: 1 test. |
| Gift card count | `_compute_gift_card_count` (`:82-91`) | `computeGiftCardCounts` in `lib/reward-amount.ts` | **Ported, verified** for the grouped count per order; the `_read_group` is the caller's. Evidence: 1 test. |
| Loyalty history lines | `_add_loyalty_history_lines` (`:93-118`) | `aggregatePointsPerCoupon` in `lib/points.ts` | **Partial**: the per-coupon aggregation (`issued` assigned, `cost` accumulated) is ported; the `loyalty.history` creation and the draw-from-awards logic belong to the caller and the `loyalty` addon. Evidence: 1 test. |
| Recompute loyalty history | `_recompute_loyalty_history` (`:121-155`) | none | **Gap**: storage (search, unlink, create). The `(order, coupon)` pair decisions of the line create/write are ported in `lib/line.ts`. |
| No-effect threshold lines | `_get_no_effect_on_threshold_lines` (`:157-160`) | none | **Ported** as the empty `noEffectLineIds` input of `computeProgramPoints` and `computeDiscountable*`: sale_loyalty excludes no line, so there is nothing to compute. |
| Loyalty data | `_get_loyalty_data` (`:162-187`) | `computeLoyaltyData` in `lib/reward-amount.ts` | **Ported, verified**: confirmed stored orders only, the single coupon name or the generic name, grouped issued and used totals. The `_read_group` is the caller's. Evidence: 3 tests. |
| Order copy | `copy` (`:189-194`) | none | **Gap**: unlinking the reward lines of the copied order. |
| Order confirmation | `action_confirm` (`:196-264`) | none | **Gap**: the confirmation orchestration, history lines, coupon cleanup, batch point check and notification action. The point decisions it calls are ported separately. |
| Order cancellation | `_action_cancel` (`:266-284`) | none | **Gap**: history removal, partner cleanup and reward/coupon unlink. |
| Reward wizard action | `action_open_reward_wizard` (`:286-300`) | none | **Gap**: action selection and the single-reward shortcut. |
| Gift cards action | `action_view_gift_cards` (`:302-311`) | none | **Gap**: the window action dict. |
| Add users to program | `_add_users_to_program` (`:313-317`) | none | **Gap**: partner link writes. |
| Remove users from single-use programs | `_remove_users_from_single_use_programs` (`:319-324`) | none | **Gap**: partner unlink writes. |
| Send reward coupon mail | `_send_reward_coupon_mail` (`:326-331`) | none | **Gap**: mail. |
| Applied global discount lines and reward | `_get_applied_global_discount_lines`, `_get_applied_global_discount` (`:333-340`) | none | **Gap**: the line selection. The selected reward is the `appliedGlobalDiscount` input of `selectClaimableRewards`. |
| Product reward values | `_get_reward_values_product` (`:342-380`) | `computeProductReward`, `computeRewardSequence` in `lib/discount.ts` | **Partial**: the claimable count, cost, product quantity and sequence are ported; the values dict, tax commands and random identifier are the caller's. Evidence: `tests/discount.test.ts`, 3 tests. |
| Discountable amount | `_discountable_amount` (`:382-416`) | `computeDiscountableAmount` in `lib/discountable.ts` | **Partial**: the line total (excluded amount plus non-fixed tax totals, ignored reward lines, priced lines) is ported from the tax engine's output; `compute_all` stays with the caller. Evidence: `tests/discountable.test.ts`, 3 tests. |
| Discountable order | `_discountable_order` (`:418-497`) | none | **Gap**: the tax-details grouping and rounding belong to the tax engine; the amount decision is `computeDiscountableAmount`. |
| Cheapest line | `_cheapest_line` (`:499-518`) | `selectCheapestLineIds` in `lib/discountable.ts` | **Ported, verified**: skips reward lines, combo items, empty quantities and prices, and lines outside the reward domain; a true domain matches all. The domain evaluation is the caller's. Evidence: 3 tests. |
| Discountable cheapest | `_discountable_cheapest` (`:520-538`) | `computeDiscountableCheapest` in `lib/discountable.ts` | **Ported, verified**: the price per unit and the untaxed amount per tax group. Evidence: 2 tests. |
| Specific discountable lines | `_get_specific_discountable_lines` (`:540-554`) | `selectSpecificDiscountableLineIds` in `lib/discountable.ts` | **Ported, verified**: price-bearing lines without reward or combo item that match the reward domain. Evidence: 1 test. |
| Discountable specific | `_discountable_specific` (`:556-654`) | `computeDiscountableSpecific` in `lib/discountable.ts` | **Ported, verified**: replays applied discounts (percent, fixed per tax bucket, cheapest) on the remaining amounts and returns the discountable and its per-tax share. Tax groups are caller-provided keys. Evidence: 6 tests. |
| Discount reward values | `_get_reward_values_discount` (`:656-798`) | `computeMaxDiscount`, `computeDiscountFactor`, `computePointCost` in `lib/discount.ts` | **Partial**: the maximum discount, discount factor and point cost are ported; the tax mapping, line values, gift-card tax recomputation and currency conversion are the caller's. Evidence: 10 tests. |
| Program domain | `_get_program_domain` (`:800-820`) | `isProgramApplicable` in `lib/domains.ts` | **Ported, verified**: active, sale_ok, pricelist and inclusive date window. `_check_company_domain` is the caller's `companyMatches` input. Evidence: `tests/domains.test.ts`, 5 tests. |
| Trigger domain | `_get_trigger_domain` (`:822-842`) | `isTriggerApplicable` in `lib/domains.ts` | **Ported, verified**: the rule and its program fields, same company caveat. Evidence: 2 tests. |
| Program timezone | `_get_program_timezone` (`:844-851`) | `selectProgramTimezone` in `lib/domains.ts` | **Ported, verified**: company partner timezone, then the configuration parameter, then UTC. Evidence: 1 test. |
| Confirmed transaction date | `_get_confirmed_tx_create_date` (`:853-870`) | `computeConfirmedTransactionDate` in `lib/domains.ts` | **Ported, verified**: the earliest confirmed transaction date in the program timezone, or today there. The transaction recordset is the caller's. Evidence: 3 tests. |
| Applicable program points | `_get_applicable_program_points` (`:872-884`) | none | **Gap**: the program search wrapper; `computeProgramPoints` ports the per-program computation. |
| Points programs | `_get_points_programs` (`:886-889`) | none | **Gap**: recordset selection. |
| Reward programs | `_get_reward_programs` (`:891-894`) | none | **Gap**: recordset selection. |
| Reward coupons | `_get_reward_coupons` (`:896-901`) | none | **Gap**: recordset selection. |
| Applied programs | `_get_applied_programs` (`:903-910`) | none | **Gap**: recordset union. |
| Recompute prices | `_recompute_prices` (`:912-917`) | none | **Gap**: pricelist recomputation orchestration. |
| Point changes | `_get_point_changes` (`:919-931`) | `computePointChanges` in `lib/points.ts` | **Ported, verified**: point entries minus reward costs per coupon. Evidence: 1 test. |
| Real coupon points | `_get_real_points_for_coupon` (`:933-955`) | `computeRealPointsForCoupon` in `lib/points.ts` | **Ported, verified**: draft points and reward costs, future programs excluded from the added points, currency rounding only for money rules. Evidence: 4 tests, after `test_non_monetary_points_not_rounded_by_currency` (`tests/test_program_numbers.py:2299-2349`). |
| Add points for coupon | `_add_points_for_coupon` (`:957-986`) | `planCouponPointUpdates` in `lib/points.ts` | **Partial**: the update/create plan is ported; the history creation and writes are the caller's. Evidence: 1 test. |
| Remove program from points | `_remove_program_from_points` (`:988-989`) | none | **Gap**: a two-line unlink. |
| Reward line values dispatch | `_get_reward_line_values` (`:991-998`) | none | **Gap**: record dispatch and language context. |
| Write reward values | `_write_vals_from_reward_vals` (`:1000-1016`) | none | **Gap**: the order_line command list. |
| Best global discount | `_best_global_discount_already_applied` (`:1018-1069`) | `isBestGlobalDiscountAlreadyApplied` in `lib/discount.ts` | **Ported, verified**: both-above-discountable keeps the smaller discount, otherwise the bigger discount wins. Evidence: 3 tests, after `tests/test_program_with_code_operations.py:526-693`. |
| Discount amount | `_get_discount_amount` (`:1071-1084`) | `computeDiscountAmount` in `lib/discount.ts` | **Ported, verified**: per_order converted amount, percent share, nothing for per_point. Conversion is the caller's. Evidence: 1 test. |
| Apply program reward | `_apply_program_reward` (`:1086-1127`) | none | **Gap**: the orchestration (global discount replacement, coupon checks, line writes). Its best-discount and enough-points checks are ported separately. |
| Claimable rewards | `_get_claimable_rewards` (`:1129-1189`) | `selectClaimableRewards` in `lib/claimable.ts` | **Ported, verified**: future/expired coupon skips, worse global discounts, zero-total discounts, already applied discounts, inactive product rewards and the points threshold. The lazy discountable and recordsets are the caller's. Evidence: `tests/claimable.test.ts`, 8 tests, after `tests/test_loyalty.py:1236-1368` and `:1483-1491`. |
| Allow nominative programs | `_allow_nominative_programs` (`:1191-1194`) | none | **Ported** as the `allowNominativePrograms` input of `computeProgramPoints` (Odoo's default is true). |
| Update programs and rewards | `_update_programs_and_rewards` (`:1196-1437`) | `planProgramPointSync` in `lib/points.ts` | **Partial**: only the point-entry sync (zip, create, unlink, nominative zero) is ported. Coupon, card and line orchestration is a Gap. Evidence: 2 tests. |
| Not rewarded lines | `_get_not_rewarded_order_lines` (`:1439-1442`) | none | **Gap**: modelled by the `isProductLine`, `isRewardLine` and `comboItemId` line inputs; sale's `_is_product_line` is not ported here. |
| Order line price | `_get_order_line_price` (`:1444-1445`) | none | **Gap**: the sum over `_get_lines_with_price` is the `priceTotal`/`priceSubtotal` inputs. |
| Program points | `_program_check_compute_points` (`:1447-1631`) | `computeProgramPoints` in `lib/program-points.ts` | **Ported, verified**: code matching, minimum amount incl/excl, minimum quantity, order/money/unit points, future split points and the first error. Product domains, UoM conversion, quantities and translations are caller inputs. Evidence: `tests/program-points.test.ts`, 12 tests, after `tests/test_program_rules.py:23-97`, `:182-258`, `:517-547` and `tests/test_loyalty.py:470-521`. |
| Apply program (private) | `__try_apply_program` (`:1633-1677`) | none | **Gap**: coupon creation and point writing. |
| Apply program | `_try_apply_program` (`:1679-1731`) | none | **Gap**: orchestration. The best-global-discount comparison it uses is ported. |
| Apply code | `_try_apply_code` (`:1733-1829`) | `isProgramUsageLimitReached` in `lib/domains.ts` | **Partial**: the usage-limit guard is ported; code resolution, error dicts, locking and coupon selection are Gaps. Evidence: 1 test. |
| Validate order | `_validate_order` (`:1831-1861`) | none | **Gap**: zero-amount invoicing and mail. |
| Random reward code | `_generate_random_reward_code` (`:15-16`) | none | **Gap**: randomness; the reward identifier is an input. |

## sale_order_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Name compute split | `_compute_name` (`:19-22`) | `splitRewardLines` in `lib/line.ts` | **Ported, verified**: reward lines are excluded from the super computation. Evidence: `tests/line.test.ts`, 1 test. |
| Discount compute split | `_compute_discount` (`:24-26`) | `splitRewardLines` in `lib/line.ts` | **Ported, verified**: same split. Evidence: 1 test. |
| Is reward line | `_compute_is_reward_line` (`:29-31`) | `computeIsRewardLine` in `lib/line.ts` | **Ported, verified**. Evidence: 1 test. |
| Tax ids compute | `_compute_tax_ids` (`:33-50`) | none | **Partial**: the reward-line split is `splitRewardLines`; fiscal-position mapping is the caller's (Gap). |
| Base line special type | `_prepare_base_line_for_taxes_computation` (`:52-57`) | `computeBaseLineSpecialType` in `lib/line.ts` | **Ported, verified**: a discount reward line is `loyalty_discount`. Evidence: 1 test. |
| Display price | `_get_display_price` (`:59-65`) | `computeRewardDisplayPrice` in `lib/line.ts` | **Ported, verified**: non-product reward lines keep their price unit. Evidence: 1 test. |
| Invoiceable alone | `_can_be_invoiced_alone` (`:67-68`) | `canBeInvoicedAlone` in `lib/line.ts` | **Ported, verified**. Evidence: 1 test. |
| Is discount line | `_is_discount_line` (`:70-71`) | `isDiscountLine` in `lib/line.ts` | **Ported, verified**. Evidence: 1 test. |
| Reset loyalty | `_reset_loyalty` (`:73-85`) | `computeLoyaltyResetValues` in `lib/line.ts` | **Ported, verified**: the write values, complete or not; the write is the caller's. Evidence: 1 test. |
| Create history pairs | `create` (`:87-98`) | `computeCreateHistoryPairs` in `lib/line.ts` | **Partial**: the `(order, coupon)` pairs of confirmed lines with a cost are ported; the history recomputation is a Gap. Evidence: 1 test. |
| Write history pairs | `write` (`:100-118`) | `computePointsCostWritePairs` in `lib/line.ts` | **Partial**: the previous and new coupon pairs on a points-cost change are ported; the recomputation is a Gap. Evidence: 1 test. |
| Unlink | `unlink` (`:120-170`) | `computeRewardLineKeys`, `selectRelatedRewardLineIds` in `lib/line.ts` | **Partial**: the reward-key matching of related lines is ported; the coupon/applied-coupon/rule cleanup and history recomputation are Gaps. Evidence: 2 tests. |
| Sellable lines domain | `_sellable_lines_domain` (`:172-173`) | `isSellableLine` in `lib/line.ts` | **Ported, verified**: reward lines are not sellable. Evidence: 1 test. |
| Editable on portal | `_can_be_edited_on_portal` (`:177-178`) | `canBeEditedOnPortal` in `lib/line.ts` | **Ported, verified**. Evidence: 1 test. |

## loyalty_card.py, loyalty_history.py, loyalty_program.py, loyalty_reward.py, account_move_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Default template | `loyalty_card._get_default_template` (`:20-26`) | `selectDefaultTemplate` in `lib/card.ts` | **Ported, verified**: the super template, else the fallback. The template lookup is the caller's. Evidence: `tests/card.test.ts`, 1 test. |
| Mail partner fields | `loyalty_card._mail_get_partner_fields` (`:28-31`) | `getMailPartnerFields` in `lib/card.ts` | **Ported, verified**: the order customer field is appended. Evidence: 1 test. |
| Mail author | `loyalty_card._get_mail_author` (`:33-38`) | `selectMailAuthor` in `lib/card.ts` | **Ported, verified**: the salesperson, else the order company, when the order company is in the current companies; else the super author. Evidence: 1 test. |
| Signature | `loyalty_card._get_signature` (`:40-41`) | `computeSignature` in `lib/card.ts` | **Ported, verified**: the salesperson signature when set. Evidence: 1 test. |
| Use count | `loyalty_card._compute_use_count` (`:43-50`) | `computeUseCount` in `lib/card.ts` | **Ported, verified** for the addition; the `_read_group` is the caller's. Evidence: 1 test. |
| Has source order | `loyalty_card._has_source_order` (`:52-53`) | `hasSourceOrder` in `lib/card.ts` | **Ported, verified**. Evidence: 1 test. |
| Archive card | `loyalty_card.action_archive` (`:55-59`) | `selectDraftCouponPointEntryIds` in `lib/card.ts` | **Partial**: the draft point entries to unlink are selected; the unlink and archive are the caller's. Evidence: 1 test, after `tests/test_loyalty.py:1395-1432`. |
| Order portal URL | `loyalty_history._get_order_portal_url` (`:9-12`) | `computeOrderPortalUrl` in `lib/card.ts` | **Ported, verified**: the sale order portal URL only for a sale order history. Evidence: 1 test. |
| Program order count | `loyalty_program._compute_order_count` (`:12-22`) | `computeOrderCount` in `lib/card.ts` | **Ported, verified**: an order counts once per program even when shared. The `_read_group` aggregate is the caller's. Evidence: 1 test. |
| Program total order count | `loyalty_program._compute_total_order_count` (`:24-27`) | `computeTotalOrderCount` in `lib/card.ts` | **Ported, verified**. Evidence: 1 test. |
| Discount product values | `loyalty_reward._get_discount_product_values` (`:9-13`) | `computeDiscountProductValues` in `lib/card.ts` | **Ported, verified**: the invoice policy is order. Evidence: 1 test. |
| Reward unlink | `loyalty_reward.unlink` (`:15-19`) | `planRewardUnlink` in `lib/card.ts` | **Ported, verified**: a single reward used by a sale line is archived. The archive/unlink is the caller's. Evidence: 1 test, after `tests/test_unlink_reward.py:40-61`. |
| Discount move lines | `account_move_line._get_discount_lines` (`:9-13`) | `selectDiscountLineIds` in `lib/card.ts` | **Ported, verified**: the super lines plus lines with a discount sale line. Evidence: 1 test. |
| Coupon points constraint | `sale_order_coupon_points._order_coupon_unique` (`:16-18`) | none | **Gap**: a database unique constraint on `(order_id, coupon_id)`. |

## Wizards, controllers and assets

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Coupon wizard apply | `sale.loyalty.coupon.wizard.action_apply` (`wizard/sale_loyalty_coupon_wizard.py:17-31`) | `planCouponWizardAction` in `lib/wizards.ts` | **Partial**: the invalid-order and error decisions and the reward union are ported; the action data lookup is the caller's. Evidence: `tests/wizards.test.ts`, 3 tests. |
| Claimable reward ids | `sale.loyalty.reward.wizard._compute_claimable_reward_ids` (`wizard/sale_loyalty_reward_wizard.py:29-38`) | `selectClaimableRewards` in `lib/claimable.ts` | **Partial**: the union of the claimable rewards is the caller's; the per-coupon selection is ported. |
| Selected product | `sale.loyalty.reward.wizard._compute_selected_product_id` (`:41-46`) | `computeSelectedProductId` in `lib/wizards.ts` | **Ported, verified**: only a product reward selects its first product. Evidence: 1 test. |
| Reward wizard apply | `sale.loyalty.reward.wizard.action_apply` (`:48-70`) | `selectCouponForReward`, `validateRewardWizard` in `lib/wizards.ts` | **Partial**: the coupon selection and the validation messages are ported; applying the reward and updating the programs are the caller's. Evidence: 2 tests. |
| Reward wizard cancel | `sale.loyalty.reward.wizard.action_cancel` (`:72-74`) | `selectUnusedCouponIds` in `lib/wizards.ts` | **Partial**: the coupons to unlink are selected; the unlink is the caller's. |
| Unlink unused coupons | `sale.loyalty.reward.wizard._unlink_unused_coupon_ids` (`:76-83`) | `selectUnusedCouponIds` in `lib/wizards.ts` | **Partial**: current-program coupons with entries and no reward line. Evidence: 1 test. |
| Gift card send | `GiftCard.send_gift_card` (`controllers/gift_card.py:11-39`) | `validateGiftCardSend`, `SINGLE_EMAIL_PATTERN` in `lib/wizards.ts` | **Partial**: the code/email/single-email validation is ported; email normalization, the template lookup and the mail send are Gaps. Evidence: 2 tests. |
| Portal page values | `CustomerPortal._sale_order_get_page_view_values` (`controllers/portal.py:7-11`) | none | **Gap**: controller; the loyalty data it adds is `computeLoyaltyData`. |
| Gift card interactions | `static/src/interactions/gift_card.js` | none | **Gap**: browser services (clipboard, RPC, notifications). |
| Static list quantity propagation | `static/src/sale_order_form_view/sale_order_static_list.js` | `shouldPropagateQuantity` in `lib/line.ts` | **Ported, verified**: a reward line does not propagate. Evidence: `tests/line.test.ts`, 1 test. |
| Manifest data and assets | `__manifest__.py` | none | **Gap**: views, data, security, assets and the uninstall hook. |

## Gaps

- **Storage and ORM/DML**: history creation, recomputation and removal;
  coupon creation, reuse and unlink; applied coupon and enabled rule writes;
  program locking; all reads and aggregates. These are the caller's (the
  database layer) and are not pure.
- **The `loyalty` addon**: none of `addons/loyalty` is ported in this repo. Its
  cards, rewards, rules, programs and history are represented as plain input
  values; `loyalty.history` award drawing and debt settlement are not
  modelled.
- **Tax engine aggregation**: `_discountable_order` and the tax-details
  grouping/rounding of `_get_reward_values_discount` stay with the tax engine
  (`@odoo/pkg-tax` covers `compute_all`); the discountable line total is
  ported from its output.
- **Currency conversion and rate selection**: `@odoo/pkg-currency`'s
  `convert` is the caller's; converted maximum, per-point and per-order
  amounts are inputs.
- **Mail and marketing**: templates, author, signature sending, coupon
  communication.
- **Controllers, portal, views, data, assets and translations**: not ported;
  all strings are English.
- **Browser interactions**: clipboard, RPC and notifications of the gift card
  interaction.
- **Randomness**: the random reward identifier is an input.

## Intentional differences

- Odoo's empty recordset and `False` are `null`; record ids are `bigint`.
- Odoo's `defaultdict` claimable result exposes accessed empty coupons; the
  rewrite returns only coupons that can claim a reward.
- `ClaimableReward` carries the reward's discount mode fields even when it is
  not a global discount, so the best-discount comparison takes plain values.
- Tax groups are caller-provided string keys instead of `account.tax`
  recordsets.
- The context `active_id` defaults and other field defaults stay with the
  caller.
