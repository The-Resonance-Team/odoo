# Analytic Migration Reference

Use this branch when migrating Odoo analytic plans, analytic accounts,
`analytic_distribution` values, applicability rules, and hierarchy or company
changes.

## Target Contract Constraints

- **Inspect source version first**: Recent Odoo versions model multi-plan
  analytics (`account.analytic.plan`, `account.analytic.account`, JSON
  `analytic_distribution`), dynamically creating `account_id` (project root
  plan) and `x_plan<id>_id` columns plus non-stored related subplan fields on
  `account.analytic.line` and related models. Older Odoo versions may lack
  multi-plan structures. Detect the exact schema present on the source
  installation before mapping.
- **Fixed relational schema (no runtime DDL)**: The target rewrite stores
  plans, accounts, hierarchy links, applicability rules, and distribution groups
  in fixed relational tables. Administrators create plans and accounts as **row
  inserts** at runtime; `CREATE`/`ALTER` never runs at runtime.
- **Physical `x_plan<id>_id` adapters**: Because the target does not create
  per-plan `x_` columns dynamically, any external SQL report, custom addon, or
  integration reading `x_plan<id>_id` directly requires an explicit adapter or
  client update before cutover.
- **Combination & percentage preservation**: Odoo stores
  `analytic_distribution` as JSON keyed by comma-joined analytic account IDs
  mapped to percentages. Target storage models each combination as a
  distribution group with member rows, preserving the original source key and
  exact percentages without silent rounding or collapsing multi-account
  combinations into single-account rows. Member-order significance stays
  `unknown` unless verified against target behavior.

## Procedure

1. **Inventory source analytic structures.** Inspect the live source installation
   for plans, accounts, root/subplan parent paths, applicability rules,
   distribution combinations, and any custom reports or integrations reading
   `x_plan*_id` columns.
   *Completion*: Every analytic model, rule, and external consumer has an
   observed source definition and target disposition.
2. **Map plans and accounts as rows.** Represent root plans, subplans, and
   accounts as row inserts using explicit parent and installation-scoped legacy
   identities. Never generate runtime DDL or dynamic `x_` columns.
   *Completion*: Mapping spec uses row operations only and preserves source-to-
   canonical plan/account links.
3. **Preserve distribution combinations and exact values.** Map each
   comma-joined distribution key as one combination group with one member row
   per account, retaining the raw key and exact, partial, zero, and
   precision-sensitive percentages as sourced. Apply Odoo normalization or
   rounding only when verified by target contract tests.
   *Completion*: Test fixtures verify multi-account combinations and partial
   percentages round-trip without silent rounding or member loss.
4. **Resolve applicability per company and context.** Capture mandatory,
   optional, and unavailable rules by company and business domain, including
   plans forced by analytic accounts already attached to a document.
   *Completion*: Applicability matrix covers every company and domain rule on
   the source installation.
5. **Enforce data-loss guards.** Stop any reparenting change that would drop
   existing analytic lines. Stop any company change with a non-null proposed
   company when existing analytic lines reference a company outside the
   proposed company's child companies (null proposed companies are not blocked
   by that specific child-company check; verify exact target semantics before
   permitting updates).
   *Completion*: Data-losing reparents and incompatible company changes fail
   closed and block the affected scope.
6. **Verify parity before claiming equivalence.** Test reparenting history,
   partial updates, rounding, member ordering, and combination behavior against
   verified target behavior before marking them equivalent; record unverified
   cases as `unknown`.
   *Completion*: Equivalence claims reference verified test runs; remaining gaps
   are listed as `unknown`.

## Stop Lines

Stop and escalate when a source plan cannot map into fixed relational rows, a
distribution combination or percentage loses members or precision, an
`x_plan*_id` consumer has no adapter, or a reparent/company change would drop
analytic lines. Unverified parity blocks equivalence claims and cutover, while
safe inventory and rehearsal work may continue.
