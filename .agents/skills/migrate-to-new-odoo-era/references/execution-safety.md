# Execution safety reference

Use this before any migration script runs. Fixtures are synthetic or disposable
for now. Real migration comes only after rewrite readiness, an approved cutover,
verified backup and restore, explicit source and target validation, and a freeze
of writes to the old system. Zero-downtime migration is deferred.

## Scope to cover

Migration covers the entire source system: historical records, files, users and
access, configuration, integrations, and custom addons. Where automation cannot
prove equivalence, implement and test an explicit script or manual rewrite.
Never silently discard a capability. Classify every source addon, including
non-installable ones; an unknown stays unknown.

## Validate an existing script

1. **Open the script.** Completion: you have read the script in the repository,
   know its source installation, source version, addon profile, script version,
   and target schema, and can name the slice it serves. If no script exists, go
   to "Write a script"; do not invent one.
2. **Replay on a disposable fixture.** Completion: the script runs twice on a
   fresh synthetic fixture and produces the same target state, including the
   identity mapping and checkpoint records.
3. **Check resume.** Completion: an interrupted run resumes from its checkpoint
   without duplicate rows or lost records, and a changed source, profile, or
   script version triggers re-verification before resume.
4. **Check atomicity and fail-closed behavior.** Completion: a database batch,
   its identity mapping, and its checkpoint commit together; an ambiguous
   legacy ID or unresolved reference leaves the checkpoint behind and blocks
   cutover rather than guessing.
5. **Record evidence.** Completion: the fixture commands, assertions, and
   outcome are linked from the `docs/DIFF.md` entry and the Coverage map.

## Write a script

1. **Define the contract.** Completion: source shape, target shape, mapping
   rule, and rejection rule are written before code, with exact source citations.
2. **Make it idempotent and resumable.** Completion: reruns converge; each batch
   commits its rows, identity mapping, and checkpoint atomically. A changed
   source, profile, or script version requires verification before resume.
3. **Treat files and integrations as separate stages.** Completion: each stage
   has its own verification, checkpoint, and resume path. A failed file or
   integration stage does not silently pass or roll back a committed database
   batch.
4. **Fail closed.** Completion: ambiguous identities, unresolved references, and
   unconverted access rules stop the script and block the affected cutover.
5. **Test on synthetic fixtures.** Completion: real assertions cover a positive
   case, a rerun, a resume, and a fail-closed case. Tests are not skipped or
   weakened. This documentation task writes no application tests.

## Integrations and cutover

- Typed REST and a Next.js BFF remain selected. RPC and OWL/QWeb stay deferred,
  not dropped. Inventory live integration dependencies and block the affected
  cutover until an adapter or tested client migration exists.
- Inventory Enterprise dependencies and block the affected cutover if support
  is absent. Do not silently change the Enterprise-v2 scope.
- Route any team-rule correction through the rules workflow and human approval.
  A missing `rules:write` scope means no patch exists; do not claim one. The
  NestJS `forRootAsync` `providers: []` rule needs such a proposed correction.
- Cutover gate: rewrite readiness, approved cutover, verified backup and
  restore, explicit source and target validation, and a freeze of writes to the
  old system. Record the gate status in the slice's `docs/DIFF.md` entry.

## Stop lines

Stop the slice when a script cannot be opened, equivalence is assumed instead of
tested, a checkpoint is not atomic with its mapping, a changed input would resume
without verification, an integration has no adapter or tested client, or a
cutover gate is unmet.
