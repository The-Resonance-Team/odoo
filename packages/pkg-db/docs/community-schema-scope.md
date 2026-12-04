# Community schema scope

This is an inventory and dependency plan, not a claim of installed-addon or
business-behavior parity. It is also not a complete per-addon contract proof;
`docs/CONTRACT-MAP.md` is a boundary inventory. See
[schema-inventory-plan.md](schema-inventory-plan.md) for the complete inventory
plan, coverage status, and stop lines, and `docs/PHASED-HANDOFF.md` for the
phased handoff contract. The source scan used Odoo 20 commit
`67611077d3eee3553491e6e6a8afe5d538dbeb7b` and direct manifests in
`odoo-old/addons/` and `odoo-old/odoo/addons/`.

## Addons

The scan found 670 manifests: 632 production candidates, 36 test-only addons,
one development tool, and one manifest-non-installable addon. It found all
explicit manifest dependencies and no cycles in that graph. This does not
prove that addons can all be installed together: auto-install conditions,
external dependencies, country profiles, and runtime registry construction
need separate verification. The base snapshot's registry had 690 records and
21 uninstallable addons; the difference from the source manifest scan is not
yet reconciled.

The scan found 240 localization-named addons, including 237 production
candidates and three test-only addons. Localizations remain in scope; none is
implemented by the slices documented here.

| Planning family                          | Addons | Current status                                                                              |
| ---------------------------------------- | -----: | ------------------------------------------------------------------------------------------- |
| Foundation                               |     30 | `base` has partial storage and technical metadata; behavior and other addons remain.        |
| Communication platform                   |     31 | `mail` has partial message/subtype/follower/mail storage; behavior and other addons remain. |
| Product catalog                          |      8 | `uom` and `product` have partial storage; behavior and other addons remain.                 |
| Accounting and analytic                  |     16 | Not implemented; editable tax configuration is blocked.                                     |
| Sales, CRM and point of sale             |     91 | `sales_team` has partial storage; behavior and other addons remain.                         |
| Inventory, procurement and manufacturing |     34 | `stock` has partial storage; behavior and other addons remain.                              |
| People, projects and operations          |     45 | Not implemented.                                                                            |
| Website, marketing and events            |     79 | `utm` has partial storage; behavior and other addons remain.                                |
| Payment and delivery integrations        |     27 | Not implemented.                                                                            |
| Other platform and integrations          |     34 | Not implemented.                                                                            |
| Localization                             |    237 | Not implemented.                                                                            |
| Test purpose                             |     36 | Preserve the test purpose rather than shipping each as a production addon.                  |
| Development tool                         |      1 | Not ported.                                                                                 |
| Non-installable                          |      1 | Disposition remains open.                                                                   |

These families are a triage aid. Always follow each addon's manifest and
model dependencies rather than treating the table order as an install order.
Examples: `product` depends on `mail` and `uom`; `account` depends on `product`
and `analytic`; `stock` depends on `product`; and `sale_stock` depends on
`sale` and `stock_account`.

`iot_drivers` explicitly declares `installable: False`. The
`test_translation_mode` manifest describes a translation-development tool and
warns against production use, so it is not classified as test-only.
`account_test` is an accounting-consistency application, not a test-only addon.
The 36 test-only addons are:

```text
l10n_account_edi_ubl_cii_tests l10n_test_pos_qr_payment test_assetsbundle
test_base test_base_automation test_crm_full test_data_module
test_data_module_install test_discuss_full test_event_full
test_html_field_history test_http test_import_export test_inherit
test_inherit_depends test_inherits_depends test_l10n test_lint test_mail
test_mail_full test_mail_sms test_main_flows test_mass_mailing test_populate
test_resource test_sale_product_configurators test_sale_purchase_edi_ubl
test_spreadsheet test_tests test_translation test_uninstall test_utm test_web
test_website test_website_modules test_website_slides_full
```

## Models and remaining base tables

The source AST scan found 1,643 named class declarations and 2,601 extension
declarations. Named declarations include abstract, transient, and test
classes; extensions can add fields to an existing model. These numbers are
not physical table counts. The original base snapshot has 136 physical
tables; 63 have partial target mappings and the following 73 do not. Unmapped
tables include joins, wizards, and internal objects; they do not necessarily
require a separate production model in the rewrite.

```text
auth_passkey_key auth_passkey_key_create auth_totp_device auth_totp_rate_limit_log auth_totp_wizard
base_document_layout base_enable_profiling_wizard base_import_import base_import_mapping base_import_module
base_language_export base_language_import base_language_install base_module_uninstall
base_module_uninstall_ir_module_module_rel base_module_update base_module_upgrade
base_partner_merge_automatic_wizard base_partner_merge_automatic_wizard_res_partner_rel
base_partner_merge_line bus_bus change_password_own change_password_user change_password_wizard
html_editor_converter_test html_editor_converter_test_sub iap_account iap_account_res_company_rel
iap_account_res_users_rel iap_service iap_service_pack ir_asset ir_demo ir_demo_failure
ir_demo_failure_wizard ir_logging ir_mail_server
ir_model_constraint ir_model_relation ir_module_module ir_module_module_dependency ir_module_module_exclusion
ir_profile ir_profile_query module_country orm_signaling_assets orm_signaling_default
orm_signaling_groups orm_signaling_registry orm_signaling_routing orm_signaling_stable orm_signaling_templates
properties_base_definition rel_modules_langexport report_layout res_config
res_config_settings res_device_log res_lang_install_rel res_users_apikeys
res_users_apikeys_description res_users_deletion res_users_identitycheck res_users_log res_users_settings
res_users_settings_embedded_action res_users_web_tour_tour_rel reset_view_arch_wizard
server_action_history_wizard web_tour_tour web_tour_tour_step website wizard_ir_model_menu_create
```

The separate 67-addon profile observed 521 physical tables, but it is neither
a complete Community installation nor a field-by-field inventory of every
addon. See `packages/pkg-db/docs/odoo-reference-core.md`. For the partial mappings and their
deferred fields, see `packages/pkg-db/docs/schema-foundation-map.md`,
`packages/pkg-db/docs/schema-uom-map.md`, `packages/pkg-db/docs/schema-product-map.md`, and
`packages/pkg-db/docs/schema-technical-metadata-map.md`, `packages/pkg-db/docs/schema-attachment-map.md`,
`packages/pkg-db/docs/schema-sequences-product-extensions-map.md`, `packages/pkg-db/docs/schema-actions-map.md`,
and `packages/pkg-db/docs/schema-cron-map.md`, `packages/pkg-db/docs/schema-ui-report-filter-export-map.md`,
`packages/pkg-db/docs/schema-embedded-actions-defaults-map.md`,
`packages/pkg-db/docs/schema-mail-foundation-map.md`, `packages/pkg-db/docs/schema-sales-team-map.md`,
`packages/pkg-db/docs/schema-utm-map.md`, and `packages/pkg-db/docs/schema-stock-map.md`.

## Addon storage coverage

The 63/136 base-table count above describes only the original base snapshot.
Addon tables are **not** included in it. Storage coverage is not addon
implementation: **none** of the seven addons listed below has verified complete
behavior, parity, import, or extension support.

Seven of 632 production addon candidates have partial storage, named here:
`base`, `mail`, `product`, `uom`, `sales_team`, `utm`, and `stock`. For `mail`, that storage is
`MailMessage`, `MailMessageSubtype`, `MailFollower`, `MailMail`, six canonical
join tables, `MailNotification`, `MailActivity`, `MailActivityType`, the
separate `MailRole` (`res.role`, not `res.groups`), and three further joins;
its deferred models are listed in `packages/pkg-db/docs/schema-mail-foundation-map.md`. For
`sales_team`, storage is `SalesTeam`, `CrmTeamMember`, `CrmTag`,
`TeamFavoriteUser`, and a nullable `User.saleTeamId` column, with deferred
behavior in `packages/pkg-db/docs/schema-sales-team-map.md`. For `utm`, storage is
`UtmCampaign`, `UtmStage`, `UtmMedium`, `UtmSource`, `UtmTag`, and `UtmTagRel`
with no abstract mixin table; see `packages/pkg-db/docs/schema-utm-map.md`. For `stock`,
storage is `StockLocation`, `StockLot`, `StockLotPartner`, `StockWarehouse`,
`StockStorageCategory`, `StockPackage`, `StockPackageType`, `StockQuant`,
`StockPickingType`, `StockPicking`, `StockMove`, `StockMoveLine`, and the two
directed move relation tables, reusing canonical product/partner/company/
location/package identities; see `packages/pkg-db/docs/schema-stock-map.md`. The other
625 addon candidates have **no rewrite storage mapped in the inventory** — a
coverage statement, not a claim about runtime support. The other 30
communication-platform addons, 90 sales/CRM/PoS addons, 78 website/marketing/
events addons, and 33 inventory/procurement/manufacturing addons are in that
group.

## Port stack coverage

Slice S1 (kernel and platform: `base`, `web`, `bus`, `iap`, `onboarding`, auth and platform
addons) maps storage for 49 more tables and 8 sidecar tables; see
`packages/pkg-db/docs/schema-kernel-platform-map.md`.

Slice S2 (communication platform: `mail`, `resource`, `calendar`, `portal`, `sms`, `rating`,
`digest`, `payment`, `mail_group`, `base_automation`, `spreadsheet_dashboard` and 18 more addons with
tables or sidecars) maps
storage for 104 more tables and 44 sidecar tables; see
`packages/pkg-db/docs/schema-communication-platform-map.md`.

Slice S3 (product catalog: `uom`, `barcodes`, `barcodes_gs1_nomenclature`, `product`) maps storage for
4 more tables and 3 sidecar tables; the other S3 report rows are columns the catalog already stores under
renamed names. See `packages/pkg-db/docs/schema-product-catalog-map.md`.

Slice S4 (accounting and analytic: `analytic`, `account` and 9 more addons) maps storage for 52 more tables and
24 sidecar tables. The 11 tax-blocked tables, 4 FK-dependent join tables and the tier 10 addons (`account_peppol`,
`account_payment_interco`) are not mapped. See `packages/pkg-db/docs/schema-accounting-analytic-map.md`.

Slice S5 (inventory, procurement, manufacturing: `maintenance`, `stock`, `mrp`, `purchase` and 4 small addons) maps storage
for 65 more tables, 33 sidecar tables and 68 columns on existing stock tables. The 20 tables of the tier 10 and above
addons, 1 FK-dependent join table and 1 column that points at a blocked table are not mapped. See
`packages/pkg-db/docs/schema-inventory-mrp-map.md`. 

Slice S6 (sales, CRM, point of sale: `crm`, `im_livechat`, `loyalty`, `point_of_sale` and 5 small addons) maps storage for
69 more tables and 23 sidecar tables. The 63 tables of the tier 10 and above addons (`sale`, `delivery`, `repair`,
`pos_restaurant` and others), 1 tax-blocked join table and 1 FK-dependent join table are not mapped. See
`packages/pkg-db/docs/schema-sales-crm-pos-map.md`.

Slice S7 (people, projects, operations: `fleet`, `gamification`, `lunch`, `hr`, `project`, `hr_expense`, `hr_recruitment`,
`hr_skills`, `hr_work_entry`, `hr_timesheet` and 9 small addons) maps storage for 109 more tables and 42 sidecar tables.
The 17 tables of the tier 10 and above addons (`hr_holidays`, `hr_attendance`, `pos_hr`, `sale_timesheet`), 1 FK-dependent
join table and 2 tables the live capture does not have are not mapped. See
`packages/pkg-db/docs/schema-people-project-operations-map.md`. 
Slice S8 (website, marketing, events: `link_tracker`, `event`, `mass_mailing`, `survey`, `website`, `event_booth`, `event_crm`,
`event_product`, `marketing_card` and 10 small addons) maps storage for 76 more tables and 44 sidecar tables. The 84 tables
of the tier 10 and above addons (`website_sale`, `website_slides`, `website_forum`, `website_blog`, `website_event_track`,
`pos_self_order`) are not mapped. No S8 table is tax-blocked. See `packages/pkg-db/docs/schema-website-marketing-events-map.md`.
Slice S9 (payment and delivery integrations: 23 payment provider addons and `account_qr_code_emv`) adds no table and maps 97
columns on `payment_provider`, `payment_token`, `payment_transaction` and `res_partner_bank` into 32 sidecar tables. The tier 10 addons
`pos_adyen`, `pos_mollie` and `pos_stripe` (9 columns) are not mapped. See `packages/pkg-db/docs/schema-payment-delivery-integrations-map.md`.
Slice S10 (localization: 58 addons at tier 9 and below, 18 with storage) adds 8 tables and maps 39 columns on core tables into 26
sidecars; core tables get no country column. The 179 addons at tier 10 and above (`l10n_vn`, `l10n_in`, `l10n_br`, the e-invoicing addons) and the
tax-blocked tables (`account_payment_withholding_line`, 11 `account_tax` columns) are not mapped. See
`packages/pkg-db/docs/schema-localization-map.md`.
Coverage is a storage statement, not a claim about runtime support.

## Next slices and stop lines

Continue with base metadata and access storage, then communication and product
prerequisites, analytic, accounting, sales, purchase, stock, manufacturing,
people, websites, integrations, and localizations in verified dependency
order. Preserve one Partner, Company, User, accounting move, and accounting
line identity. Schema storage does not grant permissions.

Odoo creates standard analytic-plan fields dynamically for both analytic lines
and projects. A static representation, migration of generated values,
hierarchy changes, and equivalence tests remain open; these fields are not
customer customizations. Editable tax configuration is no longer blocked: the
rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository
(ADR 0010). The owner tax tables and their join tables are ported in `t15_account__tax`; localization columns on those tables are not. See `schema-tax-map.md`.
Neither runtime addon installation nor customer-defined `x_` models or fields
are part of the selected static-first design.
