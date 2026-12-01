# Website commerce storage map (slice S19)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S19 is the sixth family of the stack part 2. It ports the 15 addons of the website and commerce family that slices S6 to S8 deferred because their tier is
10 or above (six addons at tier 10, `website_crm_iap_reveal` at 11, `website_sale` at 12, five at 13, `website_customer` and `website_sale_collect` at 14).
The slice stores data only. It does not render a shop, price a cart, call the IAP lead services or assign partners, and a mapped field does not establish
import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 15 addons of family s19 in `families.json` (local workflow notes, not committed) (tiers 10 to 14).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (42)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `crm_iap_lead_helpers` | `CrmIapLeadHelpers` | crm_iap_mine (10) | 3 |
| `crm_iap_lead_industry` | `CrmIapLeadIndustry` | crm_iap_mine (10) | 8 |
| `crm_iap_lead_industry_crm_iap_lead_mining_request_rel` | `CrmIapLeadIndustryCrmIapLeadMiningRequest` | crm_iap_mine (10) | 2 |
| `crm_iap_lead_industry_crm_reveal_rule_rel` | `CrmIapLeadIndustryCrmRevealRule` | website_crm_iap_reveal (11) | 2 |
| `crm_iap_lead_industry_division` | `CrmIapLeadIndustryDivision` | crm_iap_mine (10) | 6 |
| `crm_iap_lead_mining_request` | `CrmIapLeadMiningRequest` | crm_iap_mine (10) | 13 |
| `crm_iap_lead_mining_request_crm_tag_rel` | `CrmIapLeadMiningRequestCrmTag` | crm_iap_mine (10) | 2 |
| `crm_iap_lead_mining_request_res_country_rel` | `CrmIapLeadMiningRequestResCountry` | crm_iap_mine (10) | 2 |
| `crm_iap_lead_mining_request_res_country_state_rel` | `CrmIapLeadMiningRequestResCountryState` | crm_iap_mine (10) | 2 |
| `crm_iap_lead_role` | `CrmIapLeadRole` | crm_iap_mine (10) | 6 |
| `crm_iap_lead_role_crm_reveal_rule_rel` | `CrmIapLeadRoleCrmRevealRule` | website_crm_iap_reveal (11) | 2 |
| `crm_iap_lead_seniority` | `CrmIapLeadSeniority` | crm_iap_mine (10) | 5 |
| `crm_lead_declined_partner` | `CrmLeadDeclinedPartner` | website_crm_partner_assign (13) | 2 |
| `crm_reveal_rule` | `CrmRevealRule` | website_crm_iap_reveal (11) | 21 |
| `crm_reveal_rule_crm_tag_rel` | `CrmRevealRuleCrmTag` | website_crm_iap_reveal (11) | 2 |
| `crm_reveal_rule_res_country_rel` | `CrmRevealRuleResCountry` | website_crm_iap_reveal (11) | 2 |
| `crm_reveal_rule_res_country_state_rel` | `CrmRevealRuleResCountryState` | website_crm_iap_reveal (11) | 2 |
| `crm_reveal_view` | `CrmRevealView` | website_crm_iap_reveal (11) | 6 |
| `delivery_carrier_stock_warehouse_rel` | `DeliveryCarrierStockWarehouse` | website_sale_collect (14) | 2 |
| `product_accessory_rel` | `ProductAccessory` | website_sale (12) | 2 |
| `product_alternative_rel` | `ProductAlternative` | website_sale (12) | 2 |
| `product_attribute_category` | `ProductAttributeCategory` | website_sale (12) | 5 |
| `product_feed` | `ProductFeed` | website_sale (12) | 11 |
| `product_feed_product_public_category_rel` | `ProductFeedProductPublicCategory` | website_sale (12) | 2 |
| `product_image` | `ProductImage` | website_sale (12) | 10 |
| `product_image_attribute_value_rel` | `ProductImageAttributeValue` | website_sale (12) | 2 |
| `product_product_image_rel` | `ProductProductImage` | website_sale (12) | 2 |
| `product_public_category` | `ProductPublicCategory` | website_sale (12) | 10 |
| `product_public_category_product_template_rel` | `ProductPublicCategoryProductTemplate` | website_sale (12) | 2 |
| `product_public_category_website_rel` | `ProductPublicCategoryWebsite` | website_sale (12) | 2 |
| `product_ribbon` | `ProductRibbon` | website_sale (12) | 11 |
| `product_stock_notification_rel` | `ProductStockNotification` | website_sale (12) | 6 |
| `product_wishlist` | `ProductWishlist` | website_sale (12) | 9 |
| `res_partner_activation` | `ResPartnerActivation` | website_crm_partner_assign (13) | 6 |
| `res_partner_res_partner_tag_rel` | `ResPartnerResPartnerTag` | website_customer (14) | 2 |
| `res_partner_tag` | `ResPartnerTag` | website_customer (14) | 6 |
| `sale_order_disabled_auto_rewards_rel` | `SaleOrderDisabledAutoRewards` | website_sale_loyalty (13) | 2 |
| `uom_uom_website_rel` | `UomUomWebsite` | website_sale (12) | 2 |
| `website_checkout_step` | `WebsiteCheckoutStep` | website_sale (12) | 10 |
| `website_extra_step_category_rel` | `WebsiteExtraStepCategory` | website_sale (12) | 2 |
| `website_sale_extra_field` | `WebsiteSaleExtraField` | website_sale (12) | 6 |
| `withdrawal_request` | `WithdrawalRequest` | website_sale (12) | 8 |

## Sidecars (32, 120 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_move` | `AccountMoveWebsiteSale` | website_sale (12) | 1 |
| `crm_lead` | `CrmLeadCrmIapEnrich` | crm_iap_enrich (10) | 1 |
| `crm_lead` | `CrmLeadCrmIapMine` | crm_iap_mine (10) | 1 |
| `crm_lead` | `CrmLeadWebsiteCrmIapReveal` | website_crm_iap_reveal (11) | 3 |
| `crm_lead` | `CrmLeadWebsiteCrmPartnerAssign` | website_crm_partner_assign (13) | 4 |
| `delivery_carrier` | `DeliveryCarrierWebsiteSale` | website_sale (12) | 4 |
| `digest_digest` | `DigestDigestWebsiteSale` | website_sale (12) | 1 |
| `hr_job` | `HrJobWebsiteHrRecruitment` | website_hr_recruitment (10) | 3 |
| `loyalty_program` | `LoyaltyProgramWebsiteSaleLoyalty` | website_sale_loyalty (13) | 1 |
| `loyalty_rule` | `LoyaltyRuleWebsiteSaleLoyalty` | website_sale_loyalty (13) | 1 |
| `payment_provider` | `PaymentProviderWebsitePayment` | website_payment (10) | 1 |
| `payment_provider` | `PaymentProviderWebsiteSaleCollect` | website_sale_collect (14) | 1 |
| `product_attribute` | `ProductAttributeWebsiteSale` | website_sale (12) | 5 |
| `product_document` | `ProductDocumentWebsiteSale` | website_sale (12) | 1 |
| `product_pricelist` | `ProductPricelistWebsiteSale` | website_sale (12) | 4 |
| `product_product` | `ProductVariantWebsiteSale` | website_sale (12) | 1 |
| `product_template` | `ProductTemplateWebsiteSale` | website_sale (12) | 21 |
| `res_company` | `CompanyWebsiteSale` | website_sale (12) | 1 |
| `res_partner` | `PartnerWebsiteCrmPartnerAssign` | website_crm_partner_assign (13) | 8 |
| `res_partner` | `PartnerWebsiteSaleStock` | website_sale_stock (13) | 1 |
| `res_partner_grade` | `ResPartnerGradeWebsiteCrmPartnerAssign` | website_crm_partner_assign (13) | 1 |
| `sale_order` | `SaleOrderWebsiteSale` | website_sale (12) | 4 |
| `stock_picking` | `StockPickingWebsiteSaleStock` | website_sale_stock (13) | 1 |
| `stock_warehouse` | `StockWarehouseWebsiteSaleCollect` | website_sale_collect (14) | 1 |
| `utm_campaign` | `UtmCampaignMassMailingCrmSms` | mass_mailing_crm_sms (10) | 1 |
| `website` | `WebsiteWebsiteProfile` | website_profile (10) | 1 |
| `website` | `WebsiteWebsiteSale` | website_sale (12) | 41 |
| `website` | `WebsiteWebsiteSaleMassMailing` | website_sale_mass_mailing (13) | 1 |
| `website` | `WebsiteWebsiteSaleStock` | website_sale_stock (13) | 1 |
| `website_snippet_filter` | `WebsiteSnippetFilterWebsiteSale` | website_sale (12) | 1 |
| `website_track` | `WebsiteTrackWebsiteSale` | website_sale (12) | 1 |
| `withdrawal_request` | `WithdrawalRequestWebsiteSaleProject` | website_sale_project (13) | 2 |

## Not ported

- Tax-blocked (Q6): none new in this family. No table or column of the family points at `account_tax`, `account_tax_group`,
  `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns stay untouched.
- Report rows already stored by an existing model (2): `hr_job.description` (`website_hr_recruitment`) and `delivery_carrier.delivery_type`
  (`website_sale_collect`, selection values only).
- Report rows absent from the live capture (2): `hr_department.display_name` and `hr_job.website_published` (`website_hr_recruitment`).
- `crm_reveal_view.create_date` is the audit column of the new table, not a separate column.
- Mixin columns of the new tables that no report row names (`website_id`, SEO metadata and publishing columns of `product_public_category`,
  `website_checkout_step` and `res_partner_tag`) are not ported; the drafter listed 16 such skips.
- All 42 deferred tables and all other report rows are ported.

## Credentials (ADR 0009)

No column of the family qualifies. `product_feed.access_token` is the lookup token of the public feed URL and stays plain (ADR 0009 decision 7).

## Indexes and constraints

- 55 new CHECKs: 30 closed selections, 23 `jsonb` object checks for translated columns and 2 copied from Odoo `models.Constraint`
  (`crm_reveal_rule.extra_contacts` between 1 and 5, `product_template.minimum_quantity >= 0` on the `ProductTemplateWebsiteSale` sidecar).
- 7 unique indexes: the `name` of the four `crm_iap_lead_*` lookup tables, `product_stock_notification_rel (product_id, website_id, partner_id)`,
  `product_wishlist (product_id, partner_id)` and `crm_reveal_view (reveal_rule_id, reveal_ip)`; one index `crm_reveal_view (reveal_state, created_at)`.
- 5 trigram indexes (Q4, migration `t12_website_sale__trigram_indexes`): `product_template` `description`, `description_sale`,
  `website_description`, `description_ecommerce` and `variants_default_code`.
- Not ported: the partial index `res_partner (country_id, grade_id) WHERE is_published` of `website_crm_partner_assign` (spans a sidecar column and core
  columns), the five `GIST` fuzzy-search indexes of `website_sale` (Odoo builds them only with `pg_trgm`; whether the reference database has them is unknown) and the
  `@api.constrains` rules.
