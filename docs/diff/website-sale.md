# Website sale behavior

Pure `website_sale` behavior lives in `packages/addon-website-sale/lib/` and is
exported from `@odoo/addon-website-sale`. The functions take plain values: no
ORM, recordset, request, database or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/website_sale/...` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

This addon depends, in Odoo, on `website`, `sale`, `website_payment`,
`website_mail`, `portal_rating`, `digest`, `delivery` and `html_builder`
(`__manifest__.py`). The port keeps only the pure decisions and takes every
value those addons would provide as an input.

## Seams

- **Records are plain facts.** Odoo reads `self` recordsets and the
  environment; the ports take small interfaces named after the fields they
  mirror (`CheckoutStep`, `PricelistFacts`, `CartLineFacts`, …).
- **Taxes and currency are callbacks.** `_apply_taxes_to_price`
  (`product_template.py:1228-1265`) and `tax_ids.compute_all` are supplied by
  the caller: `applyTaxes`, `computeAll`, `convert` and `compareAmounts` are
  function inputs. This keeps the decisions independent of `pkg-tax` and
  `pkg-currency`; the callers can cross those seams.
- **Search domains are data.** ORM `search` calls are modeled as predicates
  over lists (`filterCheckoutSteps`, `getBreadcrumbCheckoutSteps`, …) and the
  Odoo domains that matter for evidence are returned as
  `OdooDomainTerm[]` (`getWebsitePricelistsDomain`, `getOrderLookupDomain`).
- **The web layer is out of scope.** Controllers, routes, QWeb templates,
  snippets, assets, tours and JS interactions (`controllers/`, `templates/`,
  `static/`) are not ported.
- **ORM writes and side effects are out of scope.** Mail templates, chatter
  posts, UTM wiring, session writes and record creates are not ported; the
  ports return the values or plans those writes would consume.

## `website.checkout.alert.mixin`

Source: `models/website_checkout_alert_mixin.py:16-59`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_add_alert` | `31-44` | `addCheckoutAlert` | **Ported**: severity sequence (`danger` 0, `warning` 500, `info` 1000) and `bisect_right` insertion after same-level alerts. Returns a new list instead of writing the field. Evidence: `tests/checkout-alerts.test.ts`. |
| `_get_alerts` | `46-48` | `getCheckoutAlerts` | **Ported**. |
| `_join_alert_messages` | `50-53` | `joinCheckoutAlertMessages` | **Ported**: messages joined by a blank line. |
| `_get_max_alert_level` | `55-59` | `getMaxCheckoutAlertLevel` | **Ported**: the first (ordered) alert level, `info` by default. |
| `_clear_alerts` | `61-62` | `clearCheckoutAlerts` | **Ported**: the cleared field value is `false`. |
| `_add_info_alert`, `_add_warning_alert`, `_add_danger_alert` | `24-29` | `addCheckoutAlert` with the level | **Ported** as the level argument; the thin wrappers are not duplicated. |

## `website.checkout.step`

Source: `models/website_checkout_step.py:27-178`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_step_by_href` | `27-33` | `getStepByHref` | **Ported**: href and website match plus the optional additional predicate (the `search(..., limit=1)` halves). Evidence: `tests/checkout-steps.test.ts`. |
| `_get_next_steps` | `35-46` | `getNextSteps` | **Ported**: greater sequence, same website, ordered ascending, limit after ordering. |
| `_get_previous_steps` | `48-59` | `getPreviousSteps` | **Ported**: smaller sequence, ordered descending. |
| `validate_checkout_progress` | `61-78` | `validateCheckoutProgress` | **Ported**: previous steps checked in ascending sequence, stops at the first redirect, keeps the alerts collected so far. |
| `_validate_completion` | `80-95` | `checkCheckoutStepCompletion` | **Ported**: dispatch on `/shop/cart`, `/shop/address`, `/shop/checkout`, `/shop/payment`; other hrefs return nothing. |
| `_check_shop_cart_completion` | `103-118` | `checkShopCartCompletion` | **Ported**: no order redirects to `/shop`; public user with mandatory account to the login redirect; a cart not ready stays on `/shop/cart`. |
| `_check_shop_address_completion` | `120-151` | `checkShopAddressCompletion` | **Ported**: anonymous cart, incomplete editable delivery address (with the warning and delivery tab URL), incomplete editable billing address. Evidence: `tests/checkout-steps.test.ts`. |
| `_check_shop_checkout_completion` | `153-162` | `checkShopCheckoutCompletion` | **Ported**. |
| `_check_shop_payment_completion` | `164-178` | `checkShopPaymentCompletion` | **Ported**: commitment date first, then changed taxes/prices. |

## Checkout breadcrumb (`website`)

Source: `models/website.py:1106-1190`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_checkout_step_values` | `1106-1128` | `getCheckoutStepValues` | **Ported**: `/shop/address` is looked up as `/shop/checkout`; current, previous, next and next href are returned. Evidence: `tests/checkout-breadcrumb.test.ts`. |
| `_get_next_breadcrumb_step_href` | `1148-1158` | `getNextBreadcrumbStepHref` | **Ported**: no href for the address step; `?try_skip_step=true` for checkout. |
| `_get_breadcrumb_checkout_steps_domain` | `1168-1171` | `getBreadcrumbCheckoutSteps` | **Ported** as the predicate: allowed steps AND `show_in_breadcrumb`, ordered by sequence. |
| `_get_allowed_checkout_steps_domain` | `1173-1177` | `getAllowedCheckoutSteps` | **Ported**: website, published, and the extra-info step only when the cart has a restricted category. |
| `_cart_has_extra_step_category` | `1179-1188` | `cartHasExtraStepCategory` | **Ported**: no restricted category means true; otherwise a cart category must match `child_of`. The `child_of` resolution is the caller's `isChildOf`. |
| `_get_checkout_step`, `_get_checkout_step_id`, `_get_next/previous_breadcrumb_step` | `1130-1146` | the lookups inside `getCheckoutStepValues` | **Ported** as list lookups; the ORM cache decorator is out of scope. |

## `product.public.category`

Source: `models/product_public_category.py:44-245`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_not_in_shop` | `92-98` | `computeNotInShop` | **Ported**: inherit the parent flag, default false at the root. Evidence: `tests/public-category.test.ts`. |
| `_compute_parents_and_self` | `100-109` | `computeParentsAndSelf` | **Ported**: `parent_path` split without its trailing part, or the record itself. |
| `_compute_display_name` | `113-126` | `computeCategoryDisplayName` | **Ported**: `" / "` join with `New` for a missing name; `show_parent_categories=false` falls back to the base display name (the record's own name). |
| `_compute_website_url` | `128-141` | `computeCategoryWebsiteUrl`, `buildCategoryWebsiteUrl` | **Ported**: last five slugs; only categories with an id, and for non-internal users only published ones. The slug function is an input. |
| `_search_has_published_products` | `143-170` | `expandParentPaths` | **Partially ported**: the `parent_path` expansion (SQL `unnest(string_to_array(left(parent_path, -1), '/'))`) is ported; the operator guard and the search domain are the caller's. |
| `_search_get_detail` | `172-209` | `getPublicCategorySearchDetail` | **Ported** for the static mapping, order decision and sequence; `base_domain` and `group_name` are inputs. |
| `_search_render_results` | `211-223` | `renderPublicCategorySearchResult` | **Ported**: category URL, `image_128` URL and parent breadcrumb. |
| `get_available_snippet_categories` | `190-214` | `formatSnippetCategory` | **Partially ported**: the `name (count)` formatting and the drop of rows without a parent category are ported; `_read_group` is the caller's. |
| `_get_available_category_domain` | `216-232` | `isAvailableSnippetCategory` | **Ported**: website (or generic) categories; non-designers see only published ones. |
| `_default_sequence`, `_compute_is_published`, `_compute_has_published_products` | `14-18, 80-90, 143-149` | none | **Gap**: they need searches and the website product domain; `is_published` is simply the published-products flag and the default sequence is the last sequence plus five (or 10,000). |

## `product.pricelist`

Sources: `models/product_pricelist.py:28-129` and `models/website.py:566-692`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_website` | `product_pricelist.py:28-35` | `getDefaultWebsiteId` | **Ported**: the first website of the effective company. Evidence: `tests/pricelist-availability.test.ts`. |
| `_is_available_on_website` | `product_pricelist.py:82-103` | `isPricelistAvailableOnWebsite` | **Ported**: company match, website-specific active list, or generic selectable/coded list. |
| `_is_available_in_country` | `product_pricelist.py:105-109` | `isPricelistAvailableInCountry` | **Ported**: the country code must be in the resolved country groups. |
| `_get_website_pricelists_domain` | `product_pricelist.py:111-129` | `getWebsitePricelistsDomain` | **Ported** as the exact domain. |
| `_get_pl_partner_order` | `website.py:566-635` | `selectWebsitePricelistIds` | **Ported**: GeoIP country-group lists first, then the website list (country-restricted ones skipped when a country is known), then the logged-in partner list; sorted by `sequence, id, name` and returned as ids. |
| `get_pricelist_available` | `website.py:637-680` | `selectWebsitePricelistIds` | **Partially ported**: the feature-group gate, request session/GeoIP inputs and browsing are the caller's; the selection itself is ported. |
| `is_pricelist_available` | `website.py:682-690` | membership in `selectWebsitePricelistIds` | **Ported** as a caller-side `includes`; no separate function. |
| `_get_geoip_country_code` | `website.py:692-693` | `countryCode` input | **Out of scope**: request/GeoIP. |
| `_check_websites_in_company` | `product_pricelist.py:57-73` | none | **Gap**: a constraint; it raises when the website's company differs from the pricelist company. |

## `product.ribbon`

Sources: `models/product_ribbon.py:106-170` and `models/product_template.py:1833-1860`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_css_classes` | `product_ribbon.py:106-125` | `getRibbonCssClasses` | **Ported**: style class then position class. Evidence: `tests/product-ribbon.test.ts`. |
| `_is_applicable_for` | `product_ribbon.py:127-170` | `isRibbonApplicableFor` | **Ported**: sale price comparisons and discount flag, new period against the publish date, sold-out product. |
| `_check_assign` | `product_ribbon.py:92-104` | none | **Gap**: a uniqueness constraint over automatic assign types; the caller owns the data. |
| `_get_ribbon` | `product_template.py:1833-1860` | `selectRibbon` | **Ported**: variant ribbon, then template ribbon, then the first applicable automatic ribbon. The automatic ribbon search is an input. |

## `product.wishlist`

Source: `models/product_wishlist.py:27-96`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `current` | `27-54` | `selectCurrentWishlist` | **Ported**: session wishes for the public user, partner and website wishes otherwise, then published products with sellable variants; without request or website the recordset is returned unchanged. Evidence: `tests/wishlist.test.ts`. |
| `_add_to_wishlist` | `31-54` | `prepareWishlistItemValues` | **Ported** as values; the create is the caller's. |
| `_check_wishlist_from_session` | `56-72` | `planSessionWishlistMerge` | **Ported** as a plan: duplicated session wishes unlinked, the rest assigned to the partner, session key cleared. |
| `_gc_sessions` | `74-88` | `getWishlistGcCutoff` | **Partially ported**: the five-week cutoff is ported; the unlink domain (`create_date < cutoff`, no partner) is applied by the caller. |
| `product.product._is_in_wishlist` | `product_product.py:345-350` | `isInWishlist` | **Ported** as membership of the current product ids. |

## `withdrawal.request`

Source: `models/withdrawal_request.py:16-160`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_form_input_filter` | `24-49` | `normalizeWithdrawalFormInput` | **Ported**: order resolution from reference and email, order id kept, reference removed, recipient emails from the params, log message built from labeled string fields. The create-time mail/chatter side effects are out of scope. Evidence: `tests/withdrawal.test.ts`. |
| `_find_order_by_ref_and_email` | `55-75` | `getOrderLookupDomain` | **Ported** as the exact domain (case-insensitive escaped reference and email, confirmed state, company, website or generic). The search itself is the caller's. |
| `_blacklisted_fields` | `77-88` | `getWithdrawalBlacklistedFields` | **Ported** with `MAGIC_COLUMNS`. |
| `_send_confirmation_customer`, `_notify_withdrawal_request`, `_log_mail_sent_to_customer` | `90-147` | none | **Out of scope**: mail templates, rendering, sending and chatter posts. |
| `_gc_withdrawal_requests` | `149-152` | `getWithdrawalGcCutoff` | **Partially ported**: the one-hour cutoff is ported; the unlink is the caller's. |
| `Website._get_website_form_signature_fields` | `154-160` | `getWebsiteFormSignatureFields` | **Ported**. |

## Attribute display (`product.template.attribute.line` / `.value`)

Sources: `models/product_template_attribute_line.py:11-59` and
`models/product_template_attribute_value.py:11-50`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_single_value_for_display` | `product_template_attribute_line.py:13-31` | `prepareSingleValueForDisplay` | **Ported**: single-value non-custom lines grouped by attribute in first-seen order. Evidence: `tests/attribute-display.test.ts`. |
| `_prepare_categories_for_display` | `product_template_attribute_line.py:33-59` | `prepareCategoriesForDisplay` | **Ported**: single custom lines dropped, categories in model order, uncategorized group last. |
| `_get_extra_price` | `product_template_attribute_value.py:11-20` | `computeAttributeValueExtraPrice` | **Ported** with conversion and tax callbacks: hidden/zero extra is 0, conversion when the target currency differs from the template's, then taxes. |
| `_split_standard_from_custom_attributes` | `product_template_attribute_value.py:22-50` | `splitStandardFromCustomAttributes` | **Ported**: known external identifiers lowercased into `direct`, other identified values into `others`, unidentified values dropped. |

## `sale.order`

Source: `models/sale_order.py:282-291, 1125-1600`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_non_delivery_lines` | `282-284` | `getNonDeliveryLines` | **Ported**. Evidence: `tests/cart-quantities.test.ts`. |
| `_get_update_prices_lines` | `286-288` | `getUpdatePricesLines` | **Ported**: donation lines excluded. |
| `_get_amount_total_excluding_delivery` | `290-291` | `getAmountTotalExcludingDelivery` | **Ported**: sum of `price_total` of non-delivery lines. |
| `_has_deliverable_products` | `1125-1132` | `hasDeliverableProducts` | **Ported**: at least one product line and not only services. Evidence: `tests/cart-readiness.test.ts`. |
| `_get_preferred_delivery_method` | `1141-1163` | `getPreferredDeliveryMethod` | **Ported**: current method if compatible, partner default, first available. |
| `_is_anonymous_cart` | `1257-1266` | `isAnonymousCart` | **Ported**: the order partner is the website public user partner. |
| `_is_cart_ready_for_checkout` | `1277-1325` | `isCartReadyForCheckout` | **Ported**: prevented lines, empty cart, stock availability and minimum quantities, each with the order and line alerts. |
| `_is_cart_ready_for_payment` | `1327-1346` | `isCartReadyForPayment` | **Ported**. |
| `_is_cart_ready_for_delivery` | `1348-1363` | `isCartReadyForDelivery` | **Ported**: missing or vanished delivery method as blocking alerts. |
| `_get_prevented_sale_lines` | `1365-1380` | `getPreventedSaleLines` | **Ported**: sellable lines whose validity check raises. |
| `_is_commitment_date_valid` | `1382-1409` | `isCommitmentDateValid` | **Ported**: any allowed date is acceptable; otherwise the first allowed date is written and a blocking alert explains it. |
| `_update_cart_taxes_and_prices` | `1411-1426` | none | **Gap**: needs the tax and price recompute (`_recompute_taxes`, `_recompute_prices`, delivery rates) and a currency comparison; only the "prices changed" alert decision is described in the ledger. |
| `_has_blocking_alerts`, `_add_blocking_alert`, `_clear_alerts` | `1428-1440` | `addCheckoutAlert(..., { blocking: true })`, `clearCheckoutAlerts` | **Ported** through the alert helpers; the order/line field writes are the caller's. |
| `_get_cart_and_free_qty`, `_get_free_qty` | `1508-1544` | `getCartQuantity` plus the free quantity input | **Partially ported**: the cart quantity is ported; the free quantity is `website._get_product_available_qty` (stock), an input. |
| `_get_cart_qty` | `1522-1541` | `getCartQuantity` | **Ported**: empty order is 0, product lines summed through the UoM conversion callback, excluded line skipped. |
| `_get_remaining_minimum_qty` | `1546-1563` | `getRemainingMinimumQty` | **Ported**: no minimum is 0, capped at 0, converted without rounding when the UoM differs, then Odoo `float_round` UP. `roundUpAwayFromZero` ports that rounding. |
| `_all_product_available` | `1565-1569` | `allProductAvailable` | **Ported**: no line is available, any sold-out product is not. |
| `_cart_add`, `_cart_find_product_line`, `_cart_update_line_quantity`, `_cart_update_order_line`, `_prepare_order_line_values`, `_verify_updated_quantity`, `_check_combo_quantities`, `_verify_cart` | `515-1005` | none | **Out of scope**: ORM creates/writes, stock reservations, combo line splitting and the request/context plumbing. The pure quantity helpers they call are ported. |
| `_get_order_tracking_info`, `_get_order_tracking_items`, `_get_order_tracking_lines`, `_get_order_line_tracking_data` | `293-352` | none | **Gap**: GA4 payload assembly needs product/category display data; the pieces are not ported in this slice. |
| `_compute_*` (assigned website, website lines, delivery amount, cart info, abandoned cart, signature, payment term, pricelist, user, journal) | `69-211` | none | **Gap**: they read the website, partner, company and configuration records. |
| `retrieve_ecommerce_dashboard` | `1442-1500` | none | **Out of scope**: database aggregates. |
| `_create_cart`, `_prepare_sale_order_values`, `_set_delivery_method`, `_get_delivery_methods` | `715-752`, `1165-1208` | none | **Out of scope**: request/cart creation, carrier rate calls and searches. |

## `sale.order.line`

Source: `models/sale_order_line.py:11-265`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name_short` | `22-35` | `computeNameShort` | **Ported**: product display name, else first description line. Evidence: `tests/sale-line.test.ts`. |
| `get_description_following_lines` | `37-38` | `getDescriptionFollowingLines` | **Ported** as `splitlines`. |
| `_get_line_header` | `43-47` | `getLineHeader` | **Ported**. |
| `_get_order_date` | `49-55` | `getOrderDate` | **Ported**: a draft website cart uses now. |
| `_get_displayed_unit_price` | `57-65` | `getDisplayedUnitPrice` | **Ported** with a `computeAll` callback: website tax display selects excluded/included, combo lines use the ignore-combo price. |
| `_get_displayed_quantity` | `86-90` | `getDisplayedQuantity` | **Ported**: Python `round` is half-even (`roundHalfEven`) and whole values become integers. |
| `_is_reorder_allowed` | `92-99` | `isReorderAllowed` | **Ported**. |
| `_get_cart_display_price` | `101-108` | `getCartDisplayPrice` | **Ported**: subtotal or total depending on the website. The `_get_lines_with_price` filter is the caller's. |
| `_should_show_strikethrough_price` | `132-141` | `getStrikethroughPrice` | **Ported**: the Python `and` chain keeps its value (zero discount, false, or the displayed price). |
| `_is_sellable` | `143-152` | `isSellable` | **Ported**: product, published, not delivery. |
| `_get_minimum_qty_reached_message` | `181-189` | `getMinimumQtyReachedMessage` | **Ported**, English only. |
| `_get_max_line_qty` | `191-193` | `getMaxLineQty` | **Ported**. |
| `_get_max_available_qty` | `195-208` | `getMaxAvailableQty` | **Partially ported**: the tightest free-minus-cart minimum is ported; stock/free quantities are inputs. |
| `_get_shop_warning_stock` | `210-220` | `getShopWarningStock` | **Ported**, English only, with Python `%g` formatting (`formatOdooGeneral`). |
| `_get_shop_warning_minimum_qty` | `222-230` | `getShopWarningMinimumQty` | **Ported**, English only. |
| `_show_line_in_cart` | `263-265` | `showLineInCart` | **Ported**. |
| `_check_availability`, `_check_minimum_qty` | `232-261` | `availabilityOk` / `minimumQtyOk` inputs of `isCartReadyForCheckout` | **Partially ported**: the boolean branch and alert decision are in the cart check; the line quantities are inputs. |
| `_get_selected_combo_items` | `67-84` | none | **Gap**: needs linked lines and custom attribute value records. |
| `_check_validity` | `110-130` | `validityThrows` input | **Partially ported**: the cart decides on the raised outcome; the `website._prevent_product_sale` decision itself is not ported (see below). |
| `_get_minimum_line_quantity` | `171-179` | `getRemainingMinimumQty` | **Ported** through the order helper. |
| `_compute_is_donation`, `_compute_price_unit`, `_compute_discount` | `154-169` | none | **Gap**: product donation flag and pricelist recomputation boxing. |

## Product feed and Google Merchant Center

Sources: `models/product_feed.py:63-410`, `utils.py` and `const.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `gmc_format_price` | `utils.py` | `formatGmcPrice` | **Ported**: rounded amount and currency name. Evidence: `tests/product-feed.test.ts`. |
| `_compute_url` | `product_feed.py:73-88` | `computeFeedUrl` | **Ported** for the `gmc` target; another target raises like Odoo's `NotImplementedError`. |
| `_compute_lang_id` | `90-93` | `computeFeedLangId` | **Ported**: the website default when unset. |
| `_get_feed_product_domain` | `186-193` | none | **Gap**: the basic feed domain is `type in (consu, combo)` AND the website product domain; the category `child_of` filter is the caller's. |
| `_get_feed_products` | `195-255` | none | **Out of scope**: search, hard limit and manager notification. |
| `_prepare_gmc_identifier` | `257-269` | `prepareGmcIdentifier` | **Ported**. |
| `_prepare_gmc_image_links` | `271-288` | `prepareGmcImageLinks` | **Ported**: empty main link without an image, at most ten extra images, URLs joined to the base. |
| `_prepare_gmc_price_info` | `290-344` | `prepareGmcPriceInfo` | **Partially ported**: prevented sales are dropped, list/sale price and effective dates are formatted, and the supported base measure is multiplied. The combination info (pricelist, taxes, discount dates) is an input. |
| `_prepare_gmc_weight_info` | `346-360` | `prepareGmcWeightInfo` | **Ported**. |
| `_prepare_gmc_stock_info` | `362-364` | `prepareGmcStockInfo` | **Ported**. |
| `_prepare_gmc_additional_info` | `366-410` | `prepareGmcAdditionalInfo` | **Ported**: direct/other attribute pairs, bundle flag, five categories with `>` separators, five custom labels, item group for multi-variant templates. Sorting by sequence is the caller's. |
| `_prepare_gmc_items` | `160-184` | none | **Gap**: the product mapping loop (filter on possible variants and non-empty price info) is the caller's; every field helper it calls is ported. |
| `_render_gmc_feed`, `_render_and_cache_compressed_gmc_feed`, `_check_product_limit`, `action_invalidate_cache` | `95-158`, `247-255` | none | **Out of scope**: QWeb rendering, gzip caching, locking and count searches. |

## `product.template` and `product.product` pricing helpers

Sources: `models/product_template.py:773-975, 1177-1265, 1833-2008`,
`models/product_product.py:136-600`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_apply_taxes_to_price` | `product_template.py:1228-1265` | `applyTaxes` callback in the ports | **Gap**: the tax-included adaptation and `compute_all` cross the tax seam; the ports that need it take a callback. |
| `_get_sales_prices` | `product_template.py:773-835` | none | **Gap**: it needs the pricelist rule engine, pricelist item discounts, comparison-price group and product UoM prices. The decision structure is documented here for a later slice. |
| `_get_combination_info`, `_get_additional_combination_info` | `product_template.py:854-1175` | none | **Gap**: they compose pricelist, taxes, attributes, UoM, stock and availability; too many seams for this slice. |
| `_get_ribbon` | `product_template.py:1833-1860` | `selectRibbon` | **Ported** (see the ribbon table). |
| `_get_product_url` | `product_template.py:1880-1902` | none | **Gap**: needs slugging and attribute grouping. |
| `_has_multiple_uoms`, `_get_available_uoms`, `_get_main_uom`, `_is_sold_out` | `product_template.py:1929-2006` | none | **Gap**: UoM configuration and website-restricted UoMs; `isSoldOut` is a ribbon input. |
| `_get_images`, `_is_sold_out`, `_get_free_qty`, `_get_max_quantity`, `_can_add_to_stock_notifications` | `product_product.py:136-151, 447-503, 570-579` | `freeQuantity` / `isSoldOut` inputs | **Partially ported**: the pure decisions are inputs to the cart and ribbon ports; the stock searches are not ported. |
| `_prepare_categories_for_display` | `product_product.py:351-386` | `prepareCategoriesForDisplay` (line version) | **Partially ported**: the attribute-line grouping is ported; the per-product comparison matrix is a gap. |
| `_split_standard_from_custom_attributes` | `product_product.py:562-564` | `splitStandardFromCustomAttributes` | **Ported**. |
| `_is_add_to_cart_allowed`, `_is_published`, `_is_purchasable`, `_is_donation` | `product_product.py:166-190, 439-445` | none | **Gap**: they need website access, the product domain and the donation record; used as inputs where relevant. |

## `website` settings and snippets

Source: `models/website.py:332-1300`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_pricelist_ids`, `_compute_pricelist_id`, `_inverse_pricelist_id` | `332-353` | none | **Gap**: website/pricelist configuration records. |
| `_compute_tax_display`, `_compute_show_line_subtotals_tax_selection` | `369-384` | `websiteTaxDisplay` input | **Partially ported**: the chosen display is an input to the cart and line ports. |
| `_get_product_sort_mapping` | `386-390` | none | **Out of scope**: shop UI ordering. |
| `_prevent_product_sale` | `1197-1221` | none | **Gap**: the zero-price and category prevention decision belongs to `_check_validity`; the cart port takes its outcome (`validityThrows`). |
| `_get_product_image_ratio_classes`, `_get_product_image_ratio_height` | `1238-1266` | none | **Out of scope**: design classes for templates. |
| `_get_basic_feed_product_domain`, `_default_feed_is_valid`, `_populate_product_feeds` | `1268-1286` | none | **Gap**: depends on the website product domain and product counts. |
| `_get_product_available_qty` | `1288-1297` | free quantity input | **Gap**: `product._get_free_qty` (stock) is not ported. |
| `has_ecommerce_access` | `1190-1192` | none | **Gap**: a user/website setting decision; trivially `not (public and access == logged_in)`. |
| `_create_checkout_steps`, `_get_checkout_step*`, breadcrumb methods | `1094-1190` | `getCheckoutStepValues` and the breadcrumb predicates | **Partially ported**: the breadcrumb selection is ported; creating steps and caching are out of scope. |

## Modules with no pure model behavior

- `product_feed`, `product_image`, `product_document`, `product_tag`,
  `product_attribute_category`, `website_track`, `res_users`, `res_groups`,
  `website_menu`, `ir_http`, `account_move`, `payment_transaction`,
  `delivery_carrier`, `res_partner`, `res_company`, `crm_team`, `digest` and
  `res_config_settings`: mostly fields, relations, view helpers, HTTP routing,
  invitations or configuration. Their pure pieces are listed above when they
  feed a ported decision; the rest stays out of scope.
- `models/website_snippet_filter.py`: the dynamic snippet filter reads and
  matches products through the ORM; no slice was ported. **Gap**.
- `models/theme_utils.py`, `models/product_image.py`, `models/product_document.py`:
  presentation and attachment helpers. **Out of scope** for this slice.

## Intentional differences

- Odoo mutates records (`record.alerts = ...`, `self.commitment_date = ...`);
  the ports return new values or plans.
- Alerts are plain objects. `blocking` is kept as an extra key, matching
  `_add_blocking_alert(message, blocking=True)`.
- Messages are English: the `env._` translations are not ported.
- Domains are arrays of tuples and operators, not executable ORM domains.
- Dates are JavaScript `Date`s; the Odoo naive-UTC conversions are documented
  at each function (`formatGmcEffectiveDate`, `isCommitmentDateValid`).
- `%g` and Python `round` are reproduced for the display helpers
  (`formatOdooGeneral`, `roundHalfEven`) including half-even rounding.

## Verified versus unknown

**Verified** by `packages/addon-website-sale/tests/` (192 tests, 309 expects
across 13 files): alert ordering and readers, checkout step navigation and
completion redirects, breadcrumb selection and skip hrefs, public category
display/URL/search helpers, pricelist availability, domain and selection,
ribbon classes and assignment, wishlist current/merge/gc/values, withdrawal
order lookup and form normalization, attribute display grouping and extra
price, cart readiness/stock/minimum/delivery/commitment checks, cart quantity
helpers and Python rounding, cart line display helpers, and GMC price/image/
identifier/attribute values.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, request
and session state, translations, the actual pricelist rule engine and tax
computation, stock availability, carrier rates, QWeb rendering, and the values
in an installed database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/website_sale/models/`,
`odoo-old/addons/website_sale/tests/`, `odoo-old/addons/website_sale/const.py`,
`odoo-old/addons/website_sale/utils.py`, and the tests under
`packages/addon-website-sale/tests/`.