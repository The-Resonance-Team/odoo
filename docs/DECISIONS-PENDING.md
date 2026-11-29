# Pending decisions: analytic plans and editable tax configuration

This is a decision register, not a decision record. The analytic representation
is selected and recorded in
[ADR 0003](adr/0003-fixed-analytic-representation.md); its behavior is not
implemented or verified. The tax decision remains blocked. The user selected
separation of editable company policy from the statutory ledger, but the
mandatory tax rule is not waived and no exception is approved. No team rule is
changed here.

## DR-ANALYTIC-001: static representation of analytic plans

**Status. Selected by the user; recorded in
[ADR 0003](adr/0003-fixed-analytic-representation.md). No implementation or
parity claim is made.**

**Question.** How does the rewrite represent Odoo analytic-plan generated fields
without runtime schema mutation, and how are generated values and hierarchy
changes migrated?

**Observed Odoo behavior (source, read only).**

- `addons/analytic/models/analytic_plan.py:113-116` — `_strict_column_name`
  returns `account_id` for the project plan and `x_plan<id>_id` for other root
  plans.
- `addons/analytic/models/analytic_plan.py:317-399` — `_sync_plan_column`
  creates or removes `ir.model.fields` records on related models; the created
  field uses `state = 'manual'` and `ttype = 'many2one'`, with a stored-column
  index at `:388-392` and a restrictive FK.
- `addons/analytic/models/analytic_plan.py:384` — hierarchy fields use a
  `related` path built from the root column name.
- `addons/analytic/tests/test_plan_operations.py` and
  `addons/analytic/tests/test_analytic_dynamic_update.py` exist in the source
  checkout. They are source evidence to investigate, not tests the rewrite
  passes.
- The 67-addon reference profile observed one such field,
  `account.analytic.line.x_plan1_id`, as `manual` with a nullable column, an
  index, and a restrictive FK. See
  `packages/pkg-db/docs/odoo-reference-core.md:62-67,84-95`.

**Selected representation.** Fixed relational structures for plans, accounts,
and percentage-bearing groups of accounts. Plans and accounts are rows created
at runtime; no runtime DDL. Joint distribution combinations and partial
percentages are preserved. Applicability follows Odoo per company and context.
Hierarchy and data conflicts stop the operation. The trade-offs against fixed
named columns, a normalized assignment table, and deferral are in ADR 0003.
Consumers of physical `x_plan<id>_id` columns need an explicit adapter.

**Target constraint.** The [target differences](DIFF.md#approved-target-differences)
select a build-time addon set and Prisma schema; runtime custom `x_` models and
fields are outside that design. The `x_` prefix alone does not make these fields
customer customizations. The static design must not silently remove the
business feature.

**Evidence still needed.** Generated-value migration cases; hierarchy-change
cases; access behavior; and a synthetic Odoo oracle comparison for each accepted
case. The phased work is slice M2 in
[ANALYTIC-MIGRATION-PLAN.md](ANALYTIC-MIGRATION-PLAN.md).

**Stop line.** No analytic, `account`, `sale`, or `stock_account` slice may claim
behavioral parity while generated-value, hierarchy, rounding, or oracle cases
are unverified. Storage and catalog checks alone are not parity.

**Decision owner.** The user; recorded in ADR 0003. This worker claims no
implementation.

## DR-TAX-001: editable statutory tax configuration

**Question.** May the rewrite expose editable company tax configuration, and
through which approved mechanism?

**Observed Odoo behavior (source, read only).**

- `addons/account/models/account_tax.py:32` — `company_id` is required and
  company scoped.
- `addons/account/models/account_tax.py:67,117` — `amount_type` is a selection
  and `amount` is a required float with four decimal digits.
- `addons/account/models/account_tax.py:121-131,313-330` — `price_include` is
  computed from `price_include_override` and the company setting.
- `addons/account/models/company.py:129,238,294` — company holds the default
  sale and purchase taxes, cash-basis choice, and price-include setting.
- `addons/account/models/res_config_settings.py:53,109` — these settings are
  editable through the settings surface.

**Conflicting constraint.** `rule:prisma:no-runtime-statutory-config` (mandatory)
says tax rates and thresholds resolve from a hardcoded versioned ledger, not
from `prisma` reads. It references the ADR 0042 pattern. The requirement to keep
editable company tax configuration is recorded in
[scope and open decisions](DIFF.md#scope-and-open-decisions) and in the
originating requirements. The user selected separation of editable company
policy from the statutory ledger, but did not waive the rule. Submission of an
exception proposal was blocked by the missing `rules:write` scope; no approval,
rule patch, or pull request exists.

**Options for the decision owner.**

| Option                                                                                                                        | Consequence                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apply the rule and use only a hardcoded versioned ledger                                                                      | Does not preserve the required editable statutory configuration. Must be recorded as an intentional difference with evidence, not as parity.                                                  |
| Approve a scoped exception to `rule:prisma:no-runtime-statutory-config` through the rules workflow                            | Requires `rules:write`, a human-approved patch, and an ADR before any code change. This worker has no authorization to take this path.                                                        |
| Separate statutory ledger from editable company policy fields, with the boundary defined in an ADR **(selected by the user)** | Needs a precise definition of which fields are statutory and which are company policy. Both the rule and the compatibility goal must be checked against it. The mandatory rule is not waived. |

**Stop line.** No tax configuration behavior is implemented, claimed as
preserved, or treated as approved while DR-TAX-001 is open. The approach is
selected; the implementing mechanism and rule boundary are not approved. An
unapproved exception is not an approved rule change. The user selected separation of
editable company policy from the statutory ledger. Submission of any exception
proposal was blocked by the missing `rules:write` scope; no approval, rule patch,
or pull request exists. The requirement is not dropped. An unsupported legacy
rate stays preserved and blocked pending an approved solution.

**Decision owner.** The rule owner and the user, through the documented rules
approval workflow and an ADR. Evidence of approval must be attached to the
decision before implementation starts.

## Scope statement

Both decisions preserve scope. Nothing in this register drops analytic plans,
localizations, or editable tax configuration from v1. `docs/PHASED-HANDOFF.md`
records these as stop lines for the affected phases.
