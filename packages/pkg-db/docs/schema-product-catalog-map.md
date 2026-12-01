# Product catalog storage map (slice S3)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S3 of the port stack: the `uom`, `barcodes`, `barcodes_gs1_nomenclature` and `product` addons.
Most of the catalog (units, categories, templates, variants, attributes, pricelists, supplier info,
combos, tags, packaging) was ported before the stack and is documented in `schema-product-map.md` and
`schema-uom-map.md`. S3 adds what the missing-tables report still lists: the barcode nomenclature
tables, two relation tables, and the one extension column that `barcodes` puts on `res_company`.
It stores data only. It does not parse barcodes, compute prices, or generate variants. A mapped field
does not establish import support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python
  AST: `addons/barcodes/models/barcode_nomenclature.py`, `barcode_rule.py`, `res_company.py`,
  `addons/barcodes_gs1_nomenclature/models/barcode_nomenclature.py`, `barcode_rule.py`,
  `addons/product/models/product_attribute.py` (`product_tmpl_ids`), `product_product.py` (`extra_uom_ids`).
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`. Column set, nullability and storage
  type of every ported column come from it.
- Scope: S3 rows of `05-addon-order.csv` (local workflow notes, not committed) (4 addons, tiers 1, 2, 3 and 5).
- Not verified: no reference database was built for this slice. There is no catalog diff of constraint
  or index names beyond the source reading. `odoo-product-reference-pg17.md` covers the earlier product
  tables, not these seven.

## New tables (4) and sidecars (3)

| Odoo model or table | Rewrite model | Addon (tier) | Notes |
| --- | --- | --- | --- |
| `barcode.nomenclature` | `BarcodeNomenclature` | barcodes (2) | `name`, `upc_ean_conv`. CHECK on the four values of `UPC_EAN_CONVERSIONS`. |
| `barcode.rule` | `BarcodeRule` | barcodes (2) | `barcode_nomenclature_id` (set null), `sequence`, `name`, `encoding`, `type`, `pattern`, `alias`. |
| `product_attribute_product_template_rel` | `ProductAttributeTemplate` | product (5) | Odoo stores `product.attribute.product_tmpl_ids` (a stored compute). Both ends cascade. |
| `product_product_uom_uom_rel` | `ProductVariantUnit` | product (5) | `product.product.extra_uom_ids`. Both ends cascade. |
| `barcode_nomenclature@barcodes_gs1_nomenclature` | `BarcodeNomenclatureGs1` | barcodes_gs1_nomenclature (3) | `gs1_separator_fnc1` (Odoo name, restored in S11), `is_gs1_nomenclature`. |
| `barcode_rule@barcodes_gs1_nomenclature` | `BarcodeRuleGs1` | barcodes_gs1_nomenclature (3) | `associated_uom_id` (set null), `gs1_content_type` (CHECK), `gs1_decimal_usage`. |
| `res_company@barcodes` | `CompanyBarcodes` | barcodes (2) | `nomenclature_id` (set null). Core `Company` stays unchanged (ADR 0006). |

`barcode_rule.encoding` and `.type` stay open strings: `barcodes_gs1_nomenclature` adds `gs1-128` and
nine rule types through `selection_add`, so a CHECK in the `barcodes` migration would reject rows the
GS1 addon writes.

## Columns the S3 addons declare on tables that already exist

The missing-columns report lists 28 columns of S3 addons on existing tables as absent. They are stored
under the renamed physical names of migration `20261128400000_modern_technical_product`. Each target
column is checked against the live schema in `product-catalog-s3.integration.ts`.

| Odoo column | Rewrite column |
| --- | --- |
| `uom_uom.relative_uom_id` | `UnitOfMeasure.relative_unit_id` |
| `product_attribute_custom_value.custom_product_template_attribute_value_id` | `ProductAttributeCustomValue.attribute_value_id` |
| `product_combo_item.product_id` | `ProductComboItem.variant_id` |
| `product_document.ir_attachment_id` | `ProductDocument.attachment_id` |
| `product_pricelist_item.categ_id`, `date_start`, `date_end`, `product_id`, `product_tmpl_id`, `uom_id` | `category_id`, `start_date`, `end_date`, `variant_id`, `template_id`, `unit_id` |
| `product_product.lst_price`, `product_tmpl_id`, `qty_available`, `standard_price` | `ProductVariant.list_price`, `template_id`, `qty_available_by_company`, `standard_price_by_company` |
| `product_supplierinfo.date_start`, `date_end`, `min_qty`, `product_id`, `product_tmpl_id`, `uom_id` | `start_date`, `end_date`, `min_quantity`, `variant_id`, `template_id`, `unit_id` |
| `product_template_attribute_line.product_tmpl_id` | `ProductTemplateAttributeLine.template_id` |
| `product_template_attribute_value.attribute_line_id`, `product_attribute_value_id`, `product_tmpl_id`, `ptav_active` | `line_id`, `value_id`, `template_id`, `active` |
| `product_uom.product_id`, `uom_id` | `ProductUnit.variant_id`, `unit_id` |
| `res_partner.specific_property_product_pricelist` | `PartnerProductPricelist.pricelist_id` (company-dependent property row) |

`product_product.qty_available`, `standard_price` and `lst_price` are computed or company-dependent in
Odoo; the rewrite keeps the per-company storage the earlier slice chose. Their semantics are not
re-verified here.

## Not in S3

The 89 `product_template`, 14 `product_category`, 13 `uom_uom` and other columns that later addons
declare on these tables (`account`, `stock`, `point_of_sale`, `website_sale`, localizations) arrive
with the declaring slice as sidecars. Tax relation tables (`product_taxes_rel`,
`product_supplier_taxes_rel`) belong to `account` (S4) and are tax-blocked there.
