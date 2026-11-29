# Execution safety reference

Use this before any migration script runs. Fixtures are synthetic or disposable
for now. Real migration comes only after rewrite readiness, an approved cutover,
verified backup and restore, explicit source and target validation, and a freeze
of writes to the old system. Zero-downtime migration is deferred.

## Scope to cover

Migration covers the entire source system: historical records, files, users and
access, configuration, integrations, and custom addons. Where automation cannot
prove equivalence, record a manual rewrite or design, write and test an explicit
script within approved scope. A no-op, documentation-only, or blocked slice needs
no new script. Never silently discard a capability. Classify every source addon,
including non-installable ones; an unknown stays unknown.

## Preflight (every script execution)

Run this before any execution, including fixture validation and every real run.
Completion is a recorded preflight, not an assumption.

1. **Identify source and target.** Completion: the exact source installation,
   source version, addon profile, target database and target schema are named.
   Missing, ambiguous, or reserved targets are refused.
2. **Choose the write branch.** Completion: synthetic/test writes name a newly
   owned disposable fixture and prove it is disposable before the write. Real
   writes name a separately approved cutover preflight and an approved fresh
   target, new and bootstrapped with no business data to preserve. Neither branch
   resets, replaces, or reuses the stable baseline.
3. **Gate real execution.** Completion: explicit user approval, verified backup
   and restore, and a freeze of writes to the old system are recorded. Remote
   operation needs a separate reviewed design.
4. **Fail closed.** Completion: no execution starts with an unidentified or
   reserved target, an existing baseline, or an unapproved real write.

## Validate an existing script

1. **Open the script.** Completion: you have read the script in the repository,
   know its source installation, source version, addon profile, script version,
   and target schema, and can name the slice it serves. If no script exists,
   record the disposition and go to "Write a script" only when a script is needed
   and approved; do not invent one.
2. **Replay on a disposable fixture.** Completion: the script runs twice on a
   fresh synthetic fixture and produces the same target state, including the
   identity mapping and checkpoint records.
3. **Check resume.** Completion: an interrupted run resumes from its checkpoint
   without duplicate rows or lost records, and a changed source, profile, or
   script version triggers re-verification before resume.
4. **Check atomicity and fail-closed behavior.** Completion: a database batch,
   its identity mapping, and its checkpoint commit together. An ambiguous legacy
   ID or unresolved reference is quarantined with its source value and the
   affected scope or cutover is blocked; safe isolated progress may continue, but
   no checkpoint records the item as complete.
5. **Record evidence.** Completion: the fixture commands, assertions, and
   outcome are linked from the `docs/DIFF.md` entry and the Coverage map.

## Write a script

1. **Define the contract.** Completion: source shape, target shape, mapping
   rule, and rejection rule are written before code, with exact source citations.
2. **Make it idempotent and resumable.** Completion: reruns converge; each batch
   commits its rows, identity mapping, and checkpoint atomically. A changed
   source, profile, or script version requires verification before resume.
3. **Treat files and integrations as separate stages.** Completion: each stage
   has its own verification, checkpoint, and resume path. A file checkpoint marks
   a copy complete only after copied content is verified, for example by checksum
   or another appropriate comparison. Do not print customer content or assume a
   specific storage adapter. A failed file or integration stage does not silently
   pass or roll back a committed database batch.
4. **Fail closed with scoped blocking.** Completion: ambiguous identities and
   unresolved references are quarantined with their source values; unconverted
   access rules deny the affected scope. The affected scope or cutover is blocked
   while safe isolated progress continues, and no checkpoint claims a blocked
   item is complete.
5. **Test on synthetic fixtures.** Completion: real assertions cover a positive
   case, a rerun, a resume, and a fail-closed case. Tests are not skipped or
   weakened. This documentation task writes no application tests.

## Integrations and cutover

- Typed REST and a Next.js BFF remain selected. RPC and OWL/QWeb stay deferred,
  not dropped. Record unknown live integration dependencies as `unknown` until an
  explicitly authorized source inventory. The full inventory gates the affected
  real cutover; block that cutover until an adapter or tested client migration
  exists for each live dependency.
- Record Enterprise dependencies as `unknown` until that authorized inventory.
  Block the affected real cutover if support is absent. Do not silently change
  the Enterprise-v2 scope.
- Route any team-rule correction through the rules workflow and human approval.
  A missing `rules:write` scope means no patch exists; do not claim one. The
  NestJS `forRootAsync` `providers: []` rule needs such a proposed correction.
- Cutover gate: rewrite readiness, approved cutover, verified backup and
  restore, explicit source and target validation, and a freeze of writes to the
  old system. Record the gate status in the slice's `docs/DIFF.md` entry.

## Stop lines

Stop the slice when a needed script cannot be opened, a synthetic preflight
cannot identify or own its target, equivalence is assumed instead of tested, a
checkpoint is not atomic with its mapping or claims a blocked item complete, or a
changed input would resume without verification. An unmet cutover gate or a live
integration without an adapter blocks the affected real cutover, not synthetic
development; record it as blocked for that cutover and continue safe synthetic
work.
