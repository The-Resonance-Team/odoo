# Analytic reference

Use this for analytic plan, analytic account, analytic distribution,
applicability, and hierarchy work. Terms come from the root
[`GLOSSARY.md`](../../../../GLOSSARY.md); the selected representation is in
[`docs/adr/0003-fixed-analytic-representation.md`](../../../../docs/adr/0003-fixed-analytic-representation.md).
No analytic behavior is implemented by this documentation.

## Source evidence (read-only, pinned commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`)

- `addons/analytic/models/analytic_plan.py:113-116` — `_strict_column_name`
  returns `account_id` for the project plan and `x_plan<id>_id` for other root
  plans. The `x_` prefix comes from Odoo's own addon, not a customer addon.
- `addons/analytic/models/analytic_plan.py:317-360,384` — `_sync_plan_column`
  creates or removes `ir.model.fields` rows on related models, with
  `state = 'manual'`, `ttype = 'many2one'`, an index, and a restrictive FK; the
  subplan related field follows a `related` path built from the root column.
- `addons/analytic/models/analytic_plan.py:278-284` — `_hierarchy_name` derives
  depth and field name from `parent_path`.
- `addons/analytic/models/analytic_plan.py:212-242,244-266` and `:445-493` —
  `get_relevant_plans`, `_get_applicability`, and the applicability selection and
  scoring by company and business domain.
- `addons/analytic/models/analytic_mixin.py:17-19,50-57` —
  `analytic_distribution` is JSON keyed by comma-joined analytic account IDs;
  each value is a percentage for that account combination.
- `addons/analytic/models/analytic_mixin.py:188-215,230-253,255-292,292-323` —
  stale account cleanup, mandatory-plan validation, precision rounding, and
  partial distribution merging. These show Odoo's own normalization; reproduce
  any of it only through an explicit script with oracle evidence.
- `addons/analytic/models/analytic_account.py:97-104,197-228` — an account's
  company cannot change while lines exist; a reparent that would drop analytic
  lines is stopped with `RedirectWarning`.
- `addons/analytic/__manifest__.py:7` — `analytic` depends on `base`, `mail`,
  `uom`; `addons/account/__manifest__.py:16` makes `account` depend on
  `analytic`. Analytic blocks accounting.
- `packages/pkg-db/docs/odoo-reference-core.md:62-67,84-95` — the 67-addon
  profile observed `account.analytic.line.x_plan1_id` as `manual`, nullable,
  indexed, with a restrictive FK.

## Procedure

1. **Inventory.** Record each plan, account, root/subplan relation,
   applicability rule, and distribution combination with its source path.
   Completion: every class has a source citation and a mapped target structure.
2. **Create plans and accounts as rows.** Runtime plan or account creation uses
   inserts into fixed structures. Completion: no `CREATE`/`ALTER` runs at
   runtime; the schema is unchanged by slice execution.
3. **Preserve the distribution combination.** Store each comma-joined account
   combination as one group with ordered members, and keep the percentage on
   that group. Completion: round-trip fixtures cover multi-account combinations
   and partial percentages with no collapse into one account per row.
4. **Preserve exact values.** Store the source percentage as given. Completion:
   partial, zero, and precision-sensitive values round-trip without silent
   rounding or reordering; Odoo rounding is applied only by a verified script.
5. **Resolve applicability per company and context.** Completion: mandatory,
   optional, and unavailable outcomes are reproduced for company and business
   domain rules, including the forced plans for accounts already present.
6. **Stop hierarchy and data conflicts.** Completion: a reparent that would
   drop lines and a company change on an account with lines both fail closed and
   block the affected cutover.
7. **Prove parity with an oracle.** Completion: synthetic Odoo oracle cases
   exist for reparenting history, partial updates, rounding, and combination
   parity before any equivalence claim. Until then those behaviors stay unknown.

## Stop lines

Stop the slice and escalate when a plan appears outside the reviewed registry,
a combination or percentage cannot be represented exactly, a conflict would
silently reassign data, or an oracle case is missing. Storage alone never closes
the DR-ANALYTIC-001 stop line.
