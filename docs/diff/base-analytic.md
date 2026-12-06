# Analytic behavior

## Scope and status

`addon-analytic` holds the analytic plan/account migration owners plus the
pure distribution helpers described here. No ORM, database, applicability
resolver, analytic-line creation, search/GIN plumbing, distribution model or
importer is ported. "Verified" below means source-read against Odoo 20 at
`67611077d3ee` and covered by unit tests over the pure function, not a
differential run against an Odoo registry.

## `analytic_distribution` format

Odoo stores `analytic_distribution` as a JSON object keyed by comma-joined
analytic account ids mapped to percentages (`analytic_mixin.py:17-21`,
`analytic_line.py:68-69`). A multi-account key is one combination whose
percentage applies to each named account's plan column; the plan is implied by
each account and is never part of the key (`analytic_line.py:248-262`, the
widget's `dataToJson` at `analytic_distribution.js:490-502`). The issue text
says "account (and optional plan) ids"; Odoo 20 has no plan id in a
distribution key. `test_plan_operations.py:102` uses
`f"{test_account.id},{mandatory_account.id}"` across two plans and expects
validation to pass. Status: format verified; the "optional plan" wording is
**unknown** / not present in Odoo 20.

## Parsing account ids

`parseDistributionAccountIds` mirrors
`_get_analytic_account_ids_from_distributions` (`analytic_mixin.py:50-57`):
it accepts one distribution or a list of them, skips null entries and collects
the ids of every key. Null or empty input yields no ids. Difference: Odoo's
`int()` raises `ValueError` on a malformed part; the rewrite raises the typed
`bad-key` error and accepts ASCII digits only. Status: id-set behavior
verified; the error class is an intentional difference.

## Normalization

`normalizeDistribution`:

- rejects a key whose parts are not decimal digits
  (`_check_analytic_distribution`, `analytic_mixin.py:126-133`), including a
  repeated account;
- merges keys that name the same combination by summing their percentages
  (`_clean_stale_analytic_distributions`, `analytic_mixin.py:205-215`);
- rounds each percentage with `float_round` at the "Percentage Analytic"
  precision, 2 by default (`_sanitize_values`, `analytic_mixin.py:246-253`;
  `analytic_data.xml:5-6`);
- sorts account ids inside a key and orders keys by id.

Differences from Odoo: Odoo preserves insertion order and does not reorder ids;
sorting is a canonicalization that does not change the account-id set or the
plan columns. Odoo drops stale account ids from keys
(`analytic_mixin.py:195-215`) instead of rejecting them; the rewrite fails
closed with `unknown-account`. `__update__` (the partial-edit marker) is
rejected as `bad-key` because `_merge_distribution` is not ported. Status:
merge and rounding verified; sorting and fail-closed stale handling are
intentional differences; `__update__` and partial merging are **unknown**.

Zero and negative percentages pass Odoo's format constraint, which checks keys
only, and are accepted when the total is 100. What Odoo does with them
downstream is **unknown** and not claimed.

## Validation

- Format: every key part is a digit. Verified, `analytic_mixin.py:126-133`.
- Unknown account: rejected by the rewrite. Odoo cleans instead (above);
  intentional difference.
- Cross-plan: a key may name at most one account per root plan, and one account
  id may not be catalogued under two plans. Odoo writes plan columns as
  `{plan_column: account.id}` (`analytic_line.py:248-262`), so two accounts of
  one plan in a key silently keep one while `_validate_distribution` counts the
  percentage twice; `plan_id` is required on an account
  (`analytic_account.py:38-43`). Status: derived from source and stricter than
  Odoo, which does not reject either case.
- Sum 100: by default the whole distribution must total 100. Odoo validates
  only mandatory root plans, each of which must reach 100
  (`_validate_distribution`, `analytic_mixin.py:230-243`). Passing
  `requiredRootPlanIds` reproduces that check, and an empty list skips it like
  Odoo. Status: per-plan behavior verified from source; the default total-100
  rule is the issue's rule, not Odoo's.

The sum check uses `float_compare` at the same percentage precision, so
rounding does not create false mismatches.

## Plan and account columns

`planColumnName` ports `_strict_column_name` (`analytic_plan.py:113-116`):
the project root plan is stored in `account_id`, every other root plan in
`x_plan<id>_id`. `accountColumnName` ports `plan_id._column_name()`
(`analytic_plan.py:118-119`): the account's root plan selects the column. An
account belongs to exactly one plan (`analytic_account.py:38-43`). Status:
naming verified; subplan related fields, runtime DDL, reparenting, company
checks and dynamic column maintenance are not ported and remain **unknown**.

The issue cites `analytic_account.py:96-106` for plan/account rules. At this
commit those lines are company consistency and display name; the plan rules
are at `analytic_account.py:38-48` and `analytic_plan.py:113-119`.

## Not ported / unknown

- `_merge_distribution` partial merging (`analytic_mixin.py:255-323`) and
  `__update__`.
- Applicability resolution (`get_relevant_plans`, `_get_applicability`,
  `analytic_plan.py:212-266`) and mandatory-plan discovery.
- Analytic-line creation from documents and amount distribution
  (`account/models/account_move_line.py:3600-3663`,
  `stock_account/models/analytic_account.py:8-66`).
- Stale-account cleanup writes, GIN index/search plumbing, distribution
  models, budgets.
- Plan hierarchy and `root_id` resolution: callers pass `rootPlanId` when they
  have resolved it; `parent_path`/root computation is not ported.

## Evidence

- Odoo 20 at `67611077d3ee`: `addons/analytic/models/analytic_mixin.py:17-21,50-57,126-133,188-253`;
  `analytic_plan.py:110-119,212-266`; `analytic_account.py:38-48,96-113`;
  `analytic_line.py:68-73,248-260`; `addons/analytic/data/analytic_data.xml:5-6`;
  `addons/analytic/tests/test_plan_operations.py:83-105`;
  `addons/analytic/tests/test_analytic_account.py:25,29,128`;
  `addons/analytic/static/src/components/analytic_distribution/analytic_distribution.js:246-281,490-502`.
- Tests: `packages/addon-analytic/tests/distribution.test.ts`.
- Storage and target design: `packages/pkg-db/docs/schema-accounting-analytic-map.md`,
  [ADR 0015](../adr/0015-analytic-relational-plan-storage.md).

## Read service

`apps/api/src/analytic-read/` (`AnalyticReadService`, no route, not
registered in AppModule) reads `account.analytic.distribution.model` by id or
as a paged list and normalizes the stored `analytic_distribution` with
`parseDistributionAccountIds` and `normalizeDistribution` against the visible
analytic account catalog (`id`, `plan_id`, `root_plan_id`). A malformed key or
an unknown account surfaces as the addon's typed
`AnalyticDistributionError`; nothing is cleaned or written. The company scope
keeps rows of the requested company and shared rows, and the account catalog is
scoped the same way so another company's account is never resolved into the
result. The mandatory-plan sum check is opt-in through
`requiredRootPlanIds`: by default no sum is enforced because Odoo validates
only mandatory plans and a stored distribution model may be partial.

Status and evidence: 10 integration tests (28 expects) on a disposable
PostgreSQL 19 database with the full migration replay
(`analytic-read.integration.ts`). Verified: key-id sorting and duplicate
combination merging, percentage rounding, the opt-in per-root-plan sum check,
`root_plan_id` resolution of a sub-plan account, fail-closed unknown and
cross-company accounts, out-of-company and missing models reading as null,
shared models staying visible, and company-scoped paging. Unknown: applicability
resolution and mandatory-plan discovery (the caller supplies root plan ids), the
project plan column naming (`planColumnName` / `accountColumnName` are not
applied), and Odoo's full record rule beyond exact company or shared.
