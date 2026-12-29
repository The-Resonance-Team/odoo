# website_sale_gelato

The pure `website_sale_gelato` bridge lives in
`packages/addon-website-sale-gelato/lib/` and is exported from
`@odoo/addon-website-sale-gelato`. QWeb templates, XML data, ORM constraints,
controllers, mail, delivery rate calls and the base `sale_gelato` /
`website_sale` implementations are not ported. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/website_sale_gelato/__manifest__.py` (depends on `sale_gelato`,
`website_sale`); `models/sale_order.py` (1 override),
`models/product_template.py` (1 constraint, 1 override),
`models/product_document.py` (1 constraint),
`models/res_partner.py` (1 override), `views/address_templates.xml` and
`data/delivery_carrier_data.xml`.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Cart Gelato/non-Gelato mix guard | `_verify_updated_quantity` (`models/sale_order.py:10-39`) | `mixesGelatoProducts`, `verifyUpdatedQuantity`, `gelatoMixWarning` | Ported. Deliverable (non-service) products only: mixing a Gelato product with a non-Gelato cart line (or the reverse) blocks with quantity 0 and the product-specific warning; otherwise the caller delegates to the base `website_sale` check. Evidence: `tests/cart-mix.test.ts`, after `sale_order.py:22-39` (mix condition and warning text). |
| Publish requires Gelato print images | `_check_print_images_are_set_before_publishing` (`models/product_template.py:13-21`) | `canPublishGelatoTemplate`, `publishGelatoTemplateError`, `PRINT_IMAGES_REQUIRED_MESSAGE` | Ported for the decision. Only templates with a `gelato_template_ref` are checked; publishing is rejected when `gelato_missing_images` is true. Evidence: `tests/publish-guard.test.ts`. |
| Set eCommerce description from Gelato template | `_create_attributes_from_gelato_info` (`models/product_template.py:25-29`) | `gelatoTemplateEcommerceDescription` | Ported as the pure value mapping (`description_ecommerce = template_info["description"]`). The super call / ORM write is out of scope. Evidence: `tests/publish-guard.test.ts`. |
| Unpublish before removing print images | `_check_product_is_unpublished_before_removing_print_images` (`models/product_document.py:13-24`) | `canRemoveGelatoPrintImage`, `removeGelatoPrintImageError`, `UNPUBLISH_BEFORE_REMOVING_PRINT_IMAGES_MESSAGE` | Ported for the decision. Only Gelato print images on `product.template` are checked; clearing raw content while published is rejected. Evidence: `tests/publish-guard.test.ts`. |
| Delivery address length-limit bridge | `_check_delivery_address` (`models/res_partner.py:10-31`) | `checkDeliveryAddressForGelato`, `isDeliveryAddressAcceptableForGelato` | Ported for the decision. When the base website_sale check passes and the order has Gelato products, the Gelato address length limit is enforced; a failing length check yields `False` (matching the caught `ValidationError`). Evidence: `tests/address.test.ts`, after `res_partner.py:21-30`. |
| Gelato address max lengths | `sale_gelato` `_gelato_check_address_length_limit` (`sale_gelato/models/res_partner.py:44-64`) and `views/address_templates.xml` | `GELATO_ADDRESS_MAX_LENGTHS`, `GELATO_CHECKOUT_FIELD_MAX_LENGTHS`, `getGelatoAddressLengthErrors`, `isGelatoAddressLengthValid` | Ported as pure data/check. The limit values (street/street2 35, city 30, zip 15, phone 25) match both the sale_gelato check and the website template attributes. Evidence: `tests/address.test.ts`. |
| Checkout address field limits (UI) | `views/address_templates.xml` | `GELATO_CHECKOUT_FIELD_MAX_LENGTHS` (data only) | Ported as data; QWeb rendering/t-att attributes are out of scope. Evidence: `tests/address.test.ts`. |
| Publish Gelato delivery carriers | `data/delivery_carrier_data.xml` | none | Out of scope (data import / delivery carrier records). |

## Unknown

- No differential test was run against a running Odoo 20; "verified" means the
  cited source behavior is asserted by unit tests.
- `sale_gelato` address completeness (`_gelato_ensure_address_is_complete`) is
  owned by `sale_gelato`, not this bridge; the bridge catches only the
  length-limit `ValidationError` it calls directly. Completeness is not ported
  here.
- The `website_sale` base `_verify_updated_quantity` / `_check_delivery_address`
  contracts are not re-implemented; this package ports the bridge delta and
  returns/delegates as described.
- `addon-sale-gelato` is not present as a package in this workspace (manifest
  dependency `sale_gelato` is verified in source). `addon-website-sale` exists
  but is not listed in `.dependency-cruiser.cjs` ADDON_TIERS; the new package is
  placed in tier 7 to respect the "above deps" ordering intent without inventing
  tier entries for missing/unlisted deps.
- ORM constraint wiring, QWeb template rendering, carrier publication data and
  controller behavior are out of scope.
