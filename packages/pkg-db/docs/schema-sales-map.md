# Sales storage map (slice S15)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S15 is the second family of the stack part 2. It ports the 20 addons that slices S6 to S8 deferred because their tier is 10 or higher
(`sale` at tier 10, then 11 to 14). The slice stores data only. It does not compute prices, taxes, margins, invoicing status, loyalty
rewards, delivery quantities, templates or PDF forms, and a mapped field does not establish import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 20 addons of family s15 in `families.json` (local workflow notes, not committed) (tiers 10 to 14).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (27)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `crm_team_sale_order_template_rel` | `CrmTeamSaleOrderTemplate` | sale_management (11) | 2 |
| `customer_product_reference` | `CustomerProductReference` | sale_edi_ubl (11) | 6 |
| `header_footer_quotation_template_rel` | `HeaderFooterQuotationTemplate` | sale_pdf_quote_builder (12) | 2 |
| `loyalty_card_sale_order_rel` | `LoyaltyCardSaleOrder` | sale_loyalty (11) | 2 |
| `loyalty_rule_sale_order_rel` | `LoyaltyRuleSaleOrder` | sale_loyalty (11) | 2 |
| `product_document_sale_pdf_form_field_rel` | `ProductDocumentSalePdfFormField` | sale_pdf_quote_builder (12) | 2 |
| `product_optional_rel` | `ProductOptional` | sale (10) | 2 |
| `product_template_attribute_value_sale_order_line_rel` | `ProductTemplateAttributeValueSaleOrderLine` | sale (10) | 2 |
| `product_template_attribute_value_sale_order_template_line_rel` | `ProductTemplateAttributeValueSaleOrderTemplateLine` | sale_management (11) | 2 |
| `quotation_document` | `QuotationDocument` | sale_pdf_quote_builder (12) | 8 |
| `quotation_document_sale_order_rel` | `QuotationDocumentSaleOrder` | sale_pdf_quote_builder (12) | 2 |
| `quotation_document_sale_pdf_form_field_rel` | `QuotationDocumentSalePdfFormField` | sale_pdf_quote_builder (12) | 2 |
| `res_partner_grade` | `ResPartnerGrade` | partnership (11) | 8 |
| `return_reason` | `ReturnReason` | sale_stock (11) | 5 |
| `sale_order` | `SaleOrder` | sale (10) | 47 |
| `sale_order_coupon_points` | `SaleOrderCouponPoints` | sale_loyalty (11) | 6 |
| `sale_order_line` | `SaleOrderLine` | sale (10) | 43 |
| `sale_order_line_accrual_move_rel` | `SaleOrderLineAccrualMove` | sale (10) | 2 |
| `sale_order_line_invoice_rel` | `SaleOrderLineInvoice` | sale (10) | 2 |
| `sale_order_line_product_document_rel` | `SaleOrderLineProductDocument` | sale_pdf_quote_builder (12) | 2 |
| `sale_order_line_stock_route_rel` | `SaleOrderLineStockRoute` | sale_stock (11) | 2 |
| `sale_order_tag_rel` | `SaleOrderTag` | sale (10) | 2 |
| `sale_order_template` | `SaleOrderTemplate` | sale_management (11) | 16 |
| `sale_order_template_line` | `SaleOrderTemplateLine` | sale_management (11) | 18 |
| `sale_order_transaction_rel` | `SaleOrderTransaction` | sale (10) | 2 |
| `sale_pdf_form_field` | `SalePdfFormField` | sale_pdf_quote_builder (12) | 6 |
| `stock_reference_sale_rel` | `StockReferenceSale` | sale_stock (11) | 2 |

## Sidecars (50, 94 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_analytic_line` | `AccountAnalyticLineSale` | sale (10) | 3 |
| `account_analytic_line` | `AccountAnalyticLineSaleProject` | sale_project (13) | 2 |
| `account_move` | `AccountMoveSale` | sale (10) | 4 |
| `account_move_line` | `AccountMoveLineSale` | sale (10) | 1 |
| `digest_digest` | `DigestDigestSaleManagement` | sale_management (11) | 1 |
| `hr_expense` | `HrExpenseSaleExpense` | sale_expense (12) | 3 |
| `loyalty_card` | `LoyaltyCardSaleLoyalty` | sale_loyalty (11) | 1 |
| `loyalty_program` | `LoyaltyProgramSaleLoyalty` | sale_loyalty (11) | 1 |
| `mrp_production` | `MrpProductionSaleMrp` | sale_mrp (12) | 1 |
| `payment_provider` | `PaymentProviderSale` | sale (10) | 1 |
| `product_attribute_custom_value` | `ProductAttributeCustomValueSale` | sale (10) | 1 |
| `product_attribute_custom_value` | `ProductAttributeCustomValueSaleManagement` | sale_management (11) | 1 |
| `product_category` | `ProductCategorySale` | sale (10) | 2 |
| `product_document` | `ProductDocumentSale` | sale (10) | 1 |
| `product_template` | `ProductTemplatePartnership` | partnership (11) | 1 |
| `product_template` | `ProductTemplateSale` | sale (10) | 5 |
| `product_template` | `ProductTemplateSaleProductMatrix` | sale_product_matrix (11) | 1 |
| `product_template` | `ProductTemplateSaleProject` | sale_project (13) | 4 |
| `project_milestone` | `ProjectMilestoneSaleProject` | sale_project (13) | 2 |
| `project_project` | `ProjectProjectCrmSaleProject` | crm_sale_project (14) | 1 |
| `project_project` | `ProjectProjectSaleProject` | sale_project (13) | 3 |
| `project_task` | `ProjectTaskSaleProject` | sale_project (13) | 2 |
| `purchase_order_line` | `PurchaseOrderLineSalePurchase` | sale_purchase (11) | 1 |
| `res_company` | `CompanyPartnership` | partnership (11) | 1 |
| `res_company` | `CompanySale` | sale (10) | 11 |
| `res_company` | `CompanySaleStock` | sale_stock (11) | 3 |
| `res_partner` | `PartnerPartnership` | partnership (11) | 1 |
| `res_partner` | `PartnerSale` | sale (10) | 3 |
| `res_users` | `UserSaleStock` | sale_stock (11) | 1 |
| `sale_order` | `SaleOrderSaleCrm` | sale_crm (11) | 1 |
| `sale_order` | `SaleOrderSaleManagement` | sale_management (11) | 1 |
| `sale_order` | `SaleOrderSaleMargin` | sale_margin (12) | 2 |
| `sale_order` | `SaleOrderSalePdfQuoteBuilder` | sale_pdf_quote_builder (12) | 1 |
| `sale_order` | `SaleOrderSaleProductMatrix` | sale_product_matrix (11) | 1 |
| `sale_order` | `SaleOrderSaleProject` | sale_project (13) | 1 |
| `sale_order` | `SaleOrderSaleStock` | sale_stock (11) | 3 |
| `sale_order_line` | `SaleOrderLineSaleEdiUbl` | sale_edi_ubl (11) | 1 |
| `sale_order_line` | `SaleOrderLineSaleExpenseMargin` | sale_expense_margin (13) | 1 |
| `sale_order_line` | `SaleOrderLineSaleLoyalty` | sale_loyalty (11) | 4 |
| `sale_order_line` | `SaleOrderLineSaleManagement` | sale_management (11) | 1 |
| `sale_order_line` | `SaleOrderLineSaleMargin` | sale_margin (12) | 3 |
| `sale_order_line` | `SaleOrderLineSaleProject` | sale_project (13) | 2 |
| `sale_order_line` | `SaleOrderLineSaleService` | sale_service (12) | 1 |
| `sale_order_line` | `SaleOrderLineSaleStock` | sale_stock (11) | 1 |
| `sale_order_template_line` | `SaleOrderTemplateLineSaleMargin` | sale_margin (12) | 1 |
| `stock_move` | `StockMoveSaleStock` | sale_stock (11) | 1 |
| `stock_picking` | `StockPickingSaleStock` | sale_stock (11) | 2 |
| `stock_route` | `StockRouteSaleStock` | sale_stock (11) | 1 |
| `utm_campaign` | `UtmCampaignMassMailingSale` | mass_mailing_sale (11) | 1 |
| `utm_campaign` | `UtmCampaignMassMailingSaleSms` | mass_mailing_sale_sms (12) | 1 |

## Not ported

- Tax-blocked (Q6), new in this family: 2 link tables, `account_tax_sale_order_line_rel` and `account_tax_sale_order_template_line_rel`
  (both are already among the 20 blocked tables), and the column `sale_order.fiscal_position_id`. The 20 blocked tables and 77 columns stay untouched.
- Columns already stored by an existing model (4 report rows): `account_analytic_applicability.business_domain`, `project_project.partner_id`,
  `project_task.partner_id`, `account_analytic_line.category`.
- Not in the live capture: `res_company.account_invoiced_not_delivered_id` and `res_company.account_invoices_to_issue_id` (`sale`).
- Columns of `sale_order` and `sale_order_line` that other addons declare (`delivery`, `website_sale`, `event_sale`, `l10n_*`, `repair`,
  `sale_timesheet`): they belong to later families, which add them as sidecars.
- `sale_service` index `_name_search_services_index` (`order_id DESC, sequence, id WHERE is_service`): `is_service` is a sidecar column of
  another table, so one index cannot cover it.

## Constraints

- 30 new CHECKs: closed selections, translated-name object checks, and the Odoo `models.Constraint` CHECKs of `sale_order`,
  `sale_order_line` and `sale_order_template_line`. `state` and `invoice_status` of `sale_order` and `state` of `sale_order_line` copy the
  `SALE_ORDER_STATE` and `INVOICE_STATUS` module constants (the drafter reads constants as open, so the CHECKs are written in `s15/overrides.py`).
- Unique constraints: `customer_product_reference` (product, partner), `sale_order_coupon_points` (order, coupon), `sale_pdf_form_field` (name, document type).
  Index `sale_order (date_order DESC, id DESC)`. Trigram index `sale_order.name` (Q4, migration `t10_sale__trigram_indexes`).
- Open selections without CHECK: `qty_delivered_method` (extended by `sale_stock`, `sale_project`, `sale_timesheet`), `product_template.service_type`,
  `product_template.invoice_policy`, `product_document.attached_on_sale` and the other selections that other addons extend or build in code.
- `@api.constrains` rules are not ported.
