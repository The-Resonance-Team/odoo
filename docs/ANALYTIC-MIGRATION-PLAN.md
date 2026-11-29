# Analytic and migration implementation plan

This is a plan and handoff contract. It does not implement a slice, write an
application test, migrate data, or prove parity. It makes the selected analytic
representation and the migration rules executable in dependency order. It extends
[PHASED-HANDOFF.md](PHASED-HANDOFF.md) without changing that contract.

The fixed representation is selected in
[ADR 0003](adr/0003-fixed-analytic-representation.md). Storage is not parity.
Every slice still ends with a `docs/DIFF.md` entry and a skill coverage update in
the same PR, as required by the
[migration skill](../.agents/skills/migrate-to-new-odoo-era/SKILL.md).

## Dependency order

Follow manifests, not family order. Source is the read-only checkout at commit
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`.

| Order | Constraint                                          | Source                                                               |
| ----- | --------------------------------------------------- | -------------------------------------------------------------------- |
| 1     | `base`, `mail`, `uom` precede `analytic`            | `addons/analytic/__manifest__.py:7`                                  |
| 2     | `analytic` precedes `account`                       | `addons/account/__manifest__.py:16`                                  |
| 3     | `account` precedes `sale` through `account_payment` | `addons/sale/__manifest__.py:11-15`                                  |
| 4     | `product`, `mail`, `uom` precede `stock`            | `addons/stock/__manifest__.py:8`, `addons/product/__manifest__.py:7` |
| 5     | `sale` and `stock_account` precede `sale_stock`     | `addons/sale_stock/__manifest__.py:20`                               |

Migration core comes before these addon slices: identity, checkpoints, and
fail-closed behavior are used by every importer. Authorization and integration
inventories run before cutover, because an unconverted rule or live dependency
blocks the affected cutover.

## Approved test seams

These seams are approved for future implementation. This documentation task
writes no application tests.

| Seam                                                                    | Covers                                                                | Boundary                         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------- |
| Analytic public module entrypoint                                       | plan, account, distribution combination, conflicts                    | Entry point only; no internals   |
| Migration public entrypoint                                             | source identity, checkpoints, resumability, fail-closed handling      | Entry point only; no internals   |
| Prisma/catalog schema contract on a newly created disposable PostgreSQL | constraints and additive migration                                    | Not proof of business parity     |
| Synthetic Odoo oracle against public behavior                           | selected reparenting, partial update, rounding, and combination cases | Sanitized synthetic fixture only |
| Authorization public entrypoint, when implemented                       | unconverted rules deny                                                | Entry point only; no internals   |

A disposable PostgreSQL is created for the schema seam. No existing database,
snapshot, credential, or customer data is read or copied. The oracle runs against
public Odoo behavior on a synthetic fixture.

## Slices

| Slice                                  | Phase in handoff | Entry condition                         | Exit condition                                                                                |
| -------------------------------------- | ---------------- | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| M0 Evidence and inventory              | 0                | Source commit pinned                    | No dangling citation; each integration and Enterprise dependency classified or `unknown`      |
| M1 Migration core                      | 1                | M0                                      | Idempotent, resumable, atomic, fail-closed entrypoint verified on synthetic fixtures          |
| M2 Analytic fixed structures           | 3                | M1 identity contract; ADR 0003 accepted | Plans, accounts, combinations, applicability, and conflicts verified; oracle cases recorded   |
| M3 Access and credentials              | 1                | M1                                      | Unconverted rules deny; broader denial where scope is unknown; reset proposals recorded       |
| M4 Files, configuration, custom addons | 2, 7             | M1 and M2                               | Each stage verified and resumable; no capability silently discarded                           |
| M5 Integrations and Enterprise         | 8, 9             | M0 inventory                            | Adapter or tested client migration per live dependency; unsupported Enterprise blocks cutover |
| M6 Accounting and tax                  | 4                | D2 approved by rule owner; M2 done      | No unapproved exception; tax boundary defined before code                                     |
| M7 Cutover rehearsal                   | 12               | All gates below met                     | Replay on disposable fixtures; gate status recorded; no real write before approval            |

### M0 — Evidence and inventory

- Scope: pin source citations, classify each boundary in `CONTRACT-MAP.md`,
  inventory live integration dependencies and Enterprise dependencies.
- Acceptance: each cited path and line resolves at the pinned commit. Each
  dependency has a disposition. Unknown stays unknown.
- Stop line: evidence cannot be reproduced from the repository; keep the claim
  reported and unverified.

### M1 — Migration core

- Scope: source identity with the reserved source-installation discriminator,
  legacy-to-canonical mapping, checkpoints, and fail-closed handling. Batches,
  mapping rows, and checkpoint commit atomically.
- Seams: migration public entrypoint; Prisma/catalog schema contract on a newly
  created disposable PostgreSQL.
- Acceptance: two runs on a fresh fixture converge. An interrupted run resumes
  without duplicates or loss. A changed source, profile, or script version
  requires verification before resume. An equal-number match or unresolved
  reference stops the run and blocks cutover.
- Stop line: a canonical identity inferred from equal IDs, a dropped unresolved
  reference, or a checkpoint that commits apart from its batch and mapping.

### M2 — Analytic fixed structures

- Scope: plan and account rows, parent and root relations, distribution group
  with ordered members, exact percentages, applicability by company and context,
  and conflict handling. No runtime DDL.
- Source: `addons/analytic/models/analytic_plan.py:113-116,212-242,244-266,278-284,317-360,409-443,445-493`;
  `addons/analytic/models/analytic_mixin.py:17-19,50-57,188-215,230-253,255-292,292-323`;
  `addons/analytic/models/analytic_account.py:97-104,197-228`;
  `packages/pkg-db/docs/odoo-reference-core.md:62-67,84-95`.
- Seams: analytic public module entrypoint; synthetic Odoo oracle; catalog
  contract for the additive migration.
- Acceptance: runtime plan and account creation inserts rows only. Joint
  combinations and partial percentages round-trip without silent normalization.
  Applicability follows company and business domain. A reparent that would drop
  lines and a company change on an account with lines both stop.
- Stop line: an oracle case for reparenting history, partial updates, rounding,
  or combination parity is missing. Storage and catalog checks alone never close
  the stop line.

### M3 — Access and credentials

- Scope: convert access rules or deny. Unconverted rules deny the affected
  scope; deny more broadly when the scope cannot be established. Preserve
  credentials only with verified secure compatibility; otherwise propose a reset
  for user approval.
- Source: `odoo/addons/base/models/ir_access.py:64-86,308-326` as recorded in
  `CONTRACT-MAP.md` surface 17; approved target differences in `docs/DIFF.md`.
- Seam: authorization public entrypoint, when implemented.
- Acceptance: no converted rule grants by default; every denial is recorded.
- Stop line: an unconverted rule would grant, or a credential is copied without
  verified secure compatibility.

### M4 — Files, configuration, custom addons

- Scope: historical records, attachment files, configuration, and custom addons.
  File stages verify and resume independently of database batches.
- Acceptance: every source capability has a disposition. Where automation cannot
  prove equivalence, an explicit script or manual rewrite is implemented and
  tested. No silent discard.
- Stop line: a capability would be dropped, or a file stage would report success
  without its own verification.

### M5 — Integrations and Enterprise

- Scope: typed REST and Next.js BFF adapters; RPC and OWL/QWeb remain deferred,
  not dropped. Enterprise dependencies are inventoried against the v2 scope.
- Acceptance: each live dependency has an adapter or tested client migration.
  Unsupported Enterprise dependencies block the affected cutover. The v2 scope
  is unchanged.
- Stop line: a live dependency has no adapter or tested client, or a team-rule
  correction is assumed approved. The NestJS `forRootAsync` `providers: []` rule
  still needs a proposed correction and human approval; no patch exists.

### M6 — Accounting and tax

- Scope: `account` and editable company tax configuration after analytic structures.
- Entry: D2 approved by the rule owner and user. The user selected separation of
  editable company policy from the statutory ledger, but the mandatory tax rule
  is not waived and no exception is approved.
- Stop line: any tax behavior claimed as preserved before approval. An
  unsupported legacy rate stays preserved and blocked pending an approved
  solution.

### M7 — Cutover rehearsal

- Gates: rewrite readiness, approved cutover, verified backup and restore,
  explicit source and target validation, and a freeze of writes to the old
  system.
- Acceptance: replay succeeds on disposable fixtures; each gate is recorded with
  evidence; no real data is touched before every gate passes.
- Stop line: any gate unmet. Zero-downtime migration is deferred, not planned
  here.

## Reconciliation with the decision registers

- D1 is now a selected representation (ADR 0003). The analytic slice M2 still
  needs generated-value, hierarchy, and oracle evidence before parity is claimed.
- D2 remains blocked. Separation is selected; no exception is approved and no
  rule patch exists.
- D3, D6, D7, D8, and D9 stay open under the existing handoff stop lines.
- D4 and D5 stay decided in principle and not implemented until M1 and M3 close.
