# purchase_edi_ubl_bis3

The pure `purchase_edi_ubl_bis3` decisions live in
`packages/addon-purchase-edi-ubl-bis3/lib/` and are exported from
`@odoo/addon-purchase-edi-ubl-bis3`. XML building/parsing, tax computation,
ORM lookups, mail posting and the file import/export pipeline are not ported.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/purchase_edi_ubl_bis3/models/purchase_order.py` (62 lines),
`models/purchase_edi_xml_ubl_bis3.py` (411 lines) and
`models/account_move.py` (14 lines). The UBL XML export/import pipeline, the
account.edi/UBL base builders, tax rounding, mail activity creation, views and
translations are out of scope.

## Method mapping

| Odoo method / behavior | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| BIS3 order constants and config flags | `purchase_edi_xml_ubl_bis3.py:128-163` | `PURCHASE_BIS3_CUSTOMIZATION_ID`, `PURCHASE_BIS3_PROFILE_ID`, `PURCHASE_BIS3_ORDER_TYPE_CODE`, `PURCHASE_BIS3_DOCUMENT_TYPE`, `PURCHASE_BIS3_USE_COMPANY_CURRENCY`, `PURCHASE_BIS3_FIXED_TAXES_AS_ALLOWANCE_CHARGES` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts` ("export identifiers match the Odoo builder"). |
| `_add_purchase_order_header_nodes` header values | `purchase_edi_xml_ubl_bis3.py:180-194` | `getPurchaseOrderHeaderValues` | Ported, verified for the pure field mapping (customization/profile/id/issue date/order type/note/currency/quotation ref). Evidence: `tests/purchase-edi-ubl-bis3.test.ts` ("header values match the Odoo BIS3 order export"), after `tests/test_purchase_order_edi_gen.py` expected XML values. |
| `_add_purchase_order_config_vals` delivery partner selection | `purchase_edi_xml_ubl_bis3.py:128-153` | `getPurchaseOrderDeliveryPartnerId` | Ported, verified for the dest-address / first-delivery-child / customer fallback. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_get_import_file_type` BIS3 detection | `purchase_order.py:12-20` | `isPurchaseBis3CustomizationId`, `getPurchaseOrderImportFileType` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_get_edi_decoder` BIS3 decoder selection | `purchase_order.py:22-33` | `getPurchaseOrderImportDecoder` | Ported, verified for the priority/decoder decision (decoder is exposed as the file-type key, not a live ORM method). Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_create_activity_set_details` warning body | `purchase_order.py:35-46` | `PURCHASE_ORDER_IMPORT_ACTIVITY_PREFIX`, `formatPurchaseOrderImportActivity` | Ported, verified for message composition. Mail activity scheduling is out of scope. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_get_line_vals_list` allowance/charge lines | `purchase_order.py:48-62` | `getPurchaseOrderLineValsList` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. Note: tax ids are returned as plain values; Odoo wraps them in `Command.set`. |
| `_check_move_for_group_ungroup_lines_by_tax` | `account_move.py:9-14` | `shouldBlockInvoiceLineGroupUngroup` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. The UserError raise is the caller's responsibility. |
| `_ubl_add_line_item_identification_nodes` buyer/seller ids | `purchase_edi_xml_ubl_bis3.py:324-345` | `getPurchaseOrderBuyerItemId`, `getPurchaseOrderSellerItemId` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_ubl_add_line_item_name_description_nodes` supplier name | `purchase_edi_xml_ubl_bis3.py:313-322` | `getPurchaseOrderLineItemName` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_retrieve_line_vals` quantity/deferral mapping | `purchase_edi_xml_ubl_bis3.py:403-411` | `normalizePurchaseOrderImportLine` | Ported, verified for quantity->productQty and deferred-date removal. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_ubl_get_line_allowance_charge_discount_node` clearing | `purchase_edi_xml_ubl_bis3.py:347-353` | `getPurchaseOrderDiscountNodeClearings` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_ubl_get_delivery_node_from_delivery_address` clearing | `purchase_edi_xml_ubl_bis3.py:196-201` | `getPurchaseOrderDeliveryNodeClearings` | Ported, verified. Evidence: `tests/purchase-edi-ubl-bis3.test.ts`. |
| `_export_order` / `_get_purchase_order_node` / all `_add_*_nodes` / `_setup_base_lines` | `purchase_edi_xml_ubl_bis3.py:23-353` | none | Gap (out of scope): XML/UBL node assembly depends on account_edi_ubl_cii builders, dict_to_xml, lxml, tax computation and ORM records. |
| `_retrieve_order_vals` / `_import_order_ubl` import pipeline | `purchase_edi_xml_ubl_bis3.py:359-401` | none | Gap (out of scope): XML tree parsing, partner resolution, product lookup and order creation are ORM/XML concerns. The pure field-mapping decisions extracted above are ported. |
| `_get_edi_builders` | `purchase_order.py:9-10` | none | Gap (out of scope): returns live ORM builder records. |
| `_create_activity_set_details` activity scheduling | `purchase_order.py:41-46` | none | Gap (out of scope): `activity_schedule` side effect; only the message composition is ported. |

## Gaps

- XML export/import is not ported. The addon is mostly a UBL BIS Ordering 3.5
  XML builder/importer layered on `account_edi_ubl_cii`; porting it requires the
  UBL node-building and XML parsing runtime, which is not a pure helper.
- Purchase order / account move ORM hooks (`_get_edi_builders`,
  `_get_import_file_type` super dispatch, activity scheduling, invoice line
  grouping UserError raise) are out of scope; only their pure decisions are
  exposed.
- The Odoo tests (`test_purchase_order_edi_gen.py`,
  `test_account_move_import.py`) are integration tests over XML export/import
  and ORM records; they are not ported as executable tests. Their stable
  expectations are covered where they map to pure decisions (header constants,
  identifiers, line mapping).

## Unknown

- No differential run against a running Odoo 20 was performed. "Ported,
  verified" here means the pure functions match the cited Odoo 20 source and
  the source-backed test expectations, not that an Odoo instance produced the
  same XML.
- The full BIS3 order XML shape (party nodes, tax totals, monetary totals,
  allowance charges, delivery party) depends on `account_edi_ubl_cii` base
  builders and is not asserted here.
