# Sales, CRM and point of sale storage map (slice S6)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S6 of the port stack: `sales_team`, `utm`, `crm`, `im_livechat`, `loyalty`, `point_of_sale` and the small addons that
extend them, up to tier 9. It stores data only. It does not price orders, run loyalty rules, route live chats, close a
POS session or post an order. A mapped field does not establish import support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python AST:
  `addons/crm`, `im_livechat`, `loyalty`, `point_of_sale`, `crm_livechat`, `iap_crm`, `payment_custom`, `utm`, `sales_team`.
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`. Column set, nullability and storage type of every
  ported column come from it.
- Scope: S6 rows of `05-addon-order.csv` (local workflow notes, not committed). Addons at tier 10 and above are deferred (below).
- Not verified: no reference database was built for this slice, so constraint and index names are not compared with a
  real Odoo catalog.

## Ported (69 tables, 23 sidecars)

Column counts include `id` and the audit pair for tables with an `id`, and exclude the key column for sidecars. No column
was added in place to an existing table: `crm_team`, `crm_team_member` and `utm_campaign` already stored what `sales_team`
and `utm` declare, so the `crm` columns on them are sidecars.

| Odoo model or table | Rewrite model | Addon (tier) | Kind |
| --- | --- | --- | --- |
| `calendar_event` | `CalendarEventCrm` | crm (8) | Sidecar, 1 columns |
| `crm.lead` | `CrmLead` | crm (8) | Table with an `id`, 57 columns |
| `crm.lead.scoring.frequency` | `CrmLeadScoringFrequency` | crm (8) | Table with an `id`, 8 columns |
| `crm.lead.scoring.frequency.field` | `CrmLeadScoringFrequencyField` | crm (8) | Table with an `id`, 5 columns |
| `crm.lost.reason` | `CrmLostReason` | crm (8) | Table with an `id`, 5 columns |
| `crm.recurring.plan` | `CrmRecurringPlan` | crm (8) | Table with an `id`, 7 columns |
| `crm.stage` | `CrmStage` | crm (8) | Table with an `id`, 9 columns |
| `crm_stage_crm_team_rel` | `CrmStageCrmTeam` | crm (8) | Relation table, 2 columns |
| `crm_tag_rel` | `CrmLeadTag` | crm (8) | Relation table, 2 columns |
| `crm_team` | `SalesTeamCrm` | crm (8) | Sidecar, 6 columns |
| `crm_team_member` | `CrmTeamMemberCrm` | crm (8) | Sidecar, 3 columns |
| `digest_digest` | `DigestDigestCrm` | crm (8) | Sidecar, 2 columns |
| `chatbot.message` | `ChatbotMessage` | im_livechat (8) | Table with an `id`, 9 columns |
| `chatbot.script` | `ChatbotScript` | im_livechat (8) | Table with an `id`, 6 columns |
| `chatbot.script.answer` | `ChatbotScriptAnswer` | im_livechat (8) | Table with an `id`, 7 columns |
| `chatbot.script.step` | `ChatbotScriptStep` | im_livechat (8) | Table with an `id`, 7 columns |
| `chatbot_script_answer_chatbot_script_step_rel` | `ChatbotScriptAnswerChatbotScriptStep` | im_livechat (8) | Relation table, 2 columns |
| `chatbot_script_step_im_livechat_expertise_rel` | `ChatbotScriptStepImLivechatExpertise` | im_livechat (8) | Relation table, 2 columns |
| `digest_digest` | `DigestDigestImLivechat` | im_livechat (8) | Sidecar, 3 columns |
| `discuss_call_history_im_livechat_channel_member_history_rel` | `DiscussCallHistoryLivechatMember` | im_livechat (8) | Relation table, 2 columns |
| `discuss_channel` | `DiscussChannelImLivechat` | im_livechat (8) | Sidecar, 16 columns |
| `discuss_channel_im_livechat_expertise_rel` | `DiscussChannelImLivechatExpertise` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat.channel` | `ImLivechatChannel` | im_livechat (8) | Table with an `id`, 14 columns |
| `im_livechat.channel.member.history` | `ImLivechatChannelMemberHistory` | im_livechat (8) | Table with an `id`, 16 columns |
| `im_livechat.channel.rule` | `ImLivechatChannelRule` | im_livechat (8) | Table with an `id`, 10 columns |
| `im_livechat.expertise` | `ImLivechatExpertise` | im_livechat (8) | Table with an `id`, 5 columns |
| `im_livechat_channel_country_rel` | `ImLivechatChannelCountry` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat_channel_im_user` | `ImLivechatChannelOperator` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat_channel_member_history_discuss_channel_agent_rel` | `ImLivechatMemberHistoryAgentChannel` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat_channel_member_history_discuss_channel_bot_rel` | `ImLivechatMemberHistoryBotChannel` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat_channel_member_history_discuss_channel_customer_rel` | `ImLivechatMemberHistoryCustomerChannel` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat_channel_member_history_im_livechat_expertise_rel` | `ImLivechatMemberHistoryExpertise` | im_livechat (8) | Relation table, 2 columns |
| `im_livechat_expertise_res_users_settings_rel` | `ImLivechatExpertiseResUsersSettings` | im_livechat (8) | Relation table, 2 columns |
| `res_lang_res_users_settings_rel` | `UserSettingsLanguage` | im_livechat (8) | Relation table, 2 columns |
| `res_users_settings` | `UserSettingsImLivechat` | im_livechat (8) | Sidecar, 1 columns |
| `payment_provider` | `PaymentProviderPaymentCustom` | payment_custom (8) | Sidecar, 3 columns |
| `chatbot_script_step` | `ChatbotScriptStepCrmLivechat` | crm_livechat (9) | Sidecar, 1 columns |
| `crm_lead` | `CrmLeadCrmLivechat` | crm_livechat (9) | Sidecar, 1 columns |
| `discuss_channel` | `DiscussChannelCrmLivechat` | crm_livechat (9) | Sidecar, 1 columns |
| `crm_lead` | `CrmLeadIapCrm` | iap_crm (9) | Sidecar, 1 columns |
| `loyalty.card` | `LoyaltyCard` | loyalty (9) | Table with an `id`, 9 columns |
| `loyalty.history` | `LoyaltyHistory` | loyalty (9) | Table with an `id`, 12 columns |
| `loyalty.mail` | `LoyaltyMail` | loyalty (9) | Table with an `id`, 8 columns |
| `loyalty.program` | `LoyaltyProgram` | loyalty (9) | Table with an `id`, 19 columns |
| `loyalty.reward` | `LoyaltyReward` | loyalty (9) | Table with an `id`, 21 columns |
| `loyalty.rule` | `LoyaltyRule` | loyalty (9) | Table with an `id`, 17 columns |
| `loyalty_program_product_pricelist_rel` | `LoyaltyProgramProductPricelist` | loyalty (9) | Relation table, 2 columns |
| `loyalty_program_res_partner_rel` | `LoyaltyProgramResPartner` | loyalty (9) | Relation table, 2 columns |
| `loyalty_reward_product_product_rel` | `LoyaltyRewardProductProduct` | loyalty (9) | Relation table, 2 columns |
| `loyalty_rule_product_product_rel` | `LoyaltyRuleProductProduct` | loyalty (9) | Relation table, 2 columns |
| `account_bank_statement_line` | `AccountBankStatementLinePointOfSale` | point_of_sale (9) | Sidecar, 1 columns |
| `account_move` | `AccountMovePointOfSale` | point_of_sale (9) | Sidecar, 4 columns |
| `account_move_line` | `AccountMoveLinePointOfSale` | point_of_sale (9) | Sidecar, 1 columns |
| `account_payment` | `AccountPaymentPointOfSale` | point_of_sale (9) | Sidecar, 3 columns |
| `digest_digest` | `DigestDigestPointOfSale` | point_of_sale (9) | Sidecar, 1 columns |
| `pos.bill` | `PosBill` | point_of_sale (9) | Table with an `id`, 5 columns |
| `pos.category` | `PosCategory` | point_of_sale (9) | Table with an `id`, 11 columns |
| `pos.config` | `PosConfig` | point_of_sale (9) | Table with an `id`, 77 columns |
| `pos.note` | `PosNote` | point_of_sale (9) | Table with an `id`, 6 columns |
| `pos.order` | `PosOrder` | point_of_sale (9) | Table with an `id`, 42 columns |
| `pos.order.line` | `PosOrderLine` | point_of_sale (9) | Table with an `id`, 26 columns |
| `pos.payment` | `PosPayment` | point_of_sale (9) | Table with an `id`, 28 columns |
| `pos.payment.method` | `PosPaymentMethod` | point_of_sale (9) | Table with an `id`, 15 columns |
| `pos.prep.line` | `PosPrepLine` | point_of_sale (9) | Table with an `id`, 10 columns |
| `pos.prep.order` | `PosPrepOrder` | point_of_sale (9) | Table with an `id`, 5 columns |
| `pos.preset` | `PosPreset` | point_of_sale (9) | Table with an `id`, 17 columns |
| `pos.printer` | `PosPrinter` | point_of_sale (9) | Table with an `id`, 12 columns |
| `pos.session` | `PosSession` | point_of_sale (9) | Table with an `id`, 13 columns |
| `pos.snooze` | `PosSnooze` | point_of_sale (9) | Table with an `id`, 8 columns |
| `pos_bill_pos_config_rel` | `PosBillPosConfig` | point_of_sale (9) | Relation table, 2 columns |
| `pos_category_pos_config_rel` | `PosCategoryPosConfig` | point_of_sale (9) | Relation table, 2 columns |
| `pos_category_product_template_rel` | `PosCategoryProductTemplate` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_pos_note_rel` | `PosConfigPosNote` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_pos_payment_method_rel` | `PosConfigPosPaymentMethod` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_pos_preset_rel` | `PosConfigPosPreset` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_printer_rel` | `PosConfigPrinter` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_product_pricelist_rel` | `PosConfigProductPricelist` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_receipt_printer_rel` | `PosConfigReceiptPrinter` | point_of_sale (9) | Relation table, 2 columns |
| `pos_config_trust_relation` | `PosConfigTrustLink` | point_of_sale (9) | Relation table, 2 columns |
| `pos_order_line_product_template_attribute_value_rel` | `PosOrderLineProductTemplateAttributeValue` | point_of_sale (9) | Relation table, 2 columns |
| `pos_payment_method_config_fast_validation_relation` | `PosPaymentMethodConfigFastValidationRelation` | point_of_sale (9) | Relation table, 2 columns |
| `pos_payment_method_res_currency_rel` | `PosPaymentMethodResCurrency` | point_of_sale (9) | Relation table, 2 columns |
| `pos_prep_line_product_template_attribute_value_rel` | `PosPrepLineProductTemplateAttributeValue` | point_of_sale (9) | Relation table, 2 columns |
| `pos_product_optional_rel` | `PosProductOptional` | point_of_sale (9) | Relation table, 2 columns |
| `printer_category_rel` | `PrinterCategory` | point_of_sale (9) | Relation table, 2 columns |
| `product_attribute_custom_value` | `ProductAttributeCustomValuePointOfSale` | point_of_sale (9) | Sidecar, 2 columns |
| `product_combo` | `ProductComboPointOfSale` | point_of_sale (9) | Sidecar, 3 columns |
| `product_tag` | `ProductTagPointOfSale` | point_of_sale (9) | Sidecar, 1 columns |
| `product_template` | `ProductTemplatePointOfSale` | point_of_sale (9) | Sidecar, 4 columns |
| `refunded_invoices` | `PosOrderRefundedInvoice` | point_of_sale (9) | Relation table, 2 columns |
| `res_company` | `CompanyPointOfSale` | point_of_sale (9) | Sidecar, 3 columns |
| `uom_uom` | `UnitOfMeasurePointOfSale` | point_of_sale (9) | Sidecar, 1 columns |

## Historical scope and current omissions

### Historical tier-10+ deferral inventory (63 tables)

Update (S11): migration tiers are zero-padded (`t01_`, `t10_`), resolving the ordering problem. Later-family maps and `docs/DIFF.md` record which items were ported and which remain deferred.

Historical deferral from S6: migration ordering was resolved in S11 with zero-padded directories. The listed addons
were ported across S14-S20; this section records the original S6 scope boundary (505 report rows). `sale`, `sale_management`, `delivery`, `repair`,
`pos_restaurant` and `sale_loyalty` are included in this historical S6 inventory; sales, delivery, POS, and website
ports in S14-S20 document the later schema. Current unported tax references and remaining addon scope are tracked in
`docs/DIFF.md` and the corresponding later-family maps; they are not waiting on tier-ordering work.

| Addon (tier) | Tables |
| --- | --- |
| crm_iap_mine (10) | `crm_iap_lead_helpers`, `crm_iap_lead_industry`, `crm_iap_lead_industry_crm_iap_lead_mining_request_rel`, `crm_iap_lead_industry_division`, `crm_iap_lead_mining_request`, `crm_iap_lead_mining_request_crm_tag_rel`, `crm_iap_lead_mining_request_res_country_rel`, `crm_iap_lead_mining_request_res_country_state_rel`, `crm_iap_lead_role`, `crm_iap_lead_seniority` |
| pos_loyalty (10) | `loyalty_program_pos_config_rel` |
| pos_online_payment (10) | `payment_provider_pos_payment_method_rel` |
| pos_restaurant (10) | `pos_config_restaurant_floor_rel`, `pos_course`, `restaurant_floor`, `restaurant_order_course`, `restaurant_table` |
| pos_safaricom (10) | `transaction_lipa_na_mpesa` |
| pos_stock (10) | `pos_pack_operation_lot`, `stock_reference_pos_order_rel` |
| sale (10) | `account_tax_sale_order_line_rel`, `product_optional_rel`, `product_template_attribute_value_sale_order_line_rel`, `sale_order`, `sale_order_line`, `sale_order_line_accrual_move_rel`, `sale_order_line_invoice_rel`, `sale_order_tag_rel`, `sale_order_transaction_rel` |
| delivery (11) | `delivery_carrier`, `delivery_carrier_country_rel`, `delivery_carrier_state_rel`, `delivery_price_rule`, `delivery_zip_prefix`, `delivery_zip_prefix_rel`, `product_tag_delivery_carrier_excluded_rel`, `product_tag_delivery_carrier_must_have_rel` |
| partnership (11) | `res_partner_grade` |
| sale_edi_ubl (11) | `customer_product_reference` |
| sale_loyalty (11) | `loyalty_card_sale_order_rel`, `loyalty_rule_sale_order_rel`, `sale_order_coupon_points` |
| sale_management (11) | `account_tax_sale_order_template_line_rel`, `crm_team_sale_order_template_rel`, `product_template_attribute_value_sale_order_template_line_rel`, `sale_order_template`, `sale_order_template_line` |
| sale_stock (11) | `return_reason`, `sale_order_line_stock_route_rel`, `stock_reference_sale_rel` |
| repair (12) | `repair_order`, `repair_order_repair_tags_rel`, `repair_service_line`, `repair_tags`, `stock_reference_repair_rel` |
| sale_pdf_quote_builder (12) | `header_footer_quotation_template_rel`, `product_document_sale_pdf_form_field_rel`, `quotation_document`, `quotation_document_sale_order_rel`, `quotation_document_sale_pdf_form_field_rel`, `sale_order_line_product_document_rel`, `sale_pdf_form_field` |
| stock_delivery (12) | `stock_route_shipping` |

Tableless addons also appeared in this S6 deferral inventory; later-family maps and `docs/DIFF.md` record current port status: `crm_iap_enrich`, `mrp_delivery`, `mrp_repair`, `mrp_subcontracting_dropshipping`, `pos_account_tax_python`, `pos_bancontact_pay`, `pos_cashdro`, `pos_cashmatic`, `pos_discount`, `pos_dpopay`, `pos_edi_ubl`, `pos_glory_cash`, `pos_imin`, `pos_mercado_pago`, `pos_mrp`, `pos_partner_autocomplete`, `pos_pine_labs`, `pos_qfpay`, `pos_razorpay`, `pos_repair`, `pos_restaurant_loyalty`, `pos_sale`, `pos_sale_delivery`, `pos_sale_loyalty`, `pos_sale_margin`, `pos_sale_stock`, `pos_sms`, `pos_sumup`, `pos_viva_com`, `pos_worldline`, `purchase_alternative_sale`, `purchase_repair`, `sale_crm`, `sale_gelato`, `sale_gelato_stock`, `sale_loyalty_delivery`, `sale_margin`, `sale_mrp`, `sale_mrp_margin`, `sale_product_matrix`, `sale_purchase`, `sale_purchase_stock`, `sale_service`, `sale_sms`, `sale_stock_margin`, `sale_stock_product_expiry`, `spreadsheet_dashboard_sale`, `stock_dropshipping`.

### Tax-blocked: join table (1), FK-dependent join table (1) and columns (3)

The tax-configuration rule text was not found, so the rule is not guessed.

- `account_fiscal_position_pos_config_rel` (`point_of_sale`): join of the blocked fiscal position configuration, inferred.
- `account_tax_pos_order_line_rel` (`point_of_sale`): its foreign key would point at the blocked `account_tax`.
- `pos_config.default_fiscal_position_id`, `pos_order.fiscal_position_id`, `pos_preset.fiscal_position_id`: point at the
  blocked `account_fiscal_position`.

### Other columns not ported or stored under another name

- Columns of S6 tables declared by addons outside the original S6 scope (`sale_*`, `pos_*`, `delivery`, `repair`,
  `crm_iap_*`): historical count 252. Later families ported some; current omissions and tax dependencies are listed
  in `docs/DIFF.md` and the S14-S20 maps. Tier ordering is resolved.
- `utm_reference` of `crm_lead` (declared through `utm.mixin`) is stored inline on `CrmLead`, not as a tier 2 sidecar,
  because a tier 2 migration cannot reference a tier 8 table (S2 decision 3).
- Foreign keys of the ported tables that point at a deferred table are not created. The column is not ported either.
- Trigram indexes of `crm_lead` (`name`, `contact_name`, `partner_name`, `email_from`, `email_normalized`): not ported
  (no `pg_trgm`, S4 decision 9).

## Constraints

- 62 new CHECKs: 32 closed selections, 18 `jsonb` object checks on translated columns, 12 copied from `models.Constraint`
  (`crm_lead`, `crm_recurring_plan`, `im_livechat_channel`, `im_livechat_channel_member_history`, `loyalty_history` x2,
  `loyalty_program` x2, `loyalty_reward` x3, `loyalty_rule`).
- 10 unique keys copied from `models.Constraint`, `models.UniqueIndex` and `models.Index`: `chatbot_message.mail_message_id`,
  `im_livechat_channel_member_history` (3), `im_livechat_expertise.name`, `pos_note.name`, `pos_order.uuid`,
  `pos_order_line.uuid`, `pos_payment.uuid`, `loyalty_card.code`.
- 4 explicit indexes beyond foreign key indexes: `crm_lead (user_id, team_id, type)`, `crm_lead (create_date, team_id)`,
  `crm_lead (priority DESC, id DESC) WHERE active IS TRUE` and `chatbot_message (discuss_channel_id, user_raw_script_answer_id) WHERE user_raw_script_answer_id IS NOT NULL`.
- `l10n_in_pos` `pos_payment_method.upi_identifier` unique key: not ported (country addon, outside S6).
- `@api.constrains` rules are not ported.

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see `docs/DIFF.md` "Port stack: Q4".
