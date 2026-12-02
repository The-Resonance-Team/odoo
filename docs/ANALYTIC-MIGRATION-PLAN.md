# Analytic and migration implementation plan

This is a plan and handoff contract. It does not implement a slice, write an
application test, migrate data, or prove parity. It makes the selected analytic
representation and the migration rules executable in dependency order. It extends
[PHASED-HANDOFF.md](PHASED-HANDOFF.md) without changing that contract.

The fixed representation is selected in
[ADR 0003](adr/0003-fixed-analytic-representation.md). Storage is not parity.
Every slice ends with a `docs/DIFF.md` entry and status update here in the same
PR. Client-facing migration guidance lives in the self-contained
[migration skill](../skills/migrate-to-new-odoo-era/SKILL.md); update it only
when client-facing migration contracts or safety rules change, without adding
repository-internal links.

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
fail-closed behavior are used by every importer. Synthetic implementation starts
from the pinned read-only source and repository evidence; no real Odoo deployment
access is required. Authorization and integration work gates cutover, because an
unconverted rule or live dependency blocks the affected cutover. Live integration
and Enterprise dependencies stay `unknown` until an explicitly authorized source
inventory; that full inventory gates the affected real cutover.

## Approved test seams

These seams are the approved public boundaries for implementation. The public-seam
tests that already exist are named in `docs/DIFF.md`.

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

| Slice                                  | Phase in handoff | Entry condition                         | Exit condition                                                                                          |
| -------------------------------------- | ---------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| M0 Evidence and inventory              | 0                | Source commit pinned                    | No dangling citation; live integration and Enterprise dependencies `unknown` until authorized inventory |
| M1 Migration core                      | 1                | M0                                      | Idempotent, resumable, atomic entrypoint with preflight and scoped fail-closed handling                 |
| M2 Analytic fixed structures           | 3                | M1 identity contract; ADR 0003 accepted | Plans, accounts, combinations, applicability, and conflicts verified; oracle cases recorded             |
| M3 Access and credentials              | 1                | M1                                      | Unconverted rules deny; broader denial where scope is unknown; reset proposals recorded                 |
| M4 Files, configuration, custom addons | 2, 7             | M1 and M2                               | Each stage verified and resumable; no capability silently discarded                                     |
| M5 Integrations and Enterprise         | 8, 9             | M0 repository inventory                 | Adapter or tested client migration per live dependency; unsupported Enterprise blocks real cutover      |
| M6 Accounting and tax                  | 4                | D2 approved by rule owner; M2 done      | No unapproved exception; tax boundary defined before code                                               |
| M7 Cutover rehearsal                   | 12               | All gates below met                     | Replay on disposable fixtures; gate status recorded; no real write before approval                      |

### M0 — Evidence and inventory

- Scope: pin source citations from the read-only checkout and classify each
  repository boundary in `CONTRACT-MAP.md`. Synthetic implementation does not
  access a real Odoo deployment.
- Acceptance: each cited path and line resolves at the pinned commit. Live
  integration and Enterprise dependencies stay `unknown` until an explicitly
  authorized source inventory. The full inventory gates the affected real
  cutover.
- Stop line: evidence cannot be reproduced from the repository; keep the claim
  reported and unverified.

### M1 — Migration core

- Scope: source identity with the reserved source-installation discriminator,
  legacy-to-canonical mapping, checkpoints, preflight, and scoped fail-closed
  handling. Batches, mapping rows, and checkpoint commit atomically.
- Seams: migration public entrypoint; Prisma/catalog schema contract on a newly
  created disposable PostgreSQL.
- Preflight for every execution: identify source and target, prove the fixture
  is newly owned and disposable before a write, and refuse missing, ambiguous, or
  reserved targets. Never reset an existing baseline. The first real target is
  new and bootstrapped, with no business data to preserve.
- Acceptance: two runs on a fresh fixture converge. An interrupted run resumes
  without duplicates or loss. A changed source, profile, or script version
  requires verification before resume. An equal-number match is rejected.
  Unresolved references are quarantined with their source values and block the
  affected scope or cutover while safe isolated progress continues; no checkpoint
  marks them complete.
- Stop line: a canonical identity inferred from equal IDs, a dropped unresolved
  reference, preflight failure, or a checkpoint that commits apart from its batch
  and mapping or marks a blocked item complete.
- **Analytic-owner slice status (implemented, partial):** the public operation
  is concrete and data-driven (`commitAnalyticPlanBatch`); callers supply source
  data only, never a callback or raw transaction. The analytic addon validates
  root-plan inputs and delegates to it. Real `AnalyticPlan` rows' generated
  `BigInt` identities are written as FKs in `MigrationSourceMapping`; plan rows,
  mappings, and checkpoints commit together. One source plan-name string is
  carried and stored under `en_US`; translations and Odoo equivalence stay
  unknown. Unsupported models, hierarchy, and malformed values fail closed.
  Additive migration `20261129000000_source_identity_checkpoint` holds the
  storage. Ownership uses a registered grant plus live container and endpoint
  checks on every operation. Source version and addon profile are fixed per
  installation, script version per scope; a deterministic content hash covers
  every written field. Quarantine is append-only across the whole source/scope
  and all scopes of a batch identity. A durable checkpoint-identity link
  invalidates only the completed batches that claimed the unresolved identity,
  not every batch in a blocked scope; `MigrationBlockedScope` keeps the affected
  scopes blocked with accurate per-identity provenance. One advisory lock per
  installation prevents cross-scope races at the cost of one batch at a time;
  the measured-need follow-up is tracked in issue #30. The request item is the
  only source of a plan name. Evidence and exact totals are in `docs/DIFF.md`.
  Root plans only in this initial plan slice; no full hierarchy, distributions,
  applicability, authorization, importer, or cutover. The separate fixture-only
  account and child-plan tracers in the M2 status below do not close M1 or M2.
  There is no public or general fixture handoff and no recovery from a parent or
  database-executor crash. A test-only IPC harness demonstrates a child
  controller restart through a still-live parent-owned grant while the parent
  remains the sole database executor; production migration resume stays
  unproven. As recorded for this slice on 29 Nov 2026, the local default Bun
  was stable 1.4.4 and an isolated canary 1.4.6-canary.1+e3bbc3fc3 was used
  successfully for all exact gates; this is dated slice evidence, not a future
  environment claim. GitHub Actions had not run at that local milestone; PR #31
  later passed CI at `2e76ca2`. CI for the subsequent child tracer is unobserved.

### M2 — Analytic fixed structures

- Scope: plan and account rows, parent and root relations, a distribution group
  with member rows that retain all source information, exact percentages,
  applicability by company and context, and conflict handling. No runtime DDL.
  Administrators may create new plans as rows; no new deployment is needed.
- Source: `addons/analytic/models/analytic_plan.py:113-116,212-242,244-266,278-284,317-399,409-443,445-493`;
  `addons/analytic/models/analytic_mixin.py:17-19,50-57,188-215,230-253,255-292,292-323`;
  `addons/analytic/models/analytic_account.py:96-103,197-228`;
  `packages/pkg-db/docs/odoo-reference-core.md:62-67,84-95`.
- Seams: analytic public module entrypoint; synthetic Odoo oracle; catalog
  contract for the additive migration.
- Acceptance: runtime plan and account creation inserts rows only, with no new
  deployment or schema change. Joint combinations and partial percentages
  round-trip without silent normalization; source keys and member values are
  retained. Member-order significance stays unknown pending oracle evidence.
  Applicability follows company and business domain. A reparent that would drop
  lines stops; a company change with a non-null proposed company stops when
  existing lines fall outside that company's child companies. Compatible changes
  remain possible; exact target semantics await oracle tests.
- Stop line: an oracle case for reparenting history, partial updates, rounding,
  member order, or combination parity is missing. That blocks equivalence and M2
  completion; writing the initial failing oracle test and other safe synthetic
  work continues. Storage and catalog checks alone never close the stop line.

#### M2 implementation status (analytic-account identity tracer, partial)

A fixture-only vertical slice now creates real `AnalyticAccount` rows for
synthetic `account.analytic.account` items whose source plan is an already
mapped root plan and whose source company is explicitly null. The validated
source account name is the only name written; a real FK links the account to the
mapped plan, a distinct source-installation/model/record-ID mapping holds the
generated `BigInt` identity, and the account, mapping, and one completed
checkpoint commit together. Reruns converge. A source plan reference is resolved
only through its existing mapping for the same installation and model; equal
numbers and expected canonical account ids never create a mapping. An absent or
ambiguous company field fails closed, and a non-null legacy company value is
preserved as unresolved evidence that blocks its scope without writing a
canonical company FK. The plan identity is durable checkpoint dependency
evidence: late plan quarantine invalidates affected account checkpoints and
blocks their scopes while unrelated batches survive, and account quarantine does
not quarantine an independent plan. Additive migration
`20261129010000_analytic_account_identity` holds the fixed storage; the 30 prior
migrations are byte-identical to `8269582`, with 31 migrations deployed and drift
status 0 on a fresh owned fixture. Concrete test evidence is in `docs/DIFF.md`.

This does not close M2. Full hierarchy, reparenting, company mapping, analytic lines,
distributions, applicability, authorization, translations, remaining account
fields, actual source inventory, a production importer, and Odoo parity remain
unimplemented or unknown. General business-write callbacks, arbitrary database
clients, and real cutover are blocked. M1 also stays partial.

#### M2 implementation status (analytic-plan child tracer, partial)

An already mapped root plan can be the source parent of one synthetic child
level in the same installation. Its generated `BigInt` identity is stored as a
restrictive self-FK; child row, source mapping, checkpoint, and child/parent
identity links commit together. Missing or unsupported parents, deeper levels,
reparenting, and conflicting duplicate parent references preserve evidence and
block the affected scope. Typed evidence keeps an omitted root distinct from an
identical literal parent string and stores long source values without a raw-text
B-tree index; prior untyped evidence stays intact and blocking. Late parent
quarantine invalidates dependent child checkpoints while unrelated checkpoints
survive. Distinct blank root assertions for one identity block the scope rather
than discarding a raw value. The account tracer still
blocks references to child plans until full ancestor dependencies exist.

This does not implement a root-id field, line movement, plan deletion parity,
arbitrary hierarchy, or Odoo behavioral equivalence. Odoo's parent relation uses
cascade; the tracer's FK uses `RESTRICT`. The exact scope and tests are in
`docs/DIFF.md`.

Company mapping remains separately blocked on owner-backed identities for its
required partner and currency: Odoo `res.company.partner_id` and
`currency_id` are required (`odoo/addons/base/models/res_company.py:86,95,111`),
as are the rewrite's canonical partner and currency FKs
(`packages/pkg-db/prisma/models/partners.prisma:3-8`). No matching ID or
invented placeholder establishes either identity. The owner write seam and
evidence-preserving resolution of previously quarantined references need a
tested slice before company-backed analytic accounts can be marked complete.

### M3 — Access and credentials

- Scope: convert access rules or deny. Unconverted rules deny the affected
  scope; deny more broadly when the scope cannot be established. Preserve
  credentials only with verified secure compatibility; otherwise propose a reset
  for user approval.
- Source: `odoo/addons/base/models/ir_access.py:64-86,308-326` as recorded in
  `CONTRACT-MAP.md` surface 17; approved target differences in `docs/DIFF.md`.
- Seam: authorization public entrypoint, when implemented.
- Acceptance: no converted rule grants by default; every denial is recorded and
  blocks the affected scope. An unclear scope denies more broadly; safe isolated
  progress may continue. Credentials are preserved only with verified secure
  compatibility; otherwise a reset or re-login proposal awaits user approval
  before cutover. Implementation stays `unknown`.
- Stop line: an unconverted rule would grant, a denied scope is marked complete
  in a checkpoint, or a credential is copied without verified secure
  compatibility.

### M4 — Files, configuration, custom addons

- Scope: historical records, attachment files, configuration, and custom addons.
  File stages verify and resume independently of database batches.
- Acceptance: every source capability has an explicit disposition:
  documentation-only or no-op, manual, blocked, or script needed. Where automation
  cannot prove equivalence, a script is designed, written and tested only when
  the disposition calls for one and the slice is inside approved scope; otherwise
  a manual rewrite is recorded. No silent discard.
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
  system. The first real target is new and bootstrapped, with no business data to
  preserve. Remote operation needs a separate reviewed design.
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
