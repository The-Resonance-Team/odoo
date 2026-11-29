# Fixed relational analytic representation without runtime DDL

**Status:** selected design, not implemented. This record makes no parity,
migration, or test claim. The user selected the representation; the rule owner
has not approved any team-rule change.

**Decision owner:** the user, for the analytic migration slice. It closes the
representation question in DR-ANALYTIC-001 and sets the entry condition for D1 in
[PHASED-HANDOFF.md](../PHASED-HANDOFF.md).

## Context

Odoo's own `analytic` addon creates plan-dependent fields at runtime. The
project root plan gets `account_id`; other root plans get `x_plan<id>_id`
(`addons/analytic/models/analytic_plan.py:113-116`). `_sync_plan_column` creates
or removes `ir.model.fields` records on related models with `state = 'manual'`
and `ttype = 'many2one'`, plus stored columns, restrictive FKs, a partial btree
index on each stored column, and non-stored related fields for subplan depths
(`addons/analytic/models/analytic_plan.py:317-399`; index creation at `:389-398`). The
related field path is derived from `parent_path` (`:278-284`).

A fresh 67-addon profile observed `account.analytic.line.x_plan1_id` as a
`manual`, nullable, indexed integer column with a restrictive FK. No customer
addon was installed. The `x_` prefix is Odoo's own naming, not evidence of a
customer customization (`packages/pkg-db/docs/odoo-reference-core.md:62-67,84-95`).

The rewrite selected a build-time addon set and Prisma schema. Runtime custom
models, fields, and DDL are outside that design. `analytic` depends on `base`,
`mail`, and `uom`, and `account` depends on `analytic`
(`addons/analytic/__manifest__.py:7`, `addons/account/__manifest__.py:16`). The
representation choice blocks or unblocks accounting and every later slice that
depends on it.

Analytic distribution is a JSON value keyed by comma-joined analytic account IDs.
Each key denotes one combination of accounts and holds one percentage
(`addons/analytic/models/analytic_mixin.py:17-19,50-57`). Odoo applies its own
cleanup, precision rounding, and partial merging
(`:188-215,230-253,255-292,292-323`). Applicability is resolved per company and
business domain by root plans (`addons/analytic/models/analytic_plan.py:212-242,244-266,445-493`).
A reparent that would drop analytic lines is stopped
(`addons/analytic/models/analytic_account.py:197-228`). The company guard applies
only when the proposed company is non-null. It rejects a change when an existing
line has a company outside the proposed company's child companies; it does not
reject every company change with lines (`:96-103`). Member-order significance is
not established by this source.

## Decision

Represent analytic plans, analytic accounts, and percentage-bearing groups of
analytic accounts with fixed relational structures. Plans and accounts are
created as rows at runtime; the schema is never altered at runtime.

- A plan row carries its root and parent relation. A subplan relation is data,
  not a generated column.
- An account row carries its plan and company. Each account keeps its own
  canonical identity.
- A distribution group row represents one comma-joined account combination. A
  member row holds each analytic account in the combination. The source key and
  all member values are retained so the combination round-trips without data
  loss. The percentage stays on the group, exactly as sourced. Joint
  distribution combinations are preserved as combinations, not split into one
  row per account. Member ordering is neither required nor ruled out here;
  oracle evidence will resolve it.
- Applicability is stored as plan/company/business-domain rows and resolved for
  the active company and context, including the plans forced by accounts
  already present.
- A change that would lose data stops and blocks the affected cutover. Exact
  target guard semantics await oracle tests.

## Considered options and trade-offs

- **Fixed relational structures (selected).** No runtime DDL; plans and accounts
  are created as data. Keeps combinations and applicability queryable and
  additive migrations possible. Cost: arbitrary per-plan `x_` fields are not
  reproduced; a source that depends on those physical fields needs an explicit,
  tested adapter. Storage alone does not prove Odoo behavior.
- **Fixed named columns for a reviewed plan set (not selected).** Closest to
  Odoo's physical shape for known plans. Cost: an explicit registry, a migration
  for each new plan, and a stop line for unlisted plans. It conflicts with the
  user's choice that administrators create new plans at runtime without a new
  deployment.
- **One normalized plan-assignment table with no generated columns.** Simpler
  storage. Cost: an equivalence case against Odoo's stored and related fields is
  still required before parity, and combination identity must be reconstructed.
- **Defer all analytic slices.** Preserves scope but blocks `account` and every
  dependent slice. It is a deferral, not a drop.

## User-approved constraints

- Plans and accounts can be created at runtime without runtime DDL.
- Joint distribution combinations and partial percentages are preserved; values
  are not silently normalized. All source information needed to investigate and
  round-trip the combination is retained; member-order semantics stay unknown.
- Applicability follows Odoo semantics per company and context.
- Hierarchy and data conflicts stop the operation.
- Historical reparenting semantics, partial updates, rounding, and parity stay
  unverified until synthetic Odoo oracle tests prove the selected cases.
- The separation of editable company policy from the statutory ledger is a
  separate, selected decision. It does not waive the mandatory tax rule; no
  exception is approved. See DR-TAX-001 in
  [DECISIONS-PENDING.md](../DECISIONS-PENDING.md).

## Consequences

This is an intentional physical difference from Odoo's plan-generated fields.
Import and regeneration of generated values remain unimplemented. A new plan is
a row insert, not a schema change. Any consumer that expects a physical
`x_plan<id>_id` column must be identified in the integration inventory and given
an adapter or tested client migration before cutover. Unverified behavior stays
unknown in `docs/DIFF.md`; no numeric coincidence establishes a canonical
identity.

The approved future test seams are the analytic public module entrypoint, a
Prisma/catalog contract on a disposable PostgreSQL, and a synthetic Odoo oracle
for selected cases. They are described in
[ANALYTIC-MIGRATION-PLAN.md](../ANALYTIC-MIGRATION-PLAN.md). This ADR writes no
application tests.

## Sources and evidence

- Odoo source, read only at commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`:
  `addons/analytic/models/analytic_plan.py:113-116,212-242,244-266,278-284,317-399,409-443,445-493`;
  `addons/analytic/models/analytic_mixin.py:17-19,50-57,188-215,230-253,255-292,292-323`;
  `addons/analytic/models/analytic_account.py:96-103,197-228`;
  `addons/analytic/__manifest__.py:7`; `addons/account/__manifest__.py:16`.
- Sanitized profile capture: `packages/pkg-db/docs/odoo-reference-core.md:62-67,84-95`.
- Ledger: [DIFF.md](../DIFF.md), entries for analytic plans and approved target
  differences. Decision register:
  [DECISIONS-PENDING.md](../DECISIONS-PENDING.md).
