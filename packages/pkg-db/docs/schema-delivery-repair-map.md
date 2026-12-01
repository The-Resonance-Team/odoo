# Delivery and repair storage map (slice S16)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S16 is the third family of the stack part 2. It ports the 5 addons that slice S6 deferred because their tier is 11 or 12
(`delivery` at tier 11, then `repair`, `sale_gelato`, `sale_loyalty_delivery` and `stock_delivery` at tier 12). The slice stores data only.
It does not compute carrier rates, shipping labels, repair parts availability, order invoicing or Gelato print orders, and a mapped field
does not establish import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6); credential columns hold ciphertext only (ADR 0009).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 5 addons of family s16 in `families.json` (local workflow notes, not committed) (tiers 11 and 12).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (14)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `delivery_carrier` | `DeliveryCarrier` | delivery (11) | 26 |
| `delivery_carrier_country_rel` | `DeliveryCarrierCountry` | delivery (11) | 2 |
| `delivery_carrier_state_rel` | `DeliveryCarrierState` | delivery (11) | 2 |
| `delivery_price_rule` | `DeliveryPriceRule` | delivery (11) | 11 |
| `delivery_zip_prefix` | `DeliveryZipPrefix` | delivery (11) | 4 |
| `delivery_zip_prefix_rel` | `DeliveryCarrierZipPrefix` | delivery (11) | 2 |
| `product_tag_delivery_carrier_excluded_rel` | `ProductTagDeliveryCarrierExcluded` | delivery (11) | 2 |
| `product_tag_delivery_carrier_must_have_rel` | `ProductTagDeliveryCarrierMustHave` | delivery (11) | 2 |
| `repair_order` | `RepairOrder` | repair (12) | 30 |
| `repair_order_repair_tags_rel` | `RepairOrderRepairTags` | repair (12) | 2 |
| `repair_service_line` | `RepairServiceLine` | repair (12) | 9 |
| `repair_tags` | `RepairTags` | repair (12) | 5 |
| `stock_reference_repair_rel` | `StockReferenceRepair` | repair (12) | 2 |
| `stock_route_shipping` | `StockRouteShipping` | stock_delivery (12) | 2 |

## Sidecars (22, 40 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_move` | `AccountMoveRepair` | repair (12) | 1 |
| `account_move_line` | `AccountMoveLineRepair` | repair (12) | 1 |
| `delivery_carrier` | `DeliveryCarrierSaleGelato` | sale_gelato (12) | 1 |
| `payment_provider` | `PaymentProviderDelivery` | delivery (11) | 1 |
| `product_document` | `ProductDocumentSaleGelato` | sale_gelato (12) | 1 |
| `product_product` | `ProductVariantSaleGelato` | sale_gelato (12) | 1 |
| `product_product` | `ProductVariantStockDelivery` | stock_delivery (12) | 2 |
| `product_template` | `ProductTemplateSaleGelato` | sale_gelato (12) | 1 |
| `res_company` | `CompanySaleGelato` | sale_gelato (12) | 2 |
| `res_partner` | `PartnerDelivery` | delivery (11) | 1 |
| `res_partner` | `PartnerStockDelivery` | stock_delivery (12) | 1 |
| `sale_order` | `SaleOrderDelivery` | delivery (11) | 4 |
| `sale_order_line` | `SaleOrderLineDelivery` | delivery (11) | 1 |
| `sale_order_line` | `SaleOrderLineRepair` | repair (12) | 1 |
| `stock_move` | `StockMoveRepair` | repair (12) | 2 |
| `stock_move` | `StockMoveStockDelivery` | stock_delivery (12) | 1 |
| `stock_package_type` | `StockPackageTypeStockDelivery` | stock_delivery (12) | 2 |
| `stock_picking` | `StockPickingStockDelivery` | stock_delivery (12) | 4 |
| `stock_picking_type` | `StockPickingTypeRepair` | repair (12) | 5 |
| `stock_picking_type` | `StockPickingTypeStockDelivery` | stock_delivery (12) | 4 |
| `stock_route` | `StockRouteStockDelivery` | stock_delivery (12) | 1 |
| `stock_warehouse` | `StockWarehouseRepair` | repair (12) | 2 |

## Not ported

- Tax-blocked (Q6): none new in this family. No table or column of the family points at `account_tax`, `account_tax_group`,
  `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns stay untouched.
- `loyalty_reward.reward_type` (1 report row, `sale_loyalty_delivery`): the addon only adds the `shipping` value to an existing selection, and the
  existing column is open (no CHECK).
- Columns of `delivery_carrier` that other addons declare (`website_sale`: `website_id`, `is_published`, `publish_on`, `published_date`,
  `enable_delivery_estimate`, `delivery_estimate_lead_days`, `delivery_estimate_range_days`, `delivery_calendar_id`;
  `l10n_ro_edi_stock`: `l10n_ro_edi_stock_partner_id`): they belong to later families, which add them as sidecars.
- Trigram index (Q4) on `repair_order.name` is ported (see below). No other index was dropped.

## Constraints

- 11 new CHECKs: closed selections (`integration_level`, `operator`, `priority`, `state`, `repair_line_type`, `gelato_shipping_service_type`),
  translated-name object checks, and two Odoo `models.Constraint` CHECKs of `delivery_carrier` (`margin >= -1`, `shipping_insurance` between 0 and 100).
- Unique constraints: `delivery_zip_prefix.name`, `repair_tags.name` (Odoo `_name_uniq`). Trigram index `repair_order.name` (Q4, migration
  `t12_repair__trigram_indexes`).
- Open selections without CHECK: `delivery_type` (extended by `sale_gelato`, `website_sale_collect`), `invoice_policy` (extended by `stock_delivery`),
  `variable` and `variable_factor` (built in code), `package_carrier_type` (carrier addons extend it).
- Secrets (ADR 0009): `res_company.gelato_api_key` and `gelato_webhook_secret` (sidecar `CompanySaleGelato`) hold only `enc:v1:` ciphertext, migration
  `t12_sale_gelato__z_secret_ciphertext`.
- `@api.constrains` rules are not ported.
