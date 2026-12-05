# Community schema scope

This is an inventory and dependency plan, not a claim of installed-addon or
business-behavior parity. The source scan used Odoo 20 commit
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

| Planning family | Addons |
| --- | ---: |
| Foundation | 30 |
| Communication platform | 31 |
| Product catalog | 8 |
| Accounting and analytic | 16 |
| Sales, CRM and point of sale | 91 |
| Inventory, procurement and manufacturing | 34 |
| People, projects and operations | 45 |
| Website, marketing and events | 79 |
| Payment and delivery integrations | 27 |
| Other platform and integrations | 34 |
| Localization | 237 |
| Test purpose | 36 |
| Development tool | 1 |
| Non-installable | 1 |

These are source-manifest counts, not installed-addon profiles. Current storage coverage is recorded in the slice ledgers and storage maps; none of those records establishes complete addon behavior or parity.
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

## Models and base-snapshot boundary

The source AST scan found 1,643 named class declarations and 2,601 extension declarations. These include abstract, transient, and test classes; they are not physical table counts. The original base snapshot contained 136 physical tables, but its initial target-mapping totals are historical and are not a current coverage count. See the point-in-time [base snapshot inventory](SCHEMA-INVENTORY.md), the checked-in migration history, and the current [database documentation index](README.md).

## Addon storage coverage

Storage has been added across the documented S1–S24 slices and the tax-schema follow-up. This source-scope inventory does not publish a current per-addon completion count: the authoritative artifacts are `prisma/addons.json`, the Prisma model folders and migrations, the slice ledgers, and their storage maps. A model or field mapping is not evidence of import support, authorization, or behavioral parity.

## Port stack coverage

- [Slices S1–S10](../../../docs/diff/schema-port-stack-s01-s10.md)
- [Slices S11–S24 and cross-cutting updates](../../../docs/diff/schema-port-stack-s11-s24.md)
- [Tax schema and computation](../../../docs/diff/tax.md)
- [Current storage maps](README.md)

Each slice ledger distinguishes schema storage from behavior. Later slices supersede earlier omissions; use current maps and follow-up entries for the present schema.

## Scope and stop lines

The Odoo 20 manifest scan is a planning inventory, not proof that every addon can be installed together. Customer customizations and addon interactions outside captured profiles remain unknown. Analytic plan storage uses fixed models; Odoo-generated per-plan columns are not reproduced. Tax owner tables and selected sidecars are stored, while default-data loading, import, and complete tax/document behavior remain separate work.

- Do not infer an installed profile from a manifest alone.
- Stop claims where the source profile does not include the addon or country.
- Mark untraced or unavailable behavior as unknown.
- Do not infer behavioral parity from schema or migration tests alone.
