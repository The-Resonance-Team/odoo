# Sale EDI UBL

## Scope

Odoo 20 `sale_edi_ubl` imports electronic orders in UBL BIS3 (Peppol Order
3.5) and exports sale orders in the same syntax. It also stores customer
product references (partner + reference text -> product) and extends the
product retrieval with variant-level barcodes and default codes.

The rewrite adds `packages/addon-sale-edi-ubl`: one root entry point,
`packages/addon-sale-edi-ubl/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-sale-edi-ubl` sits in tier 5, above `addon-sale` and
`addon-account-edi-ubl-cii` (tier 4), which it imports
(`computeSaleLinePriceUnit` from the former, `FloatFmt` from the latter).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_edi_ubl/`). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-sale-edi-ubl` and unit-tested; it
does not mean the XML writers, the tax computation, the ORM import pipeline,
the views or the translations around it are ported.

## Method mapping

### `customer.product.reference` (`models/customer_product_reference.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields `product_id`, `partner_id`, `customer_product_reference` | `10-21` | `CUSTOMER_PRODUCT_REFERENCE_FIELDS` | **Ported, verified** as field metadata (types, required, index, ondelete, relation); `tests/fields.test.ts`. Storage is pkg-db's. |
| `_product_partner_unique` | `23-26` | `isCustomerProductReferenceUnique`, `CUSTOMER_PRODUCT_REFERENCE_UNIQUE_CONSTRAINT`, `CUSTOMER_PRODUCT_REFERENCE_UNIQUE_ERROR` | **Ported, verified**: the (product, partner) pair is unique, the candidate row is ignored by id, and the constraint definition and English message are kept; `tests/customer-product-reference.test.ts`, `tests/fields.test.ts`. The SQL constraint is pkg-db's. |
| `create_or_update_product_reference` | `29-50` | `planCustomerProductReference` | **Ported, verified**: create when the partner has no reference with that text, update the product when it differs, none otherwise; `tests/customer-product-reference.test.ts`. The create/write is the caller's. |
| `find_product_matching_reference` | `53-61` | `findProductMatchingReference` | **Ported, verified**: the product of the matching reference, null when none; `tests/customer-product-reference.test.ts`. |
| `_find_matching_ref` | `64-76` | `findMatchingCustomerProductReference` | **Ported, verified**: first reference with the partner and text, like the limit-1 search; `tests/customer-product-reference.test.ts`. |

### `product.product` (`models/product_product.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_product_domain_search_order` | `12-30` | `getProductDomainSearchOrder` | **Ported, verified**: the variant default code enters at priority 12 and the variant barcode at 14, with `bisect.insort` (right) order against the base priorities 5/10/15; empty values add nothing and the base list is not mutated; `tests/product-retrieval.test.ts`. |
| `_import_retrieve_product_from_variant_default_code` | `33-35` | `importRetrieveProductFromVariantDefaultCode` | **Ported, verified**: a truthy value yields the `default_code` domain criterion, absent or empty yields none; `tests/product-retrieval.test.ts`. |
| `_import_retrieve_product_from_variant_barcode` | `38-40` | `importRetrieveProductFromVariantBarcode` | **Ported, verified**: the same for `barcode`; `tests/product-retrieval.test.ts`. |
| `_get_retrieval_product_search_plan` | `42-48` | `getRetrievalProductSearchPlan`, `VARIANT_PRODUCT_SEARCH_STEPS` | **Ported, verified**: both steps are appended after the base plan, unsorted; `tests/product-retrieval.test.ts`. |

### `sale.edi.xml.ubl_bis3` export (`models/sale_edi_xml_ubl_bis3.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_order` | `19-24` | none | **Out of scope**: XML serialization (`dict_to_xml`, the QWeb `Order` template, `etree.tostring`). |
| `_get_sale_order_node` | `25-43` | none | **Out of scope**: document assembly; its pure sub-steps are mapped below. |
| `_setup_base_lines` | `45-76` | none | **Out of scope**: tax engine and UBL base-line helpers; the price-unit positivity helper is `ublTurnBaseLinesPriceUnitAsAlwaysPositive` in `addon-account-edi-ubl-cii`, the emptying taxes are not ported. |
| `_add_sale_order_config_vals` | `78-102` | `computeSaleOrderConfigVals`, `selectPartnerShipping` | **Ported, verified**: shipping partner, else the first customer delivery address, else the customer; document type `order`, company currency off and fixed taxes as allowance charges on; `tests/sale-order-export.test.ts`. Relational values are ids. |
| `_add_sale_order_base_lines_vals` | `104-112` | none | **Out of scope**: the tax engine (`_add_tax_details_in_base_lines`). |
| `_add_sale_order_currency_vals` | `114-115` | none | **Out of scope** here: a one-line delegate; its arithmetic is `computeCurrencyVals` in `addon-account-edi-ubl-cii`. |
| `_add_sale_order_tax_grouping_function_vals` | `117-118` | none | **Out of scope**: delegate to the tax grouping function. |
| `_add_sale_order_monetary_totals_vals` | `120-121` | none | **Unknown**: the monetary-total arithmetic is not ported. |
| `_add_sale_order_header_nodes` | `123-139` | `getSaleOrderHeaderNode`, `SALE_ORDER_CUSTOMIZATION_ID`, `SALE_ORDER_PROFILE_ID`, `SALE_ORDER_ORDER_TYPE_CODE` | **Ported, verified**: the Peppol Order 3 ids, type code 220, name, issue date, currency, validity end date, originator reference and the note only when present; the fixture values are asserted in `tests/sale-order-export.test.ts`. `html2plaintext` and `create_date.date()` stay with the caller. |
| `_add_sale_order_buyer_customer_party_nodes` | `141-147` | none | **Out of scope**: XML node builder; the party/address values are `addon-account-edi-ubl-cii`'s. |
| `_add_sale_order_seller_supplier_party_nodes` | `149-155` | none | **Out of scope**: XML node builder. |
| `_ubl_get_delivery_node_from_delivery_address` | `157-162` | `getSaleOrderDeliveryNode` | **Ported, verified**: the order clears the actual delivery date and the delivery location; the port returns a copy; `tests/sale-order-export.test.ts`. The base delivery node is upstream's. |
| `_add_sale_order_delivery_nodes` | `164-175` | `collapseSaleOrderDeliveryNodes` | **Ported, verified**: the first delivery node is kept, an empty list stays empty; `tests/sale-order-export.test.ts`. |
| `_add_sale_order_payment_terms_nodes` | `177-182` | `getSaleOrderPaymentTermsNode` | **Ported, verified**: the payment term name is the note, no node without a payment term; `tests/sale-order-export.test.ts`. |
| `_add_sale_order_allowance_charge_nodes` | `184-194` | none | **Out of scope**: XML node assembly; the early payment discount helper is upstream's. |
| `_add_sale_order_tax_total_nodes` | `196-203` | none | **Out of scope**: XML node assembly of the tax totals. |
| `_add_sale_order_monetary_total_nodes` | `205-211` | none | **Out of scope**: assembly of the anticipated monetary total. |
| `_ubl_add_legal_monetary_total_line_extension_amount_node` | `213-224` | `computeLineExtensionAmountTotal` | **Ported, verified**: the order line extension amounts are summed and rendered with `FloatFmt` at the currency decimal places; the fixture total 460.00 is asserted in `tests/sale-order-export.test.ts`. |
| `_ubl_add_anticipated_monetary_total_node` | `226-234` | none | **Out of scope**: node assembly of the upstream monetary total helpers. |
| `_add_sale_order_line_nodes` | `236-258` | `indexSaleOrderLines` | **Ported, verified** for the 1-based line indexes; `tests/sale-order-export.test.ts`. The line node assembly is out of scope. |
| `_add_sale_order_line_vals` | `260-261` | none | **Out of scope**: one-line delegate to `_add_document_line_vals`. |
| `_add_sale_order_line_id_nodes` | `263-264` | none | **Out of scope**: XML node. |
| `_add_sale_order_line_amount_nodes` | `266-276` | none | **Out of scope**: XML nodes (quantity, line extension amount). |
| `_add_sale_order_line_allowance_charge_nodes` | `278-287` | none | **Out of scope**: XML nodes. |
| `_add_sale_order_line_item_nodes` | `289-298` | none | **Out of scope**: XML nodes. |
| `_add_sale_order_line_price_nodes` | `300-309` | none | **Out of scope**: XML nodes. |
| `_ubl_get_line_allowance_charge_discount_node` | `311-318` | `getSaleLineAllowanceChargeDiscountNode` | **Ported, verified**: the reason, the multiplier factor and the base amount are dropped; the port returns a copy; `tests/sale-order-export.test.ts`. |

### `sale.edi.xml.ubl_bis3` import (`models/sale_edi_xml_ubl_bis3.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_retrieve_line_vals` | `323-334` | `retrieveSaleLineVals` | **Ported, verified**: quantity becomes `product_uom_qty`; a line without a product carries the buyer item id (null when absent); a line with a product keeps its values; `tests/sale-order-import.test.ts`. The base XML line pipeline is out of scope. |
| `_import_product` | `336-345` | `importSaleProduct` | **Ported, verified**: the usual product wins, otherwise the customer reference of the partner resolves it, otherwise null; `tests/sale-order-import.test.ts`. The product search is the caller's. |
| `_retrieve_order_vals`: `order_vals.pop('note', False)` and the partner assignment | `353-361` | `stripOrderNote`, `setOrderPartnerId` | **Ported, verified**: the note is removed and the partner is written only when found; `tests/sale-order-import.test.ts`. |
| `_retrieve_order_vals`: `client_order_ref` and `origin` xpaths | `363-364` | `ORDER_ID_XPATH`, `ORDER_ORIGIN_XPATH` | **Ported, verified** as the xpath constants; `tests/sale-order-import.test.ts`. |
| `_retrieve_order_vals`: delivery partner | `367-371` | none | **Out of scope**: partner import and id assignment. |
| `_retrieve_order_vals`: allowance/line import | `373-374` | none | **Out of scope**: `_import_document_allowance_charges` and `_import_lines` read the tree and the ORM. |
| `_retrieve_order_vals`: the line adaptation loop | `376-383` | `adaptSaleOrderLineVals` | **Ported, verified**: the deferred dates are dropped, a productless line warns with the English message, a truthy discount is dropped; `tests/sale-order-import.test.ts`. |
| `_retrieve_order_vals`: `lines_vals += allowance_charges_line_vals` and `Command.create` | `384-387` | `mergeOrderLinesAndAllowances`, `buildOrderLineCommands` | **Ported, verified**: allowance lines follow the imported ones and each line becomes a `(0, 0, vals)` command; `tests/sale-order-import.test.ts`. |
| `_retrieve_order_vals`: logs and return | `389-390` | none | **Out of scope**: log accumulation. |
| `_import_order_ubl` | `392-400` | `recomputeImportedSaleLines` | **Ported, verified** for the product filter and the price-unit recompute, which is addon-sale's `computeSaleLinePriceUnit`; `tests/sale-order-import.test.ts`. `_compute_discount` is a sale gap and is reported as `recomputeDiscount: true` only. |
| `_get_product_xpaths` | `402-410` | `getSaleProductXpaths`, `SALE_PRODUCT_XPATHS` | **Ported, verified**: the base map plus the variant barcode, variant default code and customer reference xpaths, without mutating the base; `tests/sale-order-import.test.ts`. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_edi_builders` | `9-10` | `getSaleEdiBuilders` | **Ported, verified**: the builder is appended to the base list; `tests/sale-order.test.ts`. |
| `_get_import_file_type` | `12-20` | `classifySaleImportFileType` | **Ported, verified**: the Peppol order customization id identifies the sale UBL BIS3 type, anything else falls back (null); `tests/sale-order.test.ts`. The XML tree read is the caller's. |
| `_get_edi_decoder` | `22-32` | `getSaleEdiDecoder` | **Ported, verified**: priority 20 with the order import decoder for that type, otherwise the fallback; the callable is a named string; `tests/sale-order.test.ts`. |
| `_create_activity_set_details` | `34-46` | `buildActivitySetDetailsMessage`, `getActivitySetDetailsPlan`, `ACTIVITY_TODO_XML_ID` | **Ported, verified**: the note is the header plus the body and the plan names the to-do activity and the user; `tests/sale-order.test.ts`. `activity_schedule` is the caller's. |
| `_get_line_vals_list` | `48-61` | `getSaleLineValsList` | **Ported, verified**: sequence 0, name, quantity, price and the `Command.set` tax ids as `(6, 0, ids)`; `tests/sale-order.test.ts`. |
| `_action_confirm` | `63-75` | `shouldStoreCustomerProductReference` (with `planCustomerProductReference`) | **Ported, verified** for the decision: a line needs both the reference and a product; the reference plan is the model port above; `tests/sale-order.test.ts`. The create/update writes are the caller's. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `edi_customer_product_ref = fields.Char()` | `9` | `SALE_ORDER_LINE_EDI_FIELDS` | **Ported, verified** as field metadata; `tests/fields.test.ts`. Storage is pkg-db's sidecar. |

### Odoo tests

| Odoo 20 test | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TestSaleOrderEDIGen.test_sale_order_download_edi` | `tests/test_sale_order_edi_gen.py:15-55` | the export tests | **Out of scope**: it creates a full sale order and compares the whole generated XML with `tests/data/test_so_edi.xml`. Its pure fixture expectations are reproduced in `tests/sale-order-export.test.ts`: the header ids and type code, the payment term note, the delivery shape (no date or location), the discount allowance shape and the 460.00 line extension total. Its tax totals (69.00 tax, 529.00 inclusive) belong to the tax engine. |

## Intentional differences

- Records are plain values and ids are strings or numbers; the ORM records are the caller's.
- Node builders return plain objects keyed by Odoo tag names with `{ _text, ...attrs }`
  leaves, as in `addon-account-edi-ubl-cii`; the XML serialization is the caller's.
- Functions Odoo mutates in place (`getSaleOrderDeliveryNode`,
  `getSaleLineAllowanceChargeDiscountNode`, `adaptSaleOrderLineVals`,
  `stripOrderNote`) return copies.
- Translated texts are English strings; Odoo runs them through `_` in the user language.
- Decoder callables are named strings instead of bound methods.

## Gaps

- **Storage**: the `customer.product.reference` model, the `sale.order.line`
  field, the access rules, the views and the menu. The schema already lives in
  `packages/pkg-db/prisma/models/sale_edi_ubl/` (`CustomerProductReference`,
  `SaleOrderLineSaleEdiUbl`); this package ports no records.
- **XML writer and templates**: `_export_order`, `_get_sale_order_node`, the
  buyer/seller party nodes, the allowance/charge and tax total nodes, the
  anticipated monetary total assembly and every line node builder.
- **Tax engine**: `_setup_base_lines`, `_add_sale_order_base_lines_vals`, the
  tax grouping function, the monetary totals derived from taxes and the tax
  total nodes.
- **Import pipeline**: the XML tree parsing, `_import_partner`,
  `_import_lines`, `_import_document_allowance_charges`, the log accumulation,
  the ORM writes and the `_compute_discount` recompute after import.
- **Caller tools**: `html2plaintext`, `create_date.date()` and date rendering,
  recordset traversal, and command execution.
- **Translations**: the addon has no UI text of its own beyond the warning
  message, which is ported as English.
