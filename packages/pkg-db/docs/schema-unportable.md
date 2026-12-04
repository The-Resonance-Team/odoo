# Schema that is not ported as a Prisma table

This is the disposition of Odoo schema that the rewrite does not store as a
Prisma model or a CHECK. It is not a claim that the behavior is rejected. A
later service can enforce a rule the database does not.

## Left out on purpose

| Item | Why it is not a table | What to do |
| --- | --- | --- |
| Wizard and `TransientModel` tables | Scratch UI state, not business storage. | Do not create them. |
| `html_editor.converter.test` and `_sub` | Test fixtures. | Do not create them unless a later decision asks for a complete table-name parity set. |
| `hr_employee_category_res_users_rel`, `res_partner_bank_res_users_rel` | The missing-tables report names them. The live capture does not. | Do not invent the columns. Revisit only from a new catalog. |
| Customer `x_` fields, `ir.model` `CREATE TABLE`, analytic-plan fields generated at runtime | The selected design is static-first. | Do not emit a migration per runtime model. A regenerate step would be a separate decision. |
| `@api.constrains`, non-stored compute, non-stored related | No catalog column or constraint. | Enforce in the service that owns the behavior. Do not add a CHECK the Odoo catalog does not have. |
| Selections extended by `selection_add` or built in code | A closed CHECK rejects a value a later addon adds. | Leave the column open. Record the list if it is later verified as closed. |
| CHECK, unique, or exclusion that spans a sidecar and its owner | One constraint cannot span two tables. Prisma cannot declare it. ADR 0006 forbids moving the column onto the owner by default. | Leave it unenforced. A trigger is a separate decision. Do not merge the sidecar to make the constraint fit. |
| Odoo constraint and index names | They were not read from a live catalog. | Keep descriptive names. Do not guess the Odoo name. |
| Exact analytic GIN expression from `analytic.mixin.init()` | It is an ORM search helper over a jsonb path, not a declared field index. | A plain GIN on `account_payment_withholding_line.analytic_distribution` is ported. The regexp expression is not. |
| Tax computation, fiscal-position matching, cash basis, withholding calculation, cron, mail | A table does not implement the method. | `pkg-tax` computes in memory. Do not treat a migration as behavior parity. |
| Renaming older PascalCase tables to Odoo names | Needs a forward migration. It was not requested. | Leave the old names. New tables use `@@map`. |

## Ported instead of left blocked

The tax tables, their join tables, owner foreign keys (`fiscal_position_id` on
sale, purchase, the invoice, the POS order and preset, and the move-line tax
pointers), and localization columns on the tax tables are stored. Localization
columns are sidecars, not columns of `account_tax`. See `schema-tax-map.md`.
