# Identity and access reference

Use this for source identity, legacy-to-canonical mapping, unresolved
references, access conversion, credentials, and Enterprise dependency scope.
Terms come from
[`packages/pkg-db/GLOSSARY.md`](../../../../packages/pkg-db/GLOSSARY.md). No
importer, resolver, or evaluator is implemented by this documentation.

## Rules and evidence

- A **source installation** is an Odoo installation whose records may be
  imported. A **legacy identity** is a source record's Odoo model and record ID
  within that installation. Reserve a source-installation discriminator in every
  legacy mapping now. Support for more than one source installation remains
  unknown; do not assume it.
- A **canonical identity** is the one identity for the same entity across the
  rewrite. Never infer a canonical identity from equal numbers. Action subtype
  IDs, `res.role` versus rewrite `Role`, and other independent sequences can
  coincide; see
  [`docs/adr/0002-canonical-action-identity.md`](../../../../docs/adr/0002-canonical-action-identity.md)
  and [`docs/DIFF.md`](../../../../docs/DIFF.md).
- Preserve an **unresolved reference** as unresolved and quarantine it with its
  source value. Block the affected scope or cutover while safe isolated progress
  continues. Do not guess a target, discard the source value, or collapse two
  source records into one canonical record on a numeric match. No checkpoint may
  record the unresolved item as complete.
- Odoo 20 `ir.access` carries both an ACL operation and a record `domain`
  (`odoo/addons/base/models/ir_access.py:64-86,308-326`; contract map surface
  17). An unconverted access rule denies the affected scope. When the scope
  cannot be established, deny more broadly rather than grant.
- Imported users keep identity. Preserve password and API-key credentials only
  after secure compatibility is verified. Otherwise propose a reset or re-login
  and obtain user approval before cutover. Implementation and status stay
  `unknown`. See the approved target differences in
  [`docs/DIFF.md`](../../../../docs/DIFF.md).
- Enterprise capabilities stay in the independent v2 scope. Inventory their
  dependencies and block the affected cutover when support is absent. Do not
  silently change the Enterprise-v2 scope or label an uninventoried dependency
  supported.

## Procedure

1. **Inventory identities.** Completion: each source model has a legacy
   identity shape that includes the reserved source-installation discriminator,
   and each target has an explicit canonical identity contract.
2. **Resolve or preserve.** Completion: every reference is either resolved with
   recorded evidence or retained with its source value in quarantine. The
   affected scope or cutover is blocked; safe isolated progress may continue, and
   no checkpoint claims an unresolved item is complete. No numeric-equality guess
   remains.
3. **Convert access.** Completion: each rule is converted with a test, or denied;
   an unclear scope denies more broadly, and no converted rule grants by default.
   Denial blocks the affected scope, not the whole run; isolated work may proceed
   without claiming denied scope complete.
4. **Handle credentials.** Completion: credentials are preserved only with
   verified secure compatibility; every other case is a reset or re-login
   proposal awaiting user approval before cutover.
5. **Inventory Enterprise.** Completion: each Enterprise dependency has a
   support disposition, and unsupported dependencies block the affected cutover.

## Implementation status: analytic-plan identity tracer slice

The public operation `commitAnalyticPlanBatch` is concrete and data-driven; no
caller callback or raw transaction is accepted. A real `AnalyticPlan` row's
generated `BigInt` identity is mapped by FK from a legacy identity of source
installation + Odoo model + source record ID (text). The source plan name is
carried and persisted; unsupported models, hierarchy at that milestone, and
empty values fail closed. Source version and addon profile are fixed per installation, script
version per scope, so a new scope cannot hide a changed source. Reruns reuse the
plan and mapping; conflicts, including a numeric-coincidence expected id, fail
closed. Quarantine is append-only by identity, value, and scope, checked across
the source/scope under a serialized installation-wide lock; newly discovered
evidence is preserved even on a changed replay. Empty source record ids fail
closed. Multi-installation support and full hierarchy, distribution, and
applicability behavior stay `unknown`; full analytic-account behavior is not
implemented by this plan slice, though a separate fixture-only account identity
tracer is recorded in `docs/DIFF.md`. Evidence: the named public-seam test paths
in `docs/DIFF.md`.

The request item is the only source of a plan name: it is both hashed and
persisted. A changed name on an existing mapping is refused for verification.
Quarantine follows a source identity across scopes as well as the whole scope,
so an unresolved record cannot be mapped elsewhere under a fresh batch key.

A durable checkpoint-to-identity link invalidates only the completed checkpoints
that actually claimed an unresolved identity. A checkpoint records one batch: an
independent completed batch in the same blocked scope keeps its checkpoint,
mapping, and business row. `MigrationBlockedScope` retains actual per-identity
scope provenance — evidence locations, the current scope of a plain replay
carrying evidence elsewhere, and the scopes of checkpoints that claimed the
identity, never a Cartesian product — and keeps those scopes blocked for future
work. A surviving batch checkpoint does not mean the blocked scope or the
cutover is complete. All work for one installation is serialized by an advisory
lock, so a shared identity cannot race across scopes.

There is no production migration resume or recovery of a parent/database
executor. A test-owned IPC harness covers one narrow case: the parent holds the
grant and is the sole database executor, a child controller can be interrupted
after commit and restarted through the still-live parent-owned grant, and the
child never receives an ownership fact. The named replay test compares mapped
plan ids and asserts no duplicate mappings or checkpoints, not row ids. A child
without the parent authority and the parent after grant loss both fail closed.
Parent/DB-executor interruption remains unproven and blocked.

## Analytic-account identity evidence (M2 partial)

The account tracer applies the same identity rule: a legacy account identity is
source installation + Odoo model + source record ID, and the real generated
`BigInt` account identity is mapped by FK. A source plan reference is resolved
only through its existing mapping for the same installation and model; no equal
number or expected canonical id can create a mapping. A non-null legacy company
reference stays unresolved evidence and blocks its scope, never a canonical
company FK value. Late plan evidence reaches the account checkpoint through
durable checkpoint dependency identities. Evidence: the named account
integration tests in `docs/DIFF.md`. Company mapping and parity stay unknown.

## Analytic-plan child identity evidence (M2 partial)

An already mapped root parent is resolved by the same installation, model, and
source record ID. A child checkpoint links both source identities; late
quarantine of the parent invalidates it. Missing or unsupported parents are
preserved as child-side evidence, without inventing parent quarantine. A
conflicting duplicate preserves all distinct submitted parent values. Accounts
on child plans remain blocked until their full ancestor dependencies are
recorded. See the child tracer entry and named tests in `docs/DIFF.md`.

New typed evidence distinguishes omitted roots, literal parents, account plan
and company references, and general source values. The original untyped rows
remain unchanged and blocking; their missing kind is not inferred. Exact values
are deduplicated under the installation lock without indexing the raw text.
Empty and whitespace-only unresolved values remain evidence. Long identity
keys use the fixture's locked exact comparisons; database uniqueness is partial,
so this is not a production identity-mapping design. See `docs/DIFF.md`.

Migration metadata and source strings containing zero bytes or unpaired
surrogates are refused before a database write with static diagnostics. They
cannot be preserved faithfully in PostgreSQL text; never replace or normalize
them into a completed identity. Well-formed Unicode remains accepted.

## Stop lines

Stop the slice and escalate when a canonical match rests on equal IDs, an
unresolved reference would be dropped or marked complete in a checkpoint, an
unconverted rule would grant, or an Enterprise dependency is unsupported. Invent
nothing to make a cutover pass.
