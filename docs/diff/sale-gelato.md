# sale_gelato

Pure `sale_gelato` behavior lives in `packages/addon-sale-gelato/lib/` and is
exported from `@odoo/addon-sale-gelato`. Recordsets, ORM writes, HTTP calls,
post-commit hooks, mail and UI actions are supplied by the caller. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Ported, verified" means a unit test asserts the behavior derived from the
cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/sale_gelato` (about 515 Python lines): `const.py`, `utils.py`, the
`delivery.carrier`, `product.document`, `product.product`,
`product.template`, `res.company`, `res.partner`, `sale.order` and
`sale.order.line` extensions, the settings wizard and the Gelato webhook
controller. The addon has no JavaScript.

The rewrite takes plain values: records become fields and booleans,
recordsets become arrays, ORM searches become input state, and API responses
become parsed values. Odoo's `ValidationError` and `UserError` become
returned messages or exported error classes.

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `const.COUNTRIES_WITHOUT_ZIPCODE` | const.py:3-70 | `COUNTRIES_WITHOUT_ZIPCODE` | **Ported, verified**: the 66 codes are unchanged; `tests/fields.test.ts`. |
| `utils.make_request` | utils.py:13-45 | `planGelatoRequest`, `interpretGelatoResponse`, `GELATO_CONNECTION_ERROR_MESSAGE` | **Partial**: the URL, the `X-API-KEY` value (`api_key or None`), the method dispatch (GET and DELETE params, POST and PATCH JSON), the HTTP-error message and the connection/timeout message are ported and verified in `tests/request.test.ts`. The HTTP call, logging and JSON parse failures are Gaps. |
| `delivery.carrier` selections and default | delivery_carrier.py:13-22 | `GELATO_DELIVERY_TYPE`, `GELATO_DELIVERY_TYPE_SELECTION`, `GELATO_SHIPPING_SERVICE_TYPES`, `DEFAULT_GELATO_SHIPPING_SERVICE_TYPE` | **Ported, verified**: `tests/fields.test.ts`. |
| `delivery.carrier._is_available_for_order` | delivery_carrier.py:24-38 | `isCarrierAvailableForOrder` | **Ported, verified**: both Odoo availability tests are mirrored in `tests/delivery.test.ts`; `super()` is `superAvailable`. |
| `delivery.carrier.available_carriers` | delivery_carrier.py:40-58 | `isGelatoOrderSource`, `filterCarriersForOrder`, `InvalidGelatoSourceError` | **Ported, verified** for the source scan, the invalid-source UserError and the Gelato/generic filter; `tests/delivery.test.ts`. The inherited carrier search is the caller's. |
| `delivery.carrier.gelato_rate_shipment` | delivery_carrier.py:60-109 | `computeGelatoRateShipment`, `computeGelatoShippingRate`, `buildGelatoQuotePayload` | **Partial**: the address-validation error, the API error, the cheapest matching method per quote and the quote payload are ported and verified (normal 5, express 20, incomplete address); `tests/delivery.test.ts` mirrors `test_get_cheapest_normal_delivery_price`, `test_get_cheapest_express_delivery_price` and `test_incomplete_partner_address_prevents_delivery`. The API call and the company key read are Gaps. |
| `product.document` fields | product_document.py:9-11 | none | **Gap**: `is_gelato` is a stored field; only the print-image domain constant is ported. |
| `product.document._gelato_prepare_file_payload` | product_document.py:13-29 | `prepareGelatoFilePayload`, `GelatoPrintImageError` | **Ported, verified**: lowercase type, `/web/content/{id}?access_token={token}` URL and the missing-file UserError; asserted through `tests/sale-order.test.ts`. `get_base_url` and `generate_access_token` are caller-supplied. |
| `product.product` fields | product_product.py:9-19 | none | **Gap**: the `gelato_product_uid` Char and the `gelato_variant_image_ids` One2many with its `is_gelato = True` domain are storage; the domain constant is `GELATO_PRINT_IMAGE_DOMAIN`. |
| `product.product.action_generate_variant_gelato_images` | product_product.py:21-49 | `planVariantGelatoImages`, `buildGelatoVariantImagesNotification` | **Partial**: the placement selection, the create commands and the notification dict are ported and verified in `tests/product-images.test.ts`; the ORM write is a Gap. |
| `product.template` fields and print-image domains | product_template.py:13-35, 43-50 | `GELATO_PRINT_IMAGE_DOMAIN` | **Partial**: the `is_gelato = True` domain is ported and verified; the field definitions are storage Gaps. |
| `product.template._compute_gelato_product_uid` | product_template.py:37-39 | none | **Gap**: the generic `_compute_template_field_from_variant_field`. The addon's single-variant UID assignment is part of `syncGelatoTemplateAttributes`. |
| `product.template._inverse_gelato_product_uid` | product_template.py:41-42 | none | **Gap**: the generic `_set_product_variant_field`. |
| `product.template._compute_gelato_missing_images` | product_template.py:44-49 | `computeGelatoMissingImages` | **Ported, verified**: `tests/product-images.test.ts`. |
| `product.template.action_sync_gelato_template_info` | product_template.py:51-94 | `buildGelatoSyncNotification` | **Partial**: the success and danger notification dicts are ported and verified in `tests/product-images.test.ts`; the API fetch, the attribute and image application and the record writes are Gaps. |
| `product.template._create_attributes_from_gelato_info` | product_template.py:96-171 | `syncGelatoTemplateAttributes` | **Partial**: the attribute, value and attribute-line plan, the variant UIDs, the removed values and the incompatible-variant unlink are ported and verified against all ten Odoo template tests in `tests/attribute-sync.test.ts`. The ORM create/link/unlink writes are the caller's. |
| `product.template._create_print_images_from_gelato_info` | product_template.py:173-207 | `planGelatoPrintImageNames`, `normalizeGelatoPrintArea` | **Partial**: placement normalization (front and 1 to default), the ilike dedupe and the proposed names are ported and verified (`test_creating_print_images_saves_front_as_default`); `tests/product-images.test.ts`. The create command is the caller's. |
| `product.template._get_related_fields_variant_template` | product_template.py:209-211 | `GELATO_VARIANT_TEMPLATE_RELATED_FIELDS` | **Ported, verified**: `tests/fields.test.ts`. |
| `product.template._get_product_document_domain` | product_template.py:213-215 | `GELATO_PRODUCT_DOCUMENT_EXCLUDED_DOMAIN` | **Ported, verified** for the added `is_gelato = False` domain in `tests/fields.test.ts`; the inherited domain is the caller's. |
| `res.company` fields | res_company.py:9-10 | `GELATO_COMPANY_FIELDS` | **Ported, verified**: the field list in `tests/fields.test.ts`; storage is a Gap. |
| `res.partner._gelato_validate_address` | res_partner.py:13-20 | `validateGelatoAddress` | **Ported, verified**: completeness before lengths; `tests/address.test.ts`. |
| `res.partner._gelato_ensure_address_is_complete` | res_partner.py:22-43 | `checkGelatoAddressCompleteness` | **Ported, verified**: required fields, zip exemption, source order and message; `tests/address.test.ts`. English field labels only, translation is a Gap. |
| `res.partner._gelato_check_address_length_limit` | res_partner.py:45-64 | `checkGelatoAddressLength` | **Ported, verified**: the per-field limits, order and message; `tests/address.test.ts`. |
| `res.partner._gelato_prepare_address_payload` | res_partner.py:66-88 | `prepareGelatoAddressPayload`, `splitPartnerName` | **Ported, verified**: the 60/25/25 truncation, the first-name fallback and the empty phone; `tests/address.test.ts`. `splitPartnerName` ports `payment.utils.split_partner_name` (payment/utils.py:231-242). |
| `sale.order.line.create` | sale_order_line.py:12-17 | `checkGelatoProductMixing`, `checkGelatoProductsConfigured` | **Partial**: both checks are ported and verified; the ORM hook is a Gap. |
| `sale.order.line.write` | sale_order_line.py:19-23 | `checkGelatoProductMixing`, `checkGelatoProductsConfigured` | **Partial**: both checks are ported and verified; the ORM hook is a Gap. |
| `sale.order.line._prevent_buying_unconfigured_gelato_products` | sale_order_line.py:25-31 | `checkGelatoProductsConfigured` | **Ported, verified**: `tests/sale-order.test.ts`. |
| `sale.order._compute_show_ship_button` | sale_order.py:21-29 | `computeShowShipButton` | **Ported, verified**: `tests/sale-order.test.ts`. |
| `sale.order._prevent_mixing_gelato_and_non_gelato_products` | sale_order.py:31-56 | `checkGelatoProductMixing` | **Ported, verified**: goods are refused next to Gelato, services and non-saleable lines are allowed; `tests/sale-order.test.ts` mirrors the Odoo sale order tests. |
| `sale.order._onchange_gelato_validate_shipping_address` | sale_order.py:58-74 | `planGelatoShippingAddressWarning` | **Ported, verified**: `tests/sale-order.test.ts`; the onchange view wiring is a Gap. |
| `sale.order.action_open_delivery_wizard` | sale_order.py:76-87 | `shouldPresetGelatoCarrier` | **Partial**: the preset decision is ported and verified; the carrier search and the context write are the caller's. |
| `sale.order.action_confirm` | sale_order.py:89-100 | `planGelatoOrderConfirmation` | **Partial**: the validate-then-send decision is ported and verified (`test_prevent_confirming_order_with_incomplete_partner_address`); `super()` and the creation call are Gaps. |
| `sale.order._create_order_on_gelato` | sale_order.py:102-151 | `buildGelatoOrderPayload`, `selectGelatoShipmentMethodUid` | **Partial**: the payload and the delivery-line method selection are ported and verified in `tests/sale-order.test.ts`; the API call, the post-commit and post-rollback hooks, the separate cursors and `message_post` are Gaps. |
| `sale.order._gelato_prepare_items_payload` | sale_order.py:152-179 | `prepareGelatoItemsPayload` | **Ported, verified**: variant images override template images by name, non-Gelato lines are skipped, the quantity is int-truncated and a selected image without a file raises; `tests/sale-order.test.ts`. |
| `sale.order._confirm_order_on_gelato` | sale_order.py:181-214 | none | **Gap**: the PATCH request, the chatter message and the logging. |
| `sale.order._delete_order_on_gelato` | sale_order.py:216-248 | none | **Gap**: the DELETE request, the chatter message and the logging. |
| `res.config.settings` related fields | res_config_settings.py:9-10 | `GELATO_CONFIG_SETTINGS_RELATED_FIELDS` | **Ported, verified**: `tests/fields.test.ts`; the transient model is a Gap. |
| `GelatoController.gelato_webhook` | controllers/main.py:19-99 | `planGelatoWebhook` | **Partial**: the event, test-placeholder, unknown-order and fulfillment branches are ported and verified in `tests/webhook.test.ts`; the route, signature invocation, cancel action, chatter and mail template are Gaps. |
| `GelatoController._verify_notification_signature` | controllers/main.py:101-122 | `checkGelatoWebhookSignature` | **Ported, verified**: the missing-secret and mismatch decisions; `tests/webhook.test.ts`. The constant-time guarantee and the non-ASCII TypeError of `hmac.compare_digest` are Gaps. |
| `GelatoController._extract_tracking_data` | controllers/main.py:124-138 | `extractGelatoTrackingData` | **Ported, verified**: the first tracking code wins per URL; `tests/webhook.test.ts`. |

## Odoo tests

The addon's tests are ORM tests. Every pure expectation they assert is
mirrored:

- `tests/test_product_template.py` (10 tests) maps to `tests/attribute-sync.test.ts` and `tests/product-images.test.ts`. Database assertions (variant count, assigned attributes and values) are expressed as plan results.
- `tests/test_delivery_carrier.py` (7 tests) maps to `tests/delivery.test.ts` and `tests/address.test.ts`.
- `tests/test_sale_order.py` (6 tests) maps to `tests/sale-order.test.ts` and `tests/address.test.ts`.

## Gaps

- **Storage and UI**: the models, tables, fields, views, XML data, the order-status mail template, translations and the controller route are not ported.
- **ORM hooks**: `sale.order.line` create/write, the product UID compute and inverse, and every action method's recordset commands and writes are the caller's.
- **Network and side effects**: the `requests` calls, API key reads, logging, `UserError` raising, post-commit and post-rollback hooks, separate cursors, `message_post`, the order-status mail and the cancel action are not ported.
- **Security**: `hmac.compare_digest` timing safety is not reproduced; the webhook signature header access is the caller's.
- **Translations**: only the English msgids are used (`_description_string` and `env._` are not ported).

## Unknown

- `available_carriers` with several delivery lines, and `_create_order_on_gelato` when `delivery_line` holds more than one record, are not modeled; `selectGelatoShipmentMethodUid` takes the first normal or express line.
- The attribute sync models one template and takes existing variants as input: on a re-sync the caller must pass the pre-existing variant UIDs, or variants with a UID that Gelato no longer lists are treated as unlinkable.
- `response.json()` failures (an invalid body) are not modeled; the parsed body is an input.
- The constant-time and ASCII-only behavior of `hmac.compare_digest` is not compared.

## Intentional differences

- Odoo raises `ValidationError`/`UserError`; the rewrite returns the message, a result union, or an exported error class.
- Absent optional text is `null` instead of Odoo's `False`; the phone is `''` exactly like `or ""`.
- Created records get placeholder ids after the largest existing id; they identify planned records, not database rows.
- Input arrays are expected in ORM order (`_order`), and the sync result is sorted back into it.
- A webhook order reference that Python's `int()` rejects with `TypeError` is discarded as a test notification instead of raising.
- Python code-point slicing and `len()` are preserved for truncation and length checks.
