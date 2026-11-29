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
- `addons/analytic/models/analytic_plan.py:317-399` — `_sync_plan_column`
  creates or removes `ir.model.fields` rows on related models, with
  `state = 'manual'`, `ttype = 'many2one'`, a `restrict` FK, a btree partial index
  on each stored column (`:389-398`), and non-stored related fields for subplans;
  the related path is built from the root column (`:384`).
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
- `addons/analytic/models/analytic_account.py:96-103` — the guard applies only
  when the proposed company is non-null. It rejects a change when an existing
  analytic line for those accounts has a company that is not a child of the
  proposed company. It does not reject every company change that has lines, and
  a null proposed company is not blocked by this guard.
- `addons/analytic/models/analytic_account.py:197-228` — a reparent that would
  drop analytic lines is stopped with `RedirectWarning`.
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
2. **Create plans and accounts as rows.** Administrators may create new plans at
   runtime. Each new plan is a row insert in the fixed schema; it needs no new
   deployment and no schema change. Completion: runtime plan or account creation
   uses inserts only; no `CREATE`/`ALTER` runs at runtime.
3. **Preserve the distribution combination.** Store each comma-joined account
   combination as one group with a member row for each analytic account. Retain
   the source key and all member values so the combination round-trips without
   data loss. Completion: fixtures cover multi-account combinations and partial
   percentages with no collapse into one account per row. Whether member order
   carries meaning stays unknown until source and oracle evidence resolve it.
4. **Preserve exact values.** Store the source percentage as given. Completion:
   partial, zero, and precision-sensitive values round-trip without silent
   rounding or loss of member information; Odoo rounding is applied only by a
   verified script.
5. **Resolve applicability per company and context.** Completion: mandatory,
   optional, and unavailable outcomes are reproduced for company and business
   domain rules, including the forced plans for accounts already present.
6. **Stop data-loss conflicts.** Completion: a reparent that would drop lines
   stops. A company change with a non-null proposed company stops when existing
   lines fall outside that company's child companies. Changes that would lose
   data stop and block the affected cutover. Compatible company changes remain
   possible; exact target semantics await synthetic oracle tests.
7. **Prove parity with an oracle.** Completion: synthetic Odoo oracle cases
   exist for reparenting history, partial updates, rounding, and combination
   parity before any equivalence claim. Until then those behaviors stay unknown.

## Implementation status: initial root-plan tracer

A concrete, data-driven persistence operation creates root `AnalyticPlan` rows
with generated `BigInt` identities. The validated request item carries one source
plan-name string, which is stored under `en_US`; no translation is read,
preserved, or verified, and Odoo multilingual equivalence stays unknown. The
analytic addon delegates to it; the concrete pkg-db operation snapshots and
validates inputs. No callback or raw transaction is exposed. At this milestone
only root `account.analytic.plan` inputs were
accepted; the child tracer below extends that case. Unsupported models, empty
names or ids, and unsupported hierarchy fail closed. Plan rows,
legacy mappings, and checkpoints commit in one transaction. No generated `x_`
field is created and no addon is installed at runtime. Hierarchy, applicability,
distributions, exact percentages, Odoo behavioral equivalence, and authorization
stay unknown. This plan slice does not implement full analytic-account behavior;
the separate fixture-only account tracer is recorded in the next section.
Evidence: the named public-seam test paths in `docs/DIFF.md`.

The plan name comes only from the validated request item; no second names array
is accepted. A changed name for an already mapped source is refused rather
than silently reusing the old plan.

## Implementation status: analytic-account identity tracer slice (partial)

A second vertical operation creates real `AnalyticAccount` rows for synthetic
`account.analytic.account` items whose source plan is an already mapped root
plan and whose source company is explicitly null. The source plan reference is a
source identity resolved only through the existing installation/model mapping;
a generated account id cannot be claimed by numeric coincidence. An absent or
ambiguous company field fails closed. A non-null legacy company value is kept as
unresolved evidence and blocks its scope; no canonical company FK value is
invented. Account rows, their distinct mappings, and one completed checkpoint
commit atomically; reruns converge. The plan identity is kept in checkpoint
dependency evidence, so late plan quarantine invalidates dependent account
checkpoints and blocks their scopes while unrelated checkpoints survive. Account
quarantine does not quarantine an independent plan. Additive migration
`20261129010000_analytic_account_identity` holds the fixed storage; the 30 prior
migrations stay byte-identical to base `8269582`. Names are only the supplied
synthetic source string under `en_US`; translations, remaining fields,
hierarchy, distributions, and Odoo equivalence stay unknown. The supported
request shape is plain data objects with `Object.prototype` or a null prototype,
own data descriptors only, supported primitive values, and explicit own required
fields; proxies are rejected with `types.isProxy` before any reflective operation,
and accessor-backed and unsupported own keys (including symbols and
non-enumerable inherited-name keys) fail closed with static diagnostics, without
echoing caller input. Both seams snapshot accepted data once inside the concrete
operations before the first `await` and use it for validation, versions, hashing,
dependencies, quarantine and writes; no snapshot utility is public. Genuine plan evidence comes only from the plan entrypoint, including
under a real concurrent race. Evidence: the named public-seam plan and account integration
test files and exact counts in `docs/DIFF.md`. M2 remains partial and real
cutover stays blocked.

## Implementation status: analytic-plan child tracer (M2 partial)

On a newly owned disposable fixture, a child plan may reference an already
mapped root plan from the same installation. The child row, its mapping, its
checkpoint, and source-identity links to child and parent commit together.
Missing or foreign parents, a parent first seen in the same batch, deeper
hierarchy, reparenting, and conflicting duplicate parent values retain typed
source evidence and block the affected child scope. An omitted root assertion
and an identical literal parent string remain distinct. Late parent quarantine
invalidates dependent child checkpoints, not independent ones. Distinct blank
root assertions for one identity are also retained and block the scope. The account tracer still
quarantines child-plan references until ancestor dependencies are implemented.
The parent FK is `RESTRICT`, unlike Odoo's cascade; no delete or reparent parity
is claimed. See the child tracer entry and named tests in `docs/DIFF.md`.

## Stop lines

Stop the slice and escalate when a plan cannot be represented as a row in the
fixed schema, a combination or percentage cannot round-trip exactly, or a change
would lose data. A missing oracle case blocks the equivalence claim and slice
completion; writing the initial failing oracle test and other safe synthetic work
continues. Storage alone never closes the DR-ANALYTIC-001 stop line.
