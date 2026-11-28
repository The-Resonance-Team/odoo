# Pending decisions: analytic plans and editable tax configuration

This is a decision register, not a decision record. It makes two blockers
decision-ready. The user selected an exception proposal for the tax rule, but
it still requires rule-owner approval. No team rule is waived here.

## DR-ANALYTIC-001: static representation of analytic plans

**Question.** How does the rewrite represent Odoo analytic-plan generated fields
without runtime schema mutation, and how are generated values and hierarchy
changes migrated?

**Observed Odoo behavior (source, read only).**

- `addons/analytic/models/analytic_plan.py:113-116` — `_strict_column_name`
  returns `account_id` for the project plan and `x_plan<id>_id` for other root
  plans.
- `addons/analytic/models/analytic_plan.py:317-360` — `_sync_plan_column`
  creates or removes `ir.model.fields` records on related models; the created
  field uses `state = 'manual'` and `ttype = 'many2one'`.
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

**Target constraint.** The [target differences](DIFF.md#approved-target-differences)
select a build-time addon set and Prisma schema; runtime custom `x_` models and
fields are outside that design. The `x_` prefix alone does not make these fields
customer customizations. The static design must not silently remove the
business feature.

**Options for the decision owner.**

| Option                                                                        | Consequence                                                                                                                                                                   |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fixed named columns for the known project plan and a finite reviewed plan set | Needs an explicit plan registry, a migration for new plans, and a decision on what happens when an unlisted plan appears. Does not reproduce arbitrary runtime plan creation. |
| One normalized plan-assignment table with no generated columns                | Avoids DDL at runtime. Needs an equivalence case against Odoo's stored and related fields before any parity claim.                                                            |
| Defer all analytic slices pending a separate architecture ADR                 | Preserves scope but blocks `account`, which depends on `analytic` (`addons/account/__manifest__.py:16`). Not a silent drop.                                                   |

**Evidence still needed.** A decision on the registry or normalized shape;
generated-value migration cases; hierarchy-change cases; access behavior; and
an oracle comparison for each accepted case.

**Stop line.** No analytic, `account`, `sale`, or `stock_account` slice may claim
behavioral parity while DR-ANALYTIC-001 is open. Storage alone is not parity.

**Decision owner.** The user or the rule owner, recorded in an ADR. This worker
does not choose.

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
originating requirements. Submission of the selected exception proposal was
blocked by the missing `rules:write` scope; no approval or pull request exists.

**Options for the decision owner.**

| Option                                                                                             | Consequence                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apply the rule and use only a hardcoded versioned ledger                                           | Does not preserve the required editable statutory configuration. Must be recorded as an intentional difference with evidence, not as parity.                |
| Approve a scoped exception to `rule:prisma:no-runtime-statutory-config` through the rules workflow | Requires `rules:write`, a human-approved patch, and an ADR before any code change. This worker has no authorization to take this path.                      |
| Separate statutory ledger from editable company policy fields, with the boundary defined in an ADR | Needs a precise definition of which fields are statutory and which are company policy. Both the rule and the compatibility goal must be checked against it. |

**Stop line.** No tax configuration behavior is implemented, claimed as
preserved, or described as decided while DR-TAX-001 is open. An unapproved
exception is not an approved rule change. The user selected the scoped
exception proposal, but submission was blocked by the missing `rules:write`
scope; no approval or rule patch exists. The requirement is not dropped.

**Decision owner.** The rule owner and the user, through the documented rules
approval workflow and an ADR. Evidence of approval must be attached to the
decision before implementation starts.

## Scope statement

Both decisions preserve scope. Nothing in this register drops analytic plans,
localizations, or editable tax configuration from v1. `docs/PHASED-HANDOFF.md`
records these as stop lines for the affected phases.
