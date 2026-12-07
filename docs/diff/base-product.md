# Product master data

## Scope

Odoo 20 `product.template`, `product.product` and the pure part of
`product.pricelist.item` provide product master data: a template with its
default variant, unit-of-measure links, volume and weight computes, price
fields, and tax relations (the last defined by `account`, not `product`).

The rewrite's storage already exists (`packages/pkg-db/docs/schema-product-map.md`);
storage does not establish behavior. This slice adds the behavior as pure
functions in `packages/addon-product`: one root entry point,
`packages/addon-product/index.ts`, with `lib/` private. Tests import only that
root file. The package uses `@odoo/addon-uom` for `uom.uom._compute_price` and
`@odoo/pkg-currency/float-round` for `float_round`. The addon tier order is
declared in `.dependency-cruiser.cjs`: `addon-product` sits above
`addon-base` and `addon-uom`, so neither of those may import it.

## Template and variant core

- The default variant is `product_variant_ids[:1].id`
  (`_compute_product_variant_id`, `product_template.py:330-332`); the port
  returns `null` for Odoo's empty-recordset `False`.
- `_compute_template_field_from_variant_field` (`:427-456`) copies a field
  from the variants to the template: one active variant wins, no active
  variant retries with `active_test=False`, and with `multi_variant` a value
  shared by every variant wins; otherwise the caller's default is used.
- `_set_product_variant_field` (`:458-473`) is the inverse: it writes the
  template value to the single active variant, to all active variants when
  `update_all_variants`, or to the archived variants when none is active.
- `_set_template_field` on `product.product` (`product_product.py:218-238`)
  decides whether a variant write moves to the template: an already absent
  value, a value the template lacks, or a single active variant write the
  template; otherwise only the variant is written.
- Volume and weight use the generic compute with `multi_variant=True`
  (`:542-544`, `:549-551`) and the inverse with
  `update_all_variants=True` (`:545-546`, `:552-553`). Standard price uses
  the same compute without `multi_variant` (`:477-483`).

## Units of measure

`uom_id` is the main unit and `uom_ids` are extra packagings. With the
multi-UoM feature disabled only `uom_id` matters; with it enabled the
available set is the recordset union `uom_id | uom_ids`, and a variant also
unions its `extra_uom_ids` (`product_template.py:1862-1884`,
`product_product.py:1451-1464`).

There is no UoM category in Odoo 20: `uom.category` was removed from the
`uom` addon (see `docs/diff/currency-uom.md` and
`odoo-old/addons/uom/models/uom_uom.py`). A product therefore has no
category to share between a unit and a purchase unit, and no category
constraint to port.

## Price fields

- `price_extra` is the sum of the variant attribute values' `price_extra`
  (`product_product.py:461-464`); `lst_price` is `list_price + price_extra`
  (`:466-469`).
- The template attribute extra price sums the context
  `current_attributes_price_extra` (`product_template.py:1067-1070`); the
  variant one is `lst_price - list_price` plus the no-variant context extra
  (`product_product.py:1350-1353`).
- `_price_compute` (`product_template.py:1072-1102`,
  `product_product.py:1355-1384`) defaults the field with Python `or 0.0`,
  falls back to the first variant's standard price on the template only, adds
  the attribute extra for `list_price`, converts through
  `uom.uom._compute_price`, then converts currency. The port keeps the value
  arithmetic; currency conversion is a caller callback, and the
  `sudo`/company/recordset plumbing is not ported.

## Pricing

`_is_discount_rule` (`product_pricelist_item.py:483-487`) is ported.
`_compute_price` (`:546-606`) is ported only where it is pure arithmetic:
the fixed branch adds an already-resolved extra price; the discount/markup
branch applies `base - base * (discount / 100)`, optional `float_round` at
`price_round`, then an already-converted surcharge, minimum margin and
maximum margin. The base price (`_compute_base_price`, `:608-644`), UoM and
currency conversions are the caller's, so the pricelist engine itself is a
gap.

## Tax relations

In Odoo 20 the product tax relations are not in the `product` addon:
`taxes_id` and `supplier_taxes_id` are Many2many fields added by
`account` (`odoo-old/addons/account/models/product.py:79-90`, relation
tables `product_taxes_rel` and `product_supplier_taxes_rel`), and
`tax_string` is computed there too (`:219-240`). The rewrite stores those
relation tables (`packages/pkg-db/docs/schema-tax-map.md`), but their behavior
belongs to the account slice; nothing is ported here.

## Method mapping

Status is per method, not general parity. "Ported" means the pure body is in
`addon-product` and unit-tested; it does not mean the ORM wiring is ported.

### `product.template` (`product_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_product_variant_id` | `330-332` | `computeProductVariantId` | **Ported**, verified for an empty set and for several variants (first wins). |
| `_compute_template_field_from_variant_field` | `427-456` | `computeTemplateFieldFromVariantField` | **Ported**, verified for one active variant, the archived retry, `active_test=False`, shared and differing `multi_variant` values, and Python set equality of NaNs. |
| `_set_product_variant_field` | `458-473` | `setProductVariantField` | **Ported**, verified for one active variant, several with and without `update_all_variants`, and archived variants. |
| `_compute_standard_price` | `477-480` | `computeStandardPrice` | **Ported**, verified for one variant, several agreeing variants (Odoo's default `False`), and disagreement. |
| `_set_standard_price` | `482-483` | `setStandardPrice` | **Ported**, verified for one and several variants. |
| `_search_standard_price` | `485-488` | none | **Out of scope**: an ORM search domain (and `NotImplemented` for negative operators). |
| `_compute_volume` | `542-544` | `computeVolume` | **Ported**, verified for one, shared, differing and archived variants. |
| `_set_volume` | `545-546` | `setVolume` | **Ported**, verified for several variants. |
| `_compute_weight` | `549-551` | `computeWeight` | **Ported**, verified for one and differing variants. |
| `_set_weight` | `552-553` | `setWeight` | **Ported**, verified for several variants. |
| `_compute_product_variant_count` | `634-636` | `computeProductVariantCount` | **Ported**, verified. |
| `_get_attributes_extra_price` | `1067-1070` | `getTemplateAttributesExtraPrice` | **Ported**, verified for an empty and a non-empty context list. |
| `_get_product_price_context` | `1051-1064` | none | **Out of scope**: attribute-driven variants are excluded by the slice. |
| `_price_compute` | `1072-1102` | `priceCompute` | **Partially ported**: field default, standard-price fallback, attribute extra, UoM conversion. Currency conversion is a caller callback; `sudo`, company context and recordset iteration are not ported. |
| `_has_multiple_uoms` | `1862-1865` | `hasMultipleUoms` | **Ported**, verified including the combo short-circuit. |
| `_get_available_uoms` | `1867-1874` | `getAvailableUoms` | **Ported**, verified with the feature on and off and with duplicate ids. |
| `_get_main_uom` | `1876-1884` | `getMainUom` | **Ported**, verified. |
| `_default_uom_id` | `40-43` | none | **Gap**: needs the `uom.product_uom_unit` data record. |
| `default_get` | `29-38` | none | **Out of scope**: ORM defaults and context. |
| `_onchange_uom_id` | `698-710` | none | **Out of scope**: UI onchange and display names. |
| `_get_weight_uom_id_from_ir_config_parameter` and the length/volume/name getters | `574-623` | none | **Gap**: requires `ir.config_parameter` values and `uom` data records. |
| `_compute_weight_uom_name`, `_compute_volume_uom_name` | `625-631` | none | **Gap**: display names from the records above. |
| UoM category field/constraint | removed | none | **Out of scope**: `uom.category` does not exist in Odoo 20. |

### `product.product` (`product_product.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_set_template_field` | `218-238` | `setTemplateFieldFromVariant` | **Ported**, verified for the variant-only case, both template-moving conditions, the single-variant case and a falsy new value. |
| `_compute_product_price_extra` | `461-464` | `computeProductPriceExtra` | **Ported**, verified empty and with several values. |
| `_compute_product_lst_price` | `466-469` | `computeProductLstPrice` | **Ported**, verified. |
| `_inverse_product_lst_price` | `471-475` | none | **Gap**: needs `has_configurable_attributes`; attribute variants are out of scope. |
| `_trigger_uom_warning` | `611-612` | none | **Out of scope**: extension hook returning `False`, overridden by other addons. |
| `_onchange_uom_id` | `614-627` | none | **Out of scope**: UI onchange. |
| `_get_attributes_extra_price` | `1350-1353` | `getVariantAttributesExtraPrice` | **Ported**, verified with and without the no-variant extra. |
| `_price_compute` | `1355-1384` | `priceCompute` | **Partially ported**: same port as the template method, without the template-only standard-price fallback (callers pass `hasVariants: false`). |
| `_update_uom` | `1446-1449` | none | **Out of scope**: ORM hook returning `True`. |
| `_has_multiple_uoms` | `1451-1454` | `hasMultipleUoms` | **Ported**, verified. |
| `_get_available_uoms` | `1456-1461` | `getVariantAvailableUoms` | **Ported**, verified with the feature on and off. |
| `_get_main_uom` | `1463-1464` | `getMainUom` | **Ported**, verified. |
| `_inherits product.template` | `17` | none | **Out of scope**: ORM delegation; the `product_tmpl_id` relation is storage. |

### `product.pricelist.item` (`product_pricelist_item.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_discount_rule` | `483-487` | `isDiscountRule` | **Ported**, verified for discount, zero discount, markup and fixed. |
| `_compute_price` | `546-606` | `computePricelistItemPrice` | **Partially ported**: the fixed, discount and markup arithmetic. UoM conversion, currency conversion, base-price resolution and the extra-price sources are the caller's. Ported Odoo pricelist expectations: 10%, 5% and 30% discounts (`test_product_pricelist.py:155-183`). |
| `_compute_base_price` | `608-644` | none | **Gap**: pricelist recursion and currency conversion. |
| `_convert_price` | `646-652` | none | **Gap**: `pkg-currency` has `convert`, the pricelist wiring is not ported. |
| `_compute_price_before_discount` | `654-676` | none | **Out of scope**: chained-pricelist display logic. |

### Tax relations (not in `product`)

| Odoo 20 field/method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `taxes_id`, `supplier_taxes_id` | `account/models/product.py:79-84,86-90` | none | **Gap**: added by `account`, not `product`; relation storage exists, behavior belongs to the account slice. |
| `tax_string`, `_compute_tax_string`, `_construct_tax_string` | `account/models/product.py:85,221-243` | none | **Gap**: account behavior depending on tax computation. |

## Verified versus unknown

**Verified** by `packages/addon-product/tests/` (46 tests, 88 expects):
the listed pure cases of the variant/template propagation, volume, weight,
standard price, price fields, UoM sets, and the pricelist arithmetic. Expected
values are transcribed from the Odoo source; the pricelist discount cases also
follow Odoo's own pricelist test expectations. No differential run against a
live Odoo is included in this slice.

**Unknown**: ORM compute/store/inverse wiring and dependency triggers,
multi-record recordsets and context defaults, values in an installed database,
imports and exports, access rules and company-dependent fields, currency
resolution and conversion, the full pricelist engine, tax relations and tax
string, attribute-driven variants, packaging, barcodes, supplier info, images,
and endpoints.

Evidence: `odoo-old/addons/product/models/product_template.py`,
`product_product.py`, `product_pricelist_item.py`,
`odoo-old/addons/account/models/product.py`,
`odoo-old/addons/product/tests/test_product_pricelist.py`, and the tests under
`packages/addon-product/tests/`.

## Read service

`apps/api/src/product-read/` (`ProductReadService`, no route, not registered
in AppModule) reads `product.template` by id or as a paged list and normalizes
core fields with the pure ports above: `getMainUom`, `getAvailableUoms`,
`hasMultipleUoms` (the `uom.group_uom` flag is an input, not a `res.groups`
lookup), `computeProductVariantCount` / `computeProductVariantId` and
`computeVolume` / `computeWeight` over the template's variants. Active
variants are `product_variant_ids` under `active_test`; archived variants are
only read by the addon retry. The company scope keeps rows of the requested
company and shared rows (`company_id` NULL); the list skips archived templates
unless `activeOnly` is false. `list_price` crosses as exact DECIMAL text.

Status and evidence: 7 integration tests (23 expects) on a disposable
PostgreSQL 19 database with the full migration replay
(`product-read.integration.ts`). Verified: volume and weight from several
agreeing active variants, the archived-variant retry when none is active,
variant count and first default variant, single versus multi-UoM unit sets and
the has-multiple flag, the translated name, out-of-company and missing ids
reading as null, shared templates staying visible, active filtering and paging.
Unknown: price engineering and the company-dependent `standard_price`,
attribute-driven variants, packaging records, tax relations, and the Odoo
company record rule beyond exact company or shared.
