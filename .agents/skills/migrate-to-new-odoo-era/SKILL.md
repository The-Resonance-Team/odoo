---
name: migrate-to-new-odoo-era
description: "Route an Odoo rewrite migration slice. Use when validating an existing migration script, writing a script for manual conversion, handling analytic plans and distributions, source identity and access conversion, checkpoints and resume, or cutover. Every slice ends with a DIFF ledger entry and a skill coverage update in the same PR."
---

# Migrate to the new Odoo era

This is a router for one rewrite/migration slice. Read the branch you need, then
return here for "Close the slice" before you call the work done.

## Branches

| When                                                                     | Read                                                                                      |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| An existing script must be validated for this slice                      | [Validate an existing script](references/execution-safety.md#validate-an-existing-script) |
| Conversion needs a new or edited script                                  | [Write a script](references/execution-safety.md#write-a-script)                           |
| Analytic plan, account, distribution, applicability, or conflict         | [Analytic](references/analytic.md)                                                        |
| Source identity, references, access rules, credentials, Enterprise scope | [Identity and access](references/identity-access.md)                                      |
| Checkpoints, resume, fixtures, cutover gates, integrations               | [Execution safety](references/execution-safety.md)                                        |

Open a script before you name it. Record an explicit disposition for the slice:
documentation-only or no-op, manual, blocked, or script needed. Design, write and
test a script only when that disposition calls for one and the slice is inside the
approved scope. Do not describe a proposed script as an existing one.

## Close the slice (every branch)

1. Add or update a [`docs/DIFF.md`](../../../docs/DIFF.md) entry with the
   identifiable difference, status, migration disposition, and evidence/link.
   Keep prior evidence in place.
2. Update the Coverage map below in the same PR.
3. Mark unverified behavior as unknown. A stored row, passing catalog check, or
   successful script is not business parity.
4. State the cutover gate status. Real data waits for rewrite readiness, an
   approved cutover, verified backup/restore, explicit source and target
   validation, and a freeze of writes to the old system.
5. Record the preflight for every execution, not only cutover: source and target
   identity and refusal of missing, ambiguous, or reserved targets. A
   synthetic/test write needs a newly owned disposable fixture. A real write
   needs the separately approved cutover preflight and an approved fresh target.
   Neither branch resets or reuses the stable baseline.

## Coverage map

One row per migration-relevant feature change. Add the row in the same PR as the
change and its `docs/DIFF.md` entry.

| Feature change                                  | DIFF entry                                                                                          | Migration disposition                                                                                                                  | Section updated                                                                          |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Baseline migration contract (docs only)         | [Differences from Odoo 20](../../../docs/DIFF.md)                                                   | documentation only; no data migrated                                                                                                   | router + analytic, identity-access, execution-safety                                     |
| Analytic-plan identity and checkpoint tracer    | [Analytic-plan source identity and checkpoint tracer (M1 slice, partial)](../../../docs/DIFF.md)    | synthetic script needed inside approved analytic and migration seams; no real data migrated; M1 incomplete                             | analytic, identity-access, execution-safety; `docs/ANALYTIC-MIGRATION-PLAN.md` M1 status |
| Analytic-account identity and checkpoint tracer | [Analytic-account source identity and checkpoint tracer (M2 slice, partial)](../../../docs/DIFF.md) | synthetic script needed inside approved analytic and migration seams; explicit-null company only; no real data migrated; M2 incomplete | analytic, identity-access, execution-safety; `docs/ANALYTIC-MIGRATION-PLAN.md` M2 status |
| Analytic-plan child identity tracer             | [Analytic-plan child identity and checkpoint tracer (M2 slice, partial)](../../../docs/DIFF.md)     | synthetic script needed inside approved seams; one child level only; no real data migrated; M2 incomplete                              | analytic, identity-access, execution-safety; `docs/ANALYTIC-MIGRATION-PLAN.md` M2 status |
| Migration text input validation                 | [Migration text input validation (M1/M2 partial)](../../../docs/DIFF.md)                            | fixture-only guard; invalid text is refused before writes; no real data migrated                                                       | identity-access, execution-safety                                                        |
| Typed unresolved source evidence                | [Typed unresolved source evidence (M1/M2 partial)](../../../docs/DIFF.md)                           | synthetic script needed inside approved seams; prior untyped evidence retained; no real data migrated                                  | analytic, identity-access, execution-safety; `docs/ANALYTIC-MIGRATION-PLAN.md` M2 status |
| Wide migration keys and evidence batches        | [Wide migration keys and evidence batches (M1/M2 partial)](../../../docs/DIFF.md)                   | fixture-only; long-key uniqueness relies on the installation lock; production import and real cutover remain blocked                   | analytic, identity-access, execution-safety; `docs/ANALYTIC-MIGRATION-PLAN.md` M2 status |
| Owned upgrade and comparison fixture safety     | [Typed unresolved source evidence (M1/M2 partial)](../../../docs/DIFF.md)                           | review findings resolved; recursive read-only mounts and socket fixtures; no real data migrated                                       | execution-safety                                                                         |
| Isolated schema-test runner                     | [Isolated schema-test runner and recursive read-only fixture mounts](../../../docs/DIFF.md)        | test-only runner; exact 50 suites, 36 migrations, drift 0; no real write or cutover                                                   | execution-safety                                                                         |
| Direct schema fixture-proof guard               | [Isolated schema-test runner and recursive read-only fixture mounts](../../../docs/DIFF.md)        | test-only guard; host refusal before client creation, owned PG19 runner verified; no real write or cutover                                | execution-safety                                                                         |
| Canary CI Bun runtime (setup-bun)               | [Canary CI runtime switch (30 Nov 2026)](../../../docs/DIFF.md#canary-ci-runtime-switch-30-nov-2026) | CI-only action switch to the floating canary channel; exact-asset installer retired, gates revalidated on the new revision; no production contract change | execution-safety                                                                         |
| CI trusted temp root                           | [CI trusted temp root follow-up (30 Nov 2026)](../../../docs/DIFF.md#ci-trusted-temp-root-follow-up-30-nov-2026) | CI-only private TMPDIR; group-writable runner parent still refused; no production contract or data change | execution-safety                                                                         |
| res.currency source identity tracer | [res.currency source identity and checkpoint tracer (fixture-only, partial)](../../../docs/DIFF.md) | fixture-only; exact replay evidence, new blank or over-2,000-byte codes quarantined, bounded lookup groups and locally verified CI wiring; no Odoo parity, importer, resolver, or cutover | router (coverage map) |
| res.partner source identity tracer | [res.partner source identity tracer (fixture-only, partial)](../../../docs/DIFF.md) | fixture-only root-contact projection; exact evidence and self-FK, non-null company and other references quarantined; no Odoo parity, company importer, resolver, or cutover | router (coverage map) |
| Expected canonical IDs within a batch           | [Wide migration keys and evidence batches (M1/M2 partial)](../../../docs/DIFF.md)                   | fixture-only guard; synthetic regressions passed on socket fixture                                                                    | execution-safety                                                                         |
