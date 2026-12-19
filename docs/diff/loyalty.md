# Loyalty

## Scope

Odoo 20 `loyalty` is the Coupons & Loyalty addon: loyalty programs with their
rules, rewards and communication plans, the coupons and loyalty cards and the
point movements recorded in their history, plus the generate and update-balance
wizards, the partner-merge bridge and the product/pricelist guards.

The rewrite adds `packages/addon-loyalty`: one root entry point,
`packages/addon-loyalty/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-loyalty` sits in tier 4, above `addon-account` (tier 3) and
`addon-product` (tier 2), matching the Odoo manifest's `account` and
`product` dependencies; it depends on `@odoo/pkg-currency` for the currency
conversion and the float helpers.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/loyalty/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-loyalty` and unit-tested; it does not
mean the ORM wiring, views, data, controllers or DML around it are ported.
Translated labels and messages are the English source text: translation is the
caller's. Recordset identities become plain ids and Odoo domains are returned in
prefix notation (`lib/domain.ts`), with the search left to the caller.

## Method mapping

### `loyalty.program` (`models/loyalty_program.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `20-29` | `applyProgramTypeDefaults` | **Ported**: program-type defaults override the base defaults only for requested fields. |
| Fields and SQL constraints | `30-192` | none | **Out of scope**: storage is in the database schema. |
| `_check_pricelist_currency` | `194-206` | `checkPricelistCurrency` | **Ported**: any pricelist currency different from the program currency returns the Odoo message. |
| `_check_date_from_date_to` | `207-215` | `checkDateFromDateTo` | **Ported**: start after end returns the Odoo message. |
| `_constrains_reward_ids` | `216-222` | `checkRewardIds` | **Ported**: a program without reward returns the Odoo message unless skipped by the context flag. |
| `_compute_total_order_count` | `223-225` | `computeTotalOrderCount` | **Ported**: always zero in this addon. |
| `_compute_coupon_count_display` | `226-234` | `computeCouponCountDisplay` | **Ported**: `"%i %s"` of the count and the item name. |
| `_compute_mail_template_id` | `235-239` | `computeMailTemplateId` | **Ported**: first non-empty plan template. |
| `_inverse_mail_template_id` | `240-257` | `planMailTemplateInverse` | **Ported** as a plan (clear, create or write): only gift cards and eWallets have the field. |
| `_compute_currency_id` | `258-262` | `computeCurrencyId` | **Ported**: company currency, else the current one. |
| `_compute_coupon_count` | `263-271` | none | **Gap**: a `_read_group` count over the card table belongs to the storage/read layer. |
| `_compute_is_nominative` | `272-278` | `computeIsNominative` | **Ported**. |
| `_compute_is_payment_program` | `279-283` | `computeIsPaymentProgram` | **Ported**. |
| `_compute_payment_program_discount_product_id` | `284-293` | `computePaymentProgramDiscountProductId` | **Ported**: first reward product for a payment program, else none. |
| `_program_items_name` | `294-306` | `PROGRAM_ITEMS_NAME` | **Ported** as a plain map. |
| `_program_type_default_values` | `307-514` | `programTypeDefaultValues` | **Ported**: product/mail template/xmlid/currency/uuid values are injected through `ProgramDefaultRefs`. The translated labels are English only. Odoo test: `test_loyalty.py` `test_loyalty_program_default_values`. |
| `_compute_from_program_type` | `515-524` | `planProgramTypeWrites` | **Ported** as the grouped write plan, first-seen group order. |
| `_compute_portal_point_name` | `525-531` | `computePortalPointName` | **Ported**: payment programs show the currency symbol. |
| `_get_valid_products` | `532-544` | `planValidProducts` | **Ported** for the decision: a truthy domain filters, a TRUE domain takes all but gift cards, gift-card rules with no constraint are skipped. `filtered_domain` stays in the caller. |
| `action_open_loyalty_cards` | `545-558` | none | **Out of scope**: window action. |
| `_unlink_except_active` | `559-563` | `checkProgramUnlink` | **Ported**: an active program may not be deleted. |
| `write` | `564-598` | `planActivePropagation` | **Partly ported**: the active-state propagation to rules, rewards, plans and discount products is planned. The `reward_ids` cache/context ordering is a **Gap** (ORM write sequencing). |
| `get_program_templates` | `599-657` | `getProgramTemplates` | **Ported** as data, English labels. |
| `create_from_template` | `658-683` | `getTemplateValues` | **Gap**: the values are ported; the returned window action is out of scope. |
| `_get_template_values` | `684-748` | `getTemplateValues` | **Ported**: the first sellable product is a ref. |
| `create` | `749-762` | `sanitizeProgramCreateValues` | **Ported**: `trigger_product_ids` is dropped unless gift card or eWallet. |

### `loyalty.reward` (`models/loyalty_reward.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `17-35` | `applyTypeDefaultsForModel` | **Ported**: the second command of the type's reward commands must be a create, whose values override requested fields. |
| `_get_discount_mode_select` | `36-45` | `getDiscountModeSelect` | **Ported** as selection tuples. |
| `_compute_display_name` | `46-50` | `computeRewardDisplayName` | **Ported**. |
| Fields and SQL constraints | `51-148` | `validateRewardConstraints` | **Out of scope** for storage; the three SQL constraints are ported as plain checks. |
| `_compute_reward_product_uom_id` | `150-154` | `computeRewardProductUomId` | **Ported**: first UoM. |
| `_find_all_category_children` | `155-161` | `findAllCategoryChildren` | **Ported**: depth first, root excluded. |
| `_get_discount_product_domain` | `162-179` | `getDiscountProductDomain` | **Ported**: OR of product/category-with-children/tag, AND the custom domain. `literal_eval` of the Char is the caller's (see below). |
| `_get_active_products_domain` | `180-195` | `getActiveProductsDomain` | **Ported** as the Odoo prefix domain. |
| `_compute_reward_product_domain` | `196-211` | `computeRewardProductDomain` | **Ported**: `"null"` when all discount products are computed, else the JSON domain. |
| `_compute_all_discount_product_ids` | `212-232` | `planAllDiscountProducts` | **Ported** as a plan: search the domain or take all products. |
| `_compute_multi_product` | `233-243` | `computeMultiProduct` | **Ported**: reward product plus non-combo tag products, deduplicated in order. Odoo test: `test_card_description_on_tag_change`. |
| `_search_reward_product_ids` | `244-254` | `searchRewardProductIds` | **Ported**: `in` only, other operators are NotImplemented (`null`). |
| `_compute_description` | `255-328` | `computeDescription` | **Ported**: gift/eWallet labels, product lists, `%g` amounts, mode, applicability, max amount. Translations are English. |
| `_compute_is_global_discount` | `329-337` | `computeIsGlobalDiscount` | **Ported**. |
| `_compute_user_has_debug` | `338-342` | `computeUserHasDebug` | **Ported**: the caller passes the group membership. |
| `_check_reward_product_id_no_combo` | `343-347` | `checkRewardProductIdNoCombo` | **Ported**. |
| `_create_missing_discount_line_products` | `348-354` | `getDiscountProductValues` | **Gap**: the product values are ported, the creation is an ORM write. |
| `create`, `write`, `_update_field_translations`, `unlink` | `355-391` | none | **Out of scope**: ORM writes, translation storage and unlink. |
| `_get_discount_product_values` | `392-404` | `getDiscountProductValues` | **Ported**: a service product per reward, no tax. |

### `loyalty.rule` (`models/loyalty_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `14-32` | `applyTypeDefaultsForModel` | **Ported**, same command rule as rewards. |
| `copy_data` | `33-40` | `copyRuleCode` | **Ported**: `" (copy)"` suffix unless the copy defaults set a code. |
| `_get_reward_point_mode_selection` | `41-50` | `getRewardPointModeSelection` | **Ported** as selection tuples. |
| Fields and SQL constraint | `51-102` | none | **Out of scope**: storage. |
| `_constraint_trigger_multi` | `104-116` | `checkRewardPointSplit` | **Ported**: split refused for both-applies and eWallet programs. |
| `_constrains_code` | `117-134` | `checkRuleCodeUniqueness` | **Ported**: batch duplicates, other active rules and coupon codes, with Odoo's messages. |
| `_compute_code` | `135-141` | `computeCode` | **Ported**: an automatic rule drops its code. |
| `_compute_mode` | `142-149` | `computeMode` | **Ported**: a code means with_code. |
| `_compute_user_has_debug` | `150-154` | `computeUserHasDebug` | **Ported** (shared helper). |
| `_get_valid_product_domain` | `155-168` | `getValidProductDomain` | **Ported**: OR of product/category (`child_of`)/tag, AND the custom domain. |
| `_get_valid_products` | `169-172` | none | **Gap**: the product search of the ported domain stays in the caller. |
| `_compute_amount` | `173-177` | `computeRuleAmount` | **Ported** through `@odoo/pkg-currency`'s `convert`: the caller supplies currencies, rates, company, day and target rounding. |

### `loyalty.card` (`models/loyalty_card.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_generate_code` | `17-21` | `generateCode` | **Ported**: `"044" + str(uuid4())[7:-18]`; the uuid is the caller's. |
| `_compute_display_name` | `22-26` | `computeCardDisplayName` | **Ported**. |
| Fields and SQL constraint | `27-57` | none | **Out of scope**: storage. |
| `_check_expiration_date` | `59-66` | `checkExpirationDate` | **Ported**: a past date returns the Odoo message. Odoo test: `test_card_write_with_past_expiration_date`. |
| `_contrains_code` | `67-77` | `checkCardCodeAgainstRules` | **Ported**: a coupon code equal to a with_code rule code is refused. |
| `_check_single_loyalty_card_per_partner` | `78-95` | `checkSingleLoyaltyCardPerPartner` | **Ported**: one loyalty card per partner and program. |
| `_compute_points` | `96-106` | `getPointsByCard` | **Gap** for the ORM read group; the point arithmetic is ported in `addon-loyalty/lib/history-points.ts`. |
| `_inverse_points` | `107-121` | `planPointsInverse` | **Ported** as the per-card differences (two-digit zero check); recording them is the history plan. Odoo test: `test_inverse_points_records_balance_difference_in_history`. |
| `_compute_points_display` | `122-126` | `formatPoints` | **Ported** through the format decision. |
| `_format_points` | `127-135` | `formatPoints` | **Ported**: currency format when the point name is the symbol, else integer or two decimals. Locale separators are inputs (en_US default). |
| `_compute_use_count` | `136-138` | `computeUseCount` | **Ported**: zero, override point. |
| `_search_points` | `139-155` | `searchPoints` | **Ported**: `>` and `=` only, `>` raw and `=` rounded at two digits; returns the `id in` domain. |
| `_get_default_template` | `156-161` | `getDefaultTemplate` | **Ported**: first creation plan template. |
| `_get_mail_author` | `162-167` | `getMailAuthor` | **Ported**: internal user, else company, else current company. |
| `_get_signature` | `168-171` | none | **Out of scope**: override hook with no body. |
| `_has_source_order` | `172-174` | `hasSourceOrder` | **Ported**: false override point. |
| `action_coupon_send` | `175-199` | none | **Out of scope**: mail composer window action. |
| `_send_creation_communication` | `200-232` | none | **Out of scope**: mail sending; the template choice is `getDefaultTemplate`. |
| `_send_points_reach_communication` | `233-266` | `selectPointsReachMilestone` | **Partly ported**: the highest crossed milestone selection is ported; mail sending is out of scope. Odoo test: `test_loyalty_mail`. |
| `create` | `267-272` | none | **Out of scope**: ORM create and mail. |
| `action_loyalty_update_balance` | `273-282` | none | **Out of scope**: window action. |
| `_adjust_points`, `_adjust_points_batch` | `283-313` | `getHistoryLinesValues` | **Gap**: the history line values are ported, the batched creation is an ORM write. |

### `loyalty.history` (`models/loyalty_history.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `FIFO_ORDER` | `11` | `compareFifo`, `sortFifo` | **Ported**: expiration ASC NULLS LAST, then points date, then id. |
| Fields and SQL constraints | `37-68` | `validateHistoryLine` | **Out of scope** for storage; the two SQL constraints are ported as checks. |
| `create` | `71-104` | `computeHistoryExpirationDate`, `planSettleOutstandingDebt` | **Partly ported**: the award expiration date and the debt settlement plan are ported; the ORM create, mail triggers and context flags stay in the caller. |
| `unlink` | `105-115` | `planSettleOutstandingDebt` | **Gap**: the settlement plan is ported, the unlink is an ORM write. |
| `_get_order_portal_url` | `116-119` | none | **Out of scope**: override returning false. |
| `_get_order_description` | `120-123` | none | **Gap**: browses the order record. |
| `_get_points_by_card` | `124-136` | `getPointsByCard` | **Ported**: balance per card in card order, zero without history. |
| `_get_points_data` | `137-163` | `getPointsData` | **Ported**: rows whose own or linked award expiration is not past, grouped sums per card. |
| `_get_points_left_per_award` | `164-190` | `getPointsLeftPerAward` | **Ported**: unexpired awards in FIFO order and what is left after linked consumption. |
| `_draw_points_from_awards` | `191-213` | `drawPointsFromAwards` | **Ported**: oldest first, one consuming line per award, returns the uncovered remainder. |
| `_settle_outstanding_debt` | `214-272` | `planSettleOutstandingDebt` | **Ported** as a plan: debts redrawn from awards, split per award, remainder kept; the create/unlink is the caller's. |
| `_get_history_lines_values` | `273-313` | `getHistoryLinesValues` | **Ported**: awards as one line, consumptions drawn from awards, uncovered remainder as an unlinked debt. |

### `loyalty.mail` (`models/loyalty_mail.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `1-29` | none | **Out of scope**: storage only; the model has no behavior. |

### Product and partner bridges

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `product.pricelist.action_archive` | `models/product_pricelist.py:10-25` | `checkPricelistArchive` | **Ported**: an active program using the pricelist blocks archiving, with the Odoo message. Odoo test: `test_prevent_archive_pricelist_linked_to_program`. |
| `product.product.write` (archive guard) | `models/product_product.py:10-34` | `checkProductArchive` | **Ported**: an active reward using the product blocks archiving. Odoo tests: `test_prevent_archiving_product_linked_to_active_loyalty_reward`, `test_prevent_archiving_product_used_for_discount_reward`. |
| `product.product._unlink_except_loyalty_products` | `models/product_product.py:36-52` | `checkLoyaltyProductUnlink` | **Ported**: gift card/eWallet products may not be deleted. |
| `product.template.create` | `models/product_template.py:11-18` | none | **Out of scope**: sets a binary image from the module assets. |
| `product.template._unlink_except_loyalty_products` | `models/product_template.py:20-33` | `checkLoyaltyProductUnlink` | **Ported**: same guard through the template's variant. |
| `res.partner.loyalty_card_count` | `models/res_partner.py:9-14` | none | **Out of scope**: stored compute field. |
| `res.partner._compute_count_active_cards` | `models/res_partner.py:16-41` | `computeActiveLoyaltyCardCounts` | **Ported**: company, partner hierarchy, points, active program and expiration filters, then the count rolls up to ancestors. |
| `res.partner.action_view_loyalty_cards` | `models/res_partner.py:43-48` | none | **Out of scope**: window action. |

### Wizards

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `loyalty.generate.wizard._get_partners` | `wizard/loyalty_generate_wizard.py:42-51` | `getPartnersPlan` | **Ported** as a plan: selected mode searches, customers and tags are ORed, no criterion is TRUE. |
| `_compute_confirmation_message` | `:53-65` | `computeConfirmationMessage` | **Ported**: Odoo format, Python float text and `%i` customer number. |
| `_compute_coupon_qty` | `:66-73` | `computeCouponQty` | **Ported**. |
| `_compute_will_send_mail` | `:74-81` | `computeWillSendMail` | **Ported**. |
| `_get_coupon_values` | `:82-89` | `getCouponValues` | **Ported**. |
| `generate_coupons` | `:90-116` | `validateGenerateCoupons` | **Partly ported**: the validation is ported; card/history creation and mail sending stay in the caller. |
| `loyalty.card.update.balance.action_update_card_point` | `wizard/loyalty_card_update_balance.py:16-23` | `planBalanceUpdate` | **Ported**: negative or unchanged balance refused, else the difference and description. |
| `base.partner.merge.automatic.wizard._update_foreign_keys` | `wizard/base_partner_merge.py:7-10` | none | **Gap**: the base wizard's ORM foreign-key update is not ported. |
| `_merge_loyalty_cards` | `:12-41` | `planMergeLoyaltyCards` | **Ported** as a plan: nominative programs, destination card or first card survives, the others' history moves and they are archived. Odoo test: `test_merge_loyalty_cards`. |

## Deliberate differences and gaps

- **Translations**: Odoo wraps labels in `env._`; the port returns the English
  source terms and messages. The translation layer owns translated storage
  (see [Modern schema](modern-schema-rewrite.md)).
- **Char domains**: `discount_product_domain` and `product_domain` are Python
  literals in Odoo. The port takes them already parsed (`Domain | null`);
  `ast.literal_eval` stays in the caller. The mail and work-entry packages
  have their own parsers.
- **ORM searches and read groups**: `_get_valid_products`,
  `_get_valid_products` of the rule, `_compute_all_discount_product_ids`,
  `_compute_coupon_count` and the partner read group return domains or plans;
  the database query is the caller's.
- **Locale currency formatting**: `_format_points` delegates to Odoo's
  language-aware `format_amount`. The port implements the same layout with
  en_US separators by default and accepts the separators as inputs.
- **Odoo recordset `[:1]`/union semantics** are modeled as first non-empty
  value and ordered deduplication.
- **Out of scope**: ORM creates/writes/unlinks, mail templates and sending,
  UTM, views, menus, data and demo XML, security, assets, controllers, reports
  and the portal.

## Evidence

- `packages/addon-loyalty/tests/program.test.ts`, `program-templates.test.ts`,
  `reward.test.ts`, `reward-domains.test.ts`, `rule.test.ts`,
  `history-points.test.ts`, `history-lines.test.ts`, `card.test.ts`,
  `wizard.test.ts` and `merge-guards-partner.test.ts`: 111 tests.
- Odoo test names cited above are from
  `addons/loyalty/tests/test_loyalty.py` at the pinned commit.
