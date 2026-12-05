# Execution Safety Reference

Use this branch before inspecting, authoring, validating, or running any
migration step against a source Odoo installation or a target rewrite database.

## Full-System Scope

Migration accounts for the entire source installation: historical database
records, attachment files/filestore, users and access rules, system settings and
tax/sequence configuration, custom addons, and live integrations. Never silently
discard a capability.

- **Integration & UI boundaries**: Typed REST and a BFF are the selected future
  direction, not an available target contract. The API package and BFF do not yet
  implement the mapped Odoo routes. Before any write, obtain an operator-supplied
  target schema, migration API, or importer package. Inventory every live
  integration and custom view; mark unverified items `unknown` and block cutover
  until an adapter or client migration is tested.
- **Zero-downtime deferred**: Plan for a freeze of writes on the source Odoo
  installation during real cutover unless a separate zero-downtime architecture
  is explicitly designed and approved.

## Preflight (Every Execution)

Run and record preflight before any script or database operation (rehearsal or
real):

1. **Identify source and target.** Detect and record the exact source
   installation identifier, Odoo version, installed/custom addon profile, and
   target database/schema or migration API endpoint. Refuse missing, ambiguous,
   or production-reserved targets.
2. **Confirm target contract.** Verify that an operator-supplied target schema,
   migration API, or importer package exists locally or over an approved
   endpoint. If none exists, stop at inventory and mapping specification without
   inventing target internals.
3. **Select the write branch.**
   - *Rehearsal / fixture writes*: require a newly created, disposable target
     proven disposable before any write. Never reset or reuse an existing
     baseline or production database.
   - *Real migration / cutover*: require a fresh approved target (no existing
     business data to preserve), explicit operator approval, verified backup and
     restore, and a freeze of writes to the source Odoo system. Remote execution
     requires an explicitly reviewed remote design.
4. **Fail closed.** Do not start any write operation if source/target identity,
   target ownership/disposability, or required approvals are missing.

## Validate an Existing Script

1. **Read the script on disk.** Open the migration script in the workspace and
   confirm its source installation, Odoo version, addon profile, script version,
   and target contract before naming or running it.
   *Completion*: Script path, versions, and target slice are verified from disk.
2. **Test double-run idempotency.** Execute the script twice against a fresh
   disposable target and assert identical target rows, identity mappings, and
   checkpoints.
   *Completion*: Second run converges with zero duplicates or drift.
3. **Verify checkpoint resume.** Interrupt a rehearsal run and resume from its
   checkpoint without duplicate rows or dropped records. Confirm that changing
   source version, addon profile, or script version blocks blind resume and
   requires re-verification.
   *Completion*: Resume converges; version/profile drift stops before writes.
4. **Verify atomicity and fail-closed quarantine.** Confirm each batch's
   business rows, legacy-to-canonical mappings, and completion checkpoint commit
   in one atomic transaction. A failed transaction never treats an earlier
   checkpoint as current completion. Confirm unresolved or malformed inputs
   quarantine exact source evidence and block their scope without recording a
   completed checkpoint.
   *Completion*: Negative cases roll back cleanly and quarantine blockers.
5. **Record evidence.** Log exact commands, counts, quarantined items, and
   remaining `unknown` behaviors in the client completion report.

## Author a New Script

1. **Write the contract first.** Document source shape, target shape, mapping
   rules, and fail-closed rejection rules before implementation.
2. **Enforce idempotency and atomic checkpoints.** Commit rows, mappings, and
   checkpoints together per batch; bind checkpoints to source version, addon
   profile, and script version.
3. **Isolate files and external integrations.** Run filestore/attachment copies
   and external integration syncs as separate checkpointed stages from database
   batches. Mark a file copy complete only after verifying content integrity
   (e.g., SHA-256 checksum comparison). Never print customer attachment content
   or credentials into logs, and do not roll back committed DB batches on a
   downstream file stage failure.
4. **Fail closed with scoped blocking.** Quarantine ambiguous IDs, malformed
   strings (`\0` / unpaired surrogates), and unresolved references with typed
   source values; deny unconverted access rules; keep blocked scopes blocked.
5. **Test on disposable targets.** Assert positive cases, double-run convergence,
   interrupted resume, and fail-closed rejection/quarantine cases with real
   assertions before marking the script ready.

## Cutover Gate Checklist

Real data migration and cutover stay `blocked` until all five gates are recorded
and satisfied:

1. Target rewrite readiness confirmed for every in-scope capability.
2. Explicit operator cutover approval recorded.
3. Verified backup and tested restore completed for source (and target if
   applicable).
4. Explicit source and target validation passed (including adapters for live
   integrations and `x_plan*_id` / RPC consumers).
5. Write freeze enforced on the source Odoo installation.

## Stop Lines

Stop and escalate when a referenced script does not exist on disk, preflight
cannot verify source/target identity or disposability, a checkpoint commits
separately from its batch/mapping or marks a blocked item complete, a version
change resumes without verification, or a file stage claims completion without
content verification. Missing cutover gates or adapters block real cutover while
safe inventory and rehearsal continue.
