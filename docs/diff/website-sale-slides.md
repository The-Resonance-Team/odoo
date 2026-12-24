# Sell courses bridge (website_sale_slides)

## Scope

Odoo 20 `website_sale_slides` ("Sell Courses", depends on `website_slides` and
`website_sale`) sells courses as products: it extends `product.product`,
`product.template`, `sale.order`, `sale.order.line` and `slide.channel`,
patches three frontend interactions, and adds controllers, views, demo data
and translations.

The behavior lives in `packages/addon-website-sale-slides` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs`: tier 3, above `addon-slides` (tier 2), which it
imports for the `_product_id_check` validator. `package.json` also declares
`@odoo/pkg-currency`, used by `formatAmount` for `res.currency.round`.
`addon-sale` (tier 4) is not declared: this slice imports no sale entry point,
even though the Odoo addon depends on `website_sale`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_sale_slides/` unless stated otherwise).
"Ported" means the pure body is in `addon-website-sale-slides` and unit-tested
against plain values; it does not mean the ORM wiring, searches, writes,
controllers, database, translations or views are ported. There is no
differential run against a running Odoo in this slice.

## Method mapping

### `product.product` (`models/product_product.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| field `channel_ids` | `:10` | none | **Out of scope**: One2many storage. |
| `_is_add_to_cart_allowed` | `:12-19` | `isAddToCartAllowed` | **Ported, verified**: the base decision OR a product linked to a published course; the `search_count` is the caller's `hasPublishedCourse`. Evidence: `tests/course-product.test.ts`. |
| `get_product_multiline_description_sale` | `:21-28` | `computeProductMultilineDescriptionSale` | **Ported, verified**: payment channels replace the base description with "Access to:" and their newline-joined names, with no leading newline for one channel; the `_()` lookup is the identity on English. Evidence: `tests/course-product.test.ts`. |

### `product.template` (`models/product_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `service_tracking` `selection_add` `('course', 'Course Access')` | `:10-12` | `SERVICE_TRACKING_COURSE`, `SERVICE_TRACKING_COURSE_LABEL` | **Ported, verified** as the selection map constants. **Out of scope**: the `ondelete={'course': 'set default'}` ORM behavior. Evidence: `tests/course-product.test.ts`. |
| `_prepare_service_tracking_tooltip` | `:14-17` | `prepareServiceTrackingTooltip` | **Ported, verified**: the course message, the base tooltip for any other value. Evidence: `tests/course-product.test.ts`. |
| `_get_product_types_allow_zero_price` | `:19-21` | `getProductTypesAllowZeroPrice` | **Ported, verified**: appends `course` to the base list (the website_sale base is the caller's). Evidence: `tests/course-product.test.ts`. |
| `_service_tracking_blacklist` | `:23-24` | `getServiceTrackingBlacklist` | **Ported, verified**: appends `course` to the base list. Evidence: `tests/course-product.test.ts`. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_is_reorder_allowed` | `:9-11` | `isReorderAllowed` | **Ported, verified**: false for a course, the website_sale decision otherwise. Evidence: `tests/course-product.test.ts`. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_action_confirm` | `:9-33` | `planCourseChannelMemberships` | **Ported, verified** as a plan: per order, the payment channels of the products of its lines, in recordset-union order and without repeats, with the partner to add. The searches, `sudo` and `_action_add_members` are the caller's. Odoo case: `test_course_purchase_flow` (`tests/test_course_purchase_flow.py:28-77`) checks a buyer joins both channels of one product. Evidence: `tests/course-sale.test.ts`. |
| `_verify_updated_quantity` | `:35-40` | `verifyUpdatedQuantity` | **Ported, verified**: a course quantity above one becomes one with the warning; any other product keeps the website_sale result. Evidence: `tests/course-product.test.ts`. |

### `slide.channel` (`models/slide_channel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_product_id` | `:10-13` | `getDefaultCourseProductId` | **Ported, verified**: exactly one course product is the default; zero or several give Odoo's False (the search is limited to two). Evidence: `tests/course-channel.test.ts`. |
| `enroll` `selection_add` and `ondelete` | `:15-17` | `PAYMENT_ENROLL`, `PAYMENT_ENROLL_OPTION`, `PAYMENT_ENROLL_DELETE_VALUES` | **Ported, verified** as the selection map and the ondelete write values (`enroll = 'invite'`); the write is the caller's. Evidence: `tests/course-channel.test.ts`. |
| field `product_id` | `:18-19` | `COURSE_PRODUCT_DOMAIN`, `getDefaultCourseProductId` | **Ported, verified** for the domain and the default. **Out of scope**: the many2one storage and the `btree_not_null` index. Evidence: `tests/course-channel.test.ts`. |
| field `product_sale_revenues` | `:20-22` | none | **Out of scope**: Monetary compute field and sales group. Its compute is below. |
| field `currency_id` | `:23` | none | **Out of scope**: related storage. |
| `_product_id_check` | `:25-28` | `checkCourseChannelProduct` | **Ported, verified**: delegates to `checkSlideChannelProductId` in `@odoo/addon-slides`, where the SQL predicate lives; a payment channel needs a product. Evidence: `packages/addon-slides/tests/constraints.test.ts` and `tests/course-channel.test.ts`. |
| `_compute_product_sale_revenues` | `:30-41` | `computeProductSaleRevenues` | **Ported, verified**: the done-state sale.report rows summed per product, read by each channel (0 without sales). The `_read_group` and the currency record are the caller's. Evidence: `tests/course-channel.test.ts`. |
| `create` | `:43-47` | `planProductPublishSync` | **Ported, verified** as a plan: payment channels are synchronized after create; the create dispatch is the caller's. Evidence: `tests/course-channel.test.ts`. |
| `write` | `:49-53` | `planProductPublishSync` | **Ported, verified** as a plan: the sync runs only when `is_published` is written, on payment channels; the write dispatch is the caller's. Evidence: `tests/course-channel.test.ts`. |
| `_synchronize_product_publish` | `:55-72` | `planProductPublishSync` | **Ported, verified**: publishes the products of published channels, then unpublishes the products of unpublished channels that no published channel (anywhere) uses; an empty recordset does nothing. The `_read_group` becomes `publishedChannelProductIds`. Odoo case: `test_course_product_published_synch` (`tests/test_course_purchase_flow.py:79-126`) replayed in `tests/course-channel.test.ts`. |
| `action_view_sales` | `:74-77` | `computeSaleReportActionDomain` | **Ported, verified**: the domain on the channel products; the xml-id action lookup is the caller's. Evidence: `tests/course-channel.test.ts`. |
| `_build_course_detail_jsonld_vals` | `:79-83` | `mergeCourseDetailJsonldVals` | **Ported, verified**: a truthy offer is stored under `offers`, None leaves the base values untouched; the base JSON-LD is the caller's. Evidence: `tests/course-channel.test.ts`. |
| `_build_course_offer_jsonld_vals` | `:85-94` | `buildCourseOfferJsonldVals` | **Ported, verified**: no product gives None, otherwise the variant price (0 when the key is missing) in the product currency. `_get_combination_info_variant` is the caller's. Evidence: `tests/course-channel.test.ts`. |

### Controllers (`controllers/sale.py`, `controllers/slides.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_shop_payment_confirmation_values` | `sale.py:10-21` | `prepareCourseMemberships` | **Ported, verified**: the `course_memberships` key appears only when an order line product has a course, mapping each channel to the order partner's membership (the last record wins). The search and the other template values are the caller's. Evidence: `tests/course-sale.test.ts`. |
| `get_course_products` | `slides.py:11-19` | `buildCourseProductOptions` | **Ported, verified**: each course product as `{id, name: "{name} ({format_amount(...)})"}`; `formatAmount` ports `format_amount` with the currency and language records as plain values. The search and the route are the caller's. Evidence: `tests/course-sale.test.ts`, `tests/amount.test.ts`. |
| `_prepare_additional_channel_values` | `slides.py:21-31` | `computeChannelProductInfo` | **Ported, verified**: a non-payment channel sets no key, a payment channel sets the variant info or Odoo's False without a product; the base values and the ACL search are the caller's. Evidence: `tests/course-sale.test.ts`. |

### Frontend interactions (`static/src/interactions/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `extractChannelData` | `slides_course_fullscreen.js:5-15` | `extractChannelData` | **Ported, verified**: the sale dataset values (Number, undefined, boolean) with the base data spread last. Evidence: `tests/course-interactions.test.ts`. |
| `onJoinClick` | `slides_course_join.js:12-30` | `planJoinClick` | **Ported, verified**: a payment course and a logged-in user plan a buy-now cart add without a template id; otherwise the normal join. `beforeJoin`, `waitFor` and the cart service are the caller's. Evidence: `tests/course-interactions.test.ts`. |
| `initServiceData` | `slides_course_quiz_edit.js:6-18` | `planChannelServiceData` | **Ported, verified**: a non-empty `channelId` yields the channel sale values; the base init and `setChannel` are the caller's. Evidence: `tests/course-interactions.test.ts`. |

### Data, views, assets and tests

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Course product and demo records | `data/*.xml` | none | **Out of scope**: data records (default course product, demo products, channels on payment, demo sale orders). |
| QWeb views and templates | `views/*.xml`, `static/src/xml/*`, `static/src/website_builder/*` | none | **Out of scope**: views and builder options. Their decisions (sign-in/buy labels, quiz messages, preview badge, unpublished-product alert, buy button, paid unsubscribe warning, confirmation message) are view logic the task leaves with the caller. |
| Sales report views | `report/sale_report_views.xml` | none | **Out of scope**: graph view and window action; the action domain is ported with `action_view_sales`. |
| Translations | `i18n/*.po` | none | **Out of scope**: translations; English source strings are returned. |
| Browser tours | `tests/test_ui_website_sale_slides.py` | none | **Out of scope**: UI tours. |

## Gaps

- No ORM wiring is ported: no models, fields, tables, searches, writes, `sudo`,
  `_action_add_members`, `_read_group`, create/write dispatch or controllers and
  routes. Every plan returns values; applying them is the caller's.
- `_get_combination_info_variant` (price, list price, discounted flag and the
  currency record) is the caller's input; so is the ACL search of the channel
  product.
- `sale.report._get_done_states()` is a caller input (`['sale']` in sale).
- The frontend services are not ported: `beforeJoin`, `waitFor`, the cart
  service, `setChannel` and the slides service. The plans only describe the
  calls.
- The QWeb template decisions are not ported (see the table above); they are
  view logic, not Python or JavaScript behavior.
- The data records and their defaults are not ported.
- `format_amount` depends on the caller's `res.currency` and `res.lang` values;
  the `res.lang.grouping` Python literal is parsed by the caller.
- Known numeric differences: Odoo sums revenues with SQL numeric and this port
  with JavaScript numbers; Python `%f` and JavaScript `toFixed` break exact
  ties differently (after `currency.round` a displayed-precision tie cannot
  occur).
- No differential run against a live Odoo registry: every behavior is verified
  against the source and plain-value unit tests only.

## Evidence

- Odoo 20 at `67611077d3ee`: `addons/website_sale_slides/models/`
  `product_product.py:12-28`, `product_template.py:10-24`,
  `sale_order_line.py:9-11`, `sale_order.py:9-40`, `slide_channel.py:10-94`;
  `controllers/sale.py:10-21`, `controllers/slides.py:11-31`;
  `static/src/interactions/slides_course_fullscreen.js:5-15`,
  `slides_course_join.js:12-30`, `slides_course_quiz_edit.js:6-18`;
  `tests/test_course_purchase_flow.py:28-126`.
- Base helpers: `odoo/tools/misc.py:1608-1628`, `odoo/addons/base/models/res_lang.py:456-478,500-546`.
- Rewrite tests: `packages/addon-website-sale-slides/tests/` (71 tests across
  5 files).
