# account_update_tax_tags

Pure `account_update_tax_tags` decisions live in
`packages/addon-account-update-tax-tags/lib/` and are exported from
`@odoo/addon-account-update-tax-tags`. The SQL statement, the ORM search and
write and the transient wizard model are not ported. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/account_update_tax_tags/wizard/account_update_tax_tags_wizard.py` (182
lines): the two compute methods, the child-tax refusal of `update_amls_tax_tags`
and the decisions encoded in the tag-update SQL. The wizard fields, the SQL
execution and the tag relation writes (ORM/DML) are out of scope.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Wizard fields | `company_id`, `date_from`, `display_lock_date_warning` (`wizard:10-19`) | none | Out of scope (storage and view). |
| `date_from` compute | `_compute_date_from` (`:22-26`): the day after `tax_lock_date`, else `fields.Date.context_today` | `computeDateFrom` and `addDays` | Ported: the caller supplies today, the calendar arithmetic is local. Evidence: `tests/tax-tag-update.test.ts`, after `test_update_date_from` (`tests/test_account_update_tax_tags_wizard.py:135`). |
| Lock date warning | `_compute_display_lock_date_warning` (`:28-32`): `tax_lock_date and date_from < tax_lock_date` | `computeDisplayLockDateWarning` | Ported as the boolean the field stores. Evidence: `tests/tax-tag-update.test.ts`. |
| Tag update SQL | `_modify_tag_to_aml_relation` (`:35-170`) | `effectiveMoveType`, `selectBaseLineDocumentType`, `baseLineTaxIds` | Out of scope as SQL (the query, the delete/insert of `account_account_tag_account_move_line_rel` and the invalidation). The pure decisions are Ported: the CABA origin move type (`:80`), the base repartition `document_type` per move type, tax type and balance (`:95-130`), and the child-tax filiation (`:105-111`). Evidence: `tests/tax-tag-update.test.ts`, after `test_update_all_move_type` (`:199`), `test_update_move_type_entry` (`:237`) and `test_update_with_caba_taxes` (`:340`). |
| Shared child tax refusal | `update_amls_tax_tags` (`:172-181`) | `checkChildrenTaxesNotShared`, `SharedChildTaxError` | Ported: a flat child list longer than its recordset union means a child belongs to several parents. The tax search and the call to the SQL are out of scope. Evidence: `tests/tax-tag-update.test.ts`, after `test_child_tax_multiple_parent_raises` (`:414`). |

## Unknown

- The SQL statement is not executed, so the actual tag rows it deletes and
  inserts are not compared with a running Odoo. The document-type decision is
  read from the SQL, not from execution.
- The `account.move` CABA origin join (`tax_cash_basis_origin_move_id`) and the
  `tax_cash_basis_rec_id` scenario are only covered through the effective move
  type; the cash-basis move creation itself is out of scope.
- Multi-company filtering is a SQL `company_id` predicate, not ported.
- The `type_tax_use` of a group tax versus its child is a SQL
  `COALESCE(parent_tax.type_tax_use, tax.type_tax_use)`; the port takes the
  already resolved value.

## Intentional differences

- Record ids are plain numbers and dates are ISO strings; there is no recordset
  or `datetime.date`.
- Refusing a shared child throws `SharedChildTaxError` instead of Odoo's
  `UserError`; the message is identical.