# Point of sale storage map (slice S18)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S18 is the fifth family of the stack part 2. It ports the 29 `pos_*` addons that slices S6 to S9 deferred because their tier is 10 or above
(25 addons at tier 10, `pos_self_order` at tier 11, `pos_online_payment_self_order`, `pos_sale` and `pos_self_order_sms` at tier 12). The slice stores data
only. It does not run payment terminals, loyalty rules, kitchen courses, self-order flows or stock moves of POS orders, and a mapped field does not
establish import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6); credential columns hold ciphertext only (ADR 0009).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 29 addons of family s18 in `families.json` (local workflow notes, not committed) (tiers 10, 11 and 12).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (20)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `hr_employee_pos_session_rel` | `HrEmployeePosSession` | pos_hr (10) | 2 |
| `ir_attachment_pos_config_rel` | `IrAttachmentPosConfig` | pos_self_order (11) | 2 |
| `loyalty_program_pos_config_rel` | `LoyaltyProgramPosConfig` | pos_loyalty (10) | 2 |
| `payment_provider_pos_payment_method_rel` | `PaymentProviderPosPaymentMethod` | pos_online_payment (10) | 2 |
| `pos_config_pos_self_order_custom_link_rel` | `PosConfigPosSelfOrderCustomLink` | pos_self_order (11) | 2 |
| `pos_config_res_lang_rel` | `PosConfigResLang` | pos_self_order (11) | 2 |
| `pos_config_restaurant_floor_rel` | `PosConfigRestaurantFloor` | pos_restaurant (10) | 2 |
| `pos_course` | `PosCourse` | pos_restaurant (10) | 5 |
| `pos_hr_cashier_employee_hr_employee` | `PosHrCashierEmployeeHrEmployee` | pos_hr (10) | 2 |
| `pos_hr_manager_employee_hr_employee` | `PosHrManagerEmployeeHrEmployee` | pos_hr (10) | 2 |
| `pos_hr_restrictive_employee_hr_employee` | `PosHrRestrictiveEmployeeHrEmployee` | pos_hr (10) | 2 |
| `pos_hr_supervised_employee_hr_employee` | `PosHrSupervisedEmployeeHrEmployee` | pos_hr (10) | 2 |
| `pos_pack_operation_lot` | `PosPackOperationLot` | pos_stock (10) | 5 |
| `pos_self_order_background_rels` | `PosSelfOrderBackgroundRels` | pos_self_order (11) | 2 |
| `pos_self_order_custom_link` | `PosSelfOrderCustomLink` | pos_self_order (11) | 8 |
| `restaurant_floor` | `RestaurantFloor` | pos_restaurant (10) | 7 |
| `restaurant_order_course` | `RestaurantOrderCourse` | pos_restaurant (10) | 10 |
| `restaurant_table` | `RestaurantTable` | pos_restaurant (10) | 10 |
| `stock_reference_pos_order_rel` | `StockReferencePosOrder` | pos_stock (10) | 2 |
| `transaction_lipa_na_mpesa` | `TransactionLipaNaMpesa` | pos_safaricom (10) | 8 |

## Sidecars (65, 177 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_bank_statement_line` | `AccountBankStatementLinePosHr` | pos_hr (10) | 1 |
| `account_payment` | `AccountPaymentPosOnlinePayment` | pos_online_payment (10) | 1 |
| `event_registration` | `EventRegistrationPosEvent` | pos_event (10) | 2 |
| `event_registration_answer` | `EventRegistrationAnswerPosEvent` | pos_event (10) | 1 |
| `loyalty_card` | `LoyaltyCardPosLoyalty` | pos_loyalty (10) | 1 |
| `loyalty_mail` | `LoyaltyMailPosLoyalty` | pos_loyalty (10) | 1 |
| `loyalty_program` | `LoyaltyProgramPosLoyalty` | pos_loyalty (10) | 1 |
| `loyalty_rule` | `LoyaltyRulePosLoyalty` | pos_loyalty (10) | 1 |
| `payment_transaction` | `PaymentTransactionPosOnlinePayment` | pos_online_payment (10) | 1 |
| `pos_category` | `PosCategoryPosRestaurant` | pos_restaurant (10) | 1 |
| `pos_config` | `PosConfigPosAdyen` | pos_adyen (10) | 1 |
| `pos_config` | `PosConfigPosDiscount` | pos_discount (10) | 3 |
| `pos_config` | `PosConfigPosOnlinePaymentSelfOrder` | pos_online_payment_self_order (12) | 1 |
| `pos_config` | `PosConfigPosRestaurant` | pos_restaurant (10) | 4 |
| `pos_config` | `PosConfigPosSale` | pos_sale (12) | 3 |
| `pos_config` | `PosConfigPosSelfOrder` | pos_self_order (11) | 8 |
| `pos_config` | `PosConfigPosSms` | pos_sms (10) | 1 |
| `pos_config` | `PosConfigPosStock` | pos_stock (10) | 5 |
| `pos_order` | `PosOrderPosHr` | pos_hr (10) | 2 |
| `pos_order` | `PosOrderPosLoyalty` | pos_loyalty (10) | 4 |
| `pos_order` | `PosOrderPosOnlinePayment` | pos_online_payment (10) | 1 |
| `pos_order` | `PosOrderPosOnlinePaymentSelfOrder` | pos_online_payment_self_order (12) | 1 |
| `pos_order` | `PosOrderPosRestaurant` | pos_restaurant (10) | 2 |
| `pos_order` | `PosOrderPosSale` | pos_sale (12) | 1 |
| `pos_order` | `PosOrderPosSelfOrder` | pos_self_order (11) | 2 |
| `pos_order` | `PosOrderPosStock` | pos_stock (10) | 1 |
| `pos_order_line` | `PosOrderLinePosEvent` | pos_event (10) | 1 |
| `pos_order_line` | `PosOrderLinePosLoyalty` | pos_loyalty (10) | 5 |
| `pos_order_line` | `PosOrderLinePosRestaurant` | pos_restaurant (10) | 1 |
| `pos_order_line` | `PosOrderLinePosSale` | pos_sale (12) | 4 |
| `pos_order_line` | `PosOrderLinePosSelfOrder` | pos_self_order (11) | 1 |
| `pos_payment` | `PosPaymentPosBancontactPay` | pos_bancontact_pay (10) | 1 |
| `pos_payment` | `PosPaymentPosDpopay` | pos_dpopay (10) | 3 |
| `pos_payment` | `PosPaymentPosHr` | pos_hr (10) | 1 |
| `pos_payment` | `PosPaymentPosOnlinePayment` | pos_online_payment (10) | 1 |
| `pos_payment` | `PosPaymentPosPineLabs` | pos_pine_labs (10) | 1 |
| `pos_payment` | `PosPaymentPosRazorpay` | pos_razorpay (10) | 2 |
| `pos_payment` | `PosPaymentPosSafaricom` | pos_safaricom (10) | 1 |
| `pos_payment` | `PosPaymentPosVivaCom` | pos_viva_com (10) | 1 |
| `pos_payment_method` | `PosPaymentMethodPosAdyen` | pos_adyen (10) | 5 |
| `pos_payment_method` | `PosPaymentMethodPosBancontactPay` | pos_bancontact_pay (10) | 4 |
| `pos_payment_method` | `PosPaymentMethodPosCashdro` | pos_cashdro (10) | 4 |
| `pos_payment_method` | `PosPaymentMethodPosCashmatic` | pos_cashmatic (10) | 4 |
| `pos_payment_method` | `PosPaymentMethodPosDpopay` | pos_dpopay (10) | 8 |
| `pos_payment_method` | `PosPaymentMethodPosGloryCash` | pos_glory_cash (10) | 4 |
| `pos_payment_method` | `PosPaymentMethodPosMercadoPago` | pos_mercado_pago (10) | 4 |
| `pos_payment_method` | `PosPaymentMethodPosMollie` | pos_mollie (10) | 2 |
| `pos_payment_method` | `PosPaymentMethodPosPineLabs` | pos_pine_labs (10) | 6 |
| `pos_payment_method` | `PosPaymentMethodPosQfpay` | pos_qfpay (10) | 5 |
| `pos_payment_method` | `PosPaymentMethodPosRazorpay` | pos_razorpay (10) | 5 |
| `pos_payment_method` | `PosPaymentMethodPosSafaricom` | pos_safaricom (10) | 9 |
| `pos_payment_method` | `PosPaymentMethodPosStripe` | pos_stripe (10) | 1 |
| `pos_payment_method` | `PosPaymentMethodPosSumup` | pos_sumup (10) | 4 |
| `pos_payment_method` | `PosPaymentMethodPosVivaCom` | pos_viva_com (10) | 8 |
| `pos_payment_method` | `PosPaymentMethodPosWorldline` | pos_worldline (10) | 4 |
| `pos_preset` | `PosPresetPosRestaurant` | pos_restaurant (10) | 1 |
| `pos_preset` | `PosPresetPosSelfOrder` | pos_self_order (11) | 16 |
| `pos_preset` | `PosPresetPosSelfOrderSms` | pos_self_order_sms (12) | 1 |
| `pos_session` | `PosSessionPosHr` | pos_hr (10) | 1 |
| `pos_session` | `PosSessionPosStock` | pos_stock (10) | 1 |
| `product_template` | `ProductTemplatePosSelfOrder` | pos_self_order (11) | 1 |
| `res_company` | `CompanyPosStock` | pos_stock (10) | 1 |
| `restaurant_table` | `RestaurantTablePosSelfOrder` | pos_self_order (11) | 1 |
| `stock_picking` | `StockPickingPosStock` | pos_stock (10) | 2 |
| `stock_warehouse` | `StockWarehousePosStock` | pos_stock (10) | 1 |

## Not ported

- Tax-blocked (Q6): none new in this family. No table or column of the family points at `account_tax`, `account_tax_group`,
  `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns stay untouched, including the fiscal position
  columns of `pos_config`, `pos_order` and `pos_preset` and `account_tax_pos_order_line_rel`.
- Report rows already stored by an existing model (6): `pos_order.currency_rate` (`pos_sale`), `pos_order.source` and `pos_snooze.type` (`pos_self_order`),
  `pos_printer.printer_type` (`pos_imin`), `barcode_rule.type` (`pos_loyalty`), `pos_payment_method.type` (`pos_online_payment`). The addons only add
  selection values to columns that earlier families already store.
- All 20 deferred tables and all other report rows are ported.

## Credentials (ADR 0009)

19 columns on the `pos_payment_method` sidecars hold only ciphertext: `adyen_api_key`, `bancontact_api_key`, `cashdro_password`, `cashmatic_password`,
`dpopay_bearer_token`, `dpopay_client_secret`, `glory_password`, `mp_bearer_token`, `mp_webhook_secret_key`, `pine_labs_security_token`,
`qfpay_notification_key`, `qfpay_pos_key`, `razorpay_api_key`, `consumer_secret` (`pos_safaricom`), `sumup_api_key`, `viva_com_api_key`,
`viva_com_bearer_token`, `viva_com_client_secret`, `worldline_api_key`. One `t10_<addon>__z_secret_ciphertext` migration per addon adds the CHECKs.
`viva_com_webhook_verification_key` stays plain: Odoo uses it as the lookup token of the Viva webhook (ADR 0009 decision 7).

## Constraints

- 17 new CHECKs: 16 closed selections and one `jsonb` object check (`pos_self_order_custom_link.name`, translated). No Odoo `models.Constraint`
  CHECK exists in the family. The 19 ciphertext CHECKs of the `z_secret_ciphertext` migrations come on top.
- Unique constraint: `pos_course (name)` (Odoo `_name_unique`).
- Open selection without CHECK: `pos_config.self_ordering_pay_after` (extended by `selection_add`).
- The `@api.constrains` rules (terminal credentials, bancontact currency, online payment methods, self-order kiosks) are not ported.
