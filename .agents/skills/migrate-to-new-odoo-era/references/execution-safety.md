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
   weakened. The implemented public-seam tests are named in `docs/DIFF.md`.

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

## Implementation status: analytic-owner checkpoint tracer slice

The migration fixture uses a local Linux socket, the comparison cases run in
their verified network-isolated PostgreSQL container, and the schema tests run
through a committed isolated runner. All three create newly owned disposable
PG19 containers. The old host-TCP gate and the loopback-port fixture proof are
retired and unsafe. These boundaries trust the current OS user and local Docker
daemon. Evidence and current status are in `docs/DIFF.md`.

One transaction commits the real plan row, mapping, and checkpoint; a failure
after the first plan and mapping are written rolls all three back. Fixture
creation checks that Docker uses the local `default` unix socket endpoint and
starts the locally available `postgres:19` image pinned by digest. Each call
checks runtime mode, installation-level source version and addon profile, and scope script
version before writes; a deterministic content hash covers every written field.
The endpoint check also requires the `public` schema and a writable session.
The upgrade fixture deploys a fully pinned prior history before seeding synthetic
legacy rows and deploying the remaining migrations; its Prisma ledger is
checked. Failed setup and cleanup report both errors and the fixture identity.
Prisma subprocesses use an environment allowlist and disable automatic `.env`
loading.
An expected canonical ID verifies only a mapping that existed before the batch.
Its synthetic regressions passed again on the socket fixture.
Evidence discovered on a changed replay is committed as blocking quarantine
rather than lost. Invalid modes, forged grants, arbitrary clients, and remote
targets are refused. Evidence: the named public-seam tests in `docs/DIFF.md`,
with 30 migrations applied and drift check exit 0. The addon integration command
is a CI step with an env-allowlisted shell and a two-test concurrency cap; it has
passed locally under the pinned canary (current counts in `docs/DIFF.md`).
PR #31 later passed CI at `2e76ca2`; CI for the child tracer remains unobserved.

Bootstrap checks container identity before the first write: `createMigrationFixture`
starts the pinned PG19 container with a per-run label and nonce, requires a full
64-character Docker id, and matches that live container id and run label with
`inspectOwnership` before database creation or Prisma deploy. The container has
no network or published port. A Unix socket is mounted under a newly owned
directory whose parent is owner-only; host clients use that path, while database
creation and Prisma deploy/diff run inside the verified container. The project
and the caller's Bun executable are mounted read-only with
`bind-recursive=readonly,bind-propagation=rprivate`; Docker refuses unsupported
kernels rather than silently allowing nested host writes. A failed bootstrap
inspection leaves the container untouched; removal requires fresh ownership
proof. `packages/pkg-db/tests/migration-fixture-bootstrap.test.ts` and
`packages/pkg-db/tests/migration-unowned-socket.test.ts` exercise the public
fixture entrypoint with fake Docker, a fake TCP endpoint, and changed mount,
network, permission, socket-directory, recursive-mount, and runtime-mount cases.
The comparison fixture verifies its container identity, network isolation, and
recursively read-only runtime mounts before it creates databases or starts
tests. Its seven cases use the public comparison entrypoint inside that
container. Both fixtures stay test-only; no production migration scope is
widened.

An installation-wide advisory lock intentionally limits throughput to one batch
per installation; this is the smallest safe race-free strategy. Late evidence
invalidates only the completed checkpoints whose identity rows claim the
unresolved identity, not every completed batch in a blocked scope.
The original `MigrationUnresolvedReference` retains untyped evidence;
`MigrationTypedEvidence` preserves new exact values and their kinds without
indexing the raw value. Discovery reads both. Typed evidence deduplication is
performed by the concrete operations under the installation lock, not by a
database uniqueness constraint on raw text. `MigrationBlockedScope` keeps the
affected scope blocked for future work. A surviving independent batch checkpoint
never makes the blocked scope or the cutover complete. A finer-grained lock needs
measured need and must preserve the safety invariant; issue #30 tracks it and
none exists.

The tracer's migration-key B-tree indexes cover only keys within the byte
threshold in `docs/DIFF.md`. Outside that threshold, the concrete fixture
operations check exact keys under the installation lock. Other writers can
create duplicates and are not approved. A transaction error is a failed run:
do not infer current completion from a surviving earlier checkpoint.
The `ReadCommitted` transaction has a 30-second limit. Identity and evidence
lookups scan the installation for exact comparisons, so memory and throughput
on large installations remain unmeasured. See the tested batch sizes in
`docs/DIFF.md`; this is not a production importer.

There is no public or general fixture handoff and no recovery from a parent or
database-executor crash. A test-owned IPC harness demonstrates one narrow case:
a static child sends source/batch data (bigint ids as decimal strings), the
grant-owning parent constructs the target and is the sole database executor, the
test kills the child after the parent commits and before its reply, and a
restarted child replays the batch. The named test compares mapped plan ids and
asserts no duplicate mappings or checkpoints; it does not assert row ids.
A child without the authority is refused while the fixture is live, and
loss of the parent grant refuses work. Parent/database-executor interruption
remains unproven and blocked.

As recorded for this slice on 29 Nov 2026, the local default `bun` was stable
1.4.4 and an isolated canary 1.4.6-canary.1+e3bbc3fc3 was used successfully for
`bun fmt`, root `bun lint`, `bun run lint:boundaries`, `bun run check`, and the
red/green regression. This is dated slice evidence, not a claim about future
environments. Other-domain atomicity, a production importer, and real cutover
remain blocked; M1 is incomplete.

## Analytic-account execution evidence (M2 partial)

The account tracer reuses the owned-fixture preflight, opaque grant,
installation-wide lock, version and replay-hash checks, transaction-scoped
rollback, and quarantine blocking. Additive migration
`20261129010000_analytic_account_identity` deploys on a newly created PG19
fixture; all 30 prior migrations stay byte-identical to base `8269582`. A fresh
deploy reported 31 applied migrations and drift status 0 (`No difference
detected`). No real target, baseline reset, production importer, or cutover was
used. Accepted PLAN and ACCOUNT requests are plain-data objects with own data
descriptors, explicit own required fields, and supported primitive values;
proxies are rejected with `types.isProxy` before any reflective operation, and
accessor-backed fields, inherited required values, and unsupported own keys
(including symbols and non-enumerable keys) are rejected before a mapping or
completion checkpoint. The concrete pkg-db operations take one frozen snapshot
before the first `await` and use it for validation, versions, hashing,
dependencies, quarantine and writes, so later caller mutation cannot mix values;
no snapshot utility is exported publicly. Runtime mode remains a preflight
policy check: unsupported modes are refused at the snapshot boundary with a
static `MigrationPreflightError` before any grant lookup, and explicit
`real-cutover` reaches the same refusal; no mode value is echoed. Diagnostics are static: no
caller-controlled field name, model value, or source value is echoed. A real
concurrent PLAN/ACCOUNT race under the installation lock was observed once, with
order-agnostic assertions, while deterministic tests cover both lock orders;
exhaustive interleaving is not claimed. Evidence and exact
test counts are in `docs/DIFF.md`; M2 is partial.

## Analytic-plan child execution evidence (M2 partial)

The child tracer reuses owned-fixture preflight, the installation lock,
snapshot, version and replay checks, and atomic batch rollback. It links parent
and child source identities to the child checkpoint. Missing or unsupported
parents preserve child-side evidence; later parent quarantine invalidates
dependent child checkpoints. The tests cover both orders and one simultaneous
race; they do not prove all interleavings. No production importer, executor-crash
recovery, real target, or cutover is added. See `docs/DIFF.md` for the migration,
named tests, and exact evidence.

Inputs containing a zero byte or unpaired surrogate fail before database
writes. This refusal preserves the untouched source and prevents an invalid
string from becoming a replaced canonical identity or checkpoint; diagnostics
do not echo the value. See the text-input sweep in `docs/DIFF.md`.

## Isolated schema runner evidence (29 Nov 2026; guard follow-up 30 Nov 2026)

`packages/pkg-db/scripts/isolated-schema-gate.sh` replaces the retired local
host-TCP gate. It owns a fresh PG19 container, verifies the local default Docker
context, full container id, run label, `none` network, empty port bindings, and
recursive read-only runtime mounts before `createdb`, migration deploy, or suite
writes. It requires an exact 36-migration deploy and a complete 36-row Prisma ledger before the drift
check, then runs deploy, diff, and the exact 50 ordinary schema suites inside
that container. `packages/pkg-db/tests/test-database.ts` accepts the generated
URL only with a proof bound to the full container id, password, and port, and
only from root running `/fixture-bun` with the matching container hostname,
PostgreSQL PID 1, and `POSTGRES_PASSWORD`. The runner invokes the real guard
before `createdb`; matching strings on the host fail before client creation. The
two self-owning suites run separately in CI.
`packages/pkg-db/tests/schema-gate.test.ts` holds fake-Docker regressions for
temp ownership, default context, changed id or label, network, published ports,
recursive mounts, mount state, migration count, ledger completeness, test
inventory, guard-before-write ordering, and CI wiring.

This boundary trusts the current OS user and local Docker administrator. It
refuses ordinary host invocation but does not resist a malicious same-user actor
or Docker administrator who can reproduce the runtime context. A trusted
administrator can still change the container after inspection and before use.
Missing runtime facts, changed ownership or isolation, writable or shared
mounts, and unsupported recursive propagation fail closed.

Under pinned Bun `1.4.6-canary.1+618c2546e`, installed by
`.github/scripts/install-pinned-bun.sh` in both CI workflows, the runner reported
34 migrations, `APPLIED_MIGRATIONS 34`, drift 0, and 154 pass / 0 fail in 50
files; the separate suites reported 7 pass / 0 fail; the guard and runner
regressions reported 15 pass / 0 fail and 9 pass / 0 fail. The combined
schema guard, runner, and fixture regressions reported 47 pass / 0 fail. The
runner removes its owned scratch directory on success and failure. A fresh
runner-like install verified first-party asset `806649343`, both SHA-256 digests,
and the full `bun` and `bunx --revision`; seven pinned-installer and workflow
regressions passed 7 / 0. The pin literals are readonly and cannot be replaced by
ambient `PINNED_BUN_*` values. The installer creates the `bunx` and `bunpm`
symlinks required by the CI scripts, and the `ci.yml` path filter includes
`.github/scripts/**` so installer-only changes select the gates job. CI was
updated but not observed.

The direct-guard follow-up used the same pinned revision from a pre-existing
binary with the pinned SHA-256 because the asset endpoint returned 404. Its host
regression was red at 13 pass / 1 fail before the fix and the final focused guard
and runner regressions passed 27 / 27. The real owned runner applied 35
migrations, reported drift 0, and passed 154 / 154 tests in 50 files; all 35
baseline migration files stayed byte-identical to `bb3c6d6`. No unowned database
or GitHub Actions run was used.
These are synthetic fixtures only. A real write still needs the separately
approved cutover preflight and a fresh approved target; no cutover is approved.

## Canary CI runtime switch (30 Nov 2026)

Both CI workflows now use the SHA-pinned
`oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2` action with
`bun-version: canary`. The retired first-party installer is removed with its
now-false tests, and a fail-closed CI/runner regression covers both workflows.
The user overrode mandatory team `github-actions` rule #1's
`bun-version-file: package.json` requirement for this change; no rule patch,
approval, or team rule change exists. The old asset `806649343` returned HTTP
404; the current canary asset `810423529` was independently verified at zip
SHA-256 `7d037c686ae2a7c02c29dc196d36a5f50d9be4b4064687d8b48bf95edb138b3d`,
binary SHA-256 `6707122743ff51ffb2afa1ae9d1afafa594d90029ccee1cc5a6f1a4bb4e91d58`,
`bun --version` 1.4.6, and `bun --revision`
`1.4.6-canary.1+1099a5e1a`. That revision is newer and different from the
earlier `1.4.6-canary.1+618c2546e`; parity is not assumed and all gates were
rerun on the new binary.

The channel is floating: a future upstream release changes the CI runtime
without this repository's approval, so exact reproducibility is intentionally
traded for channel availability, with no immutable-pin claim. On the new
revision, format, lint, boundaries, typecheck, 46 / 0 CI guards, 139 / 0 pkg-db
unit tests, the 36-migration drift-0 50-suite isolated runner, the two owned
suites, partner 24 / 0, currency 44 / 0, analytic 161 / 0, and `git diff
--check` all passed in clean runner-like environments using newly owned,
network-isolated PG19 fixtures with no published host port. The 35 earlier
migration SQL files stayed byte-identical to base `bb3c6d6`. Actual GitHub
Actions execution with the canary input has not been observed. Exact commands,
the rule conflict, and limits are in `docs/DIFF.md`.

## CI trusted temp root follow-up (30 Nov 2026)

PR #31 run `46339360025`, job `141587163173`, failed at `Isolated schema gate`
with `Refusing an untrusted temporary directory.` The workflow used
`TMPDIR="${RUNNER_TEMP:-/tmp}"`; runner-8 supplied
`/home/xiro/github-runners/runner-8/_work/_temp`, whose `_work` parent was mode
`0775`, uid `1000`, group-writable, and non-sticky. The existing temp guard
correctly refused that parent. Bun canary `1.4.6-canary.1+1099a5e1a` was already
installed; this was not a Bun setup failure.

The gates job now creates `/tmp/odoo-ci-tmp` mode `0700` and all five isolated
`env -i` steps use it instead of `RUNNER_TEMP`. The ownership guard, 36-migration
runner, 50 ordinary suites, two owned suites, no published port, recursive
read-only mounts, ownership rechecks, setup-bun canary pin, and timeouts are
unchanged. `packages/pkg-db/tests/ci-temp.test.ts` executes every isolated
workflow step under a fake mode-`0775` non-sticky runner parent and was red at
6 fail before the workflow fix, then green at 28 / 0 with the related guards.
The schema-runner negative case still refuses a private temp below a
group-writable non-sticky parent before Docker runs. Under the verified canary
and the new private TMPDIR, the focused guards passed 53 / 0, pkg-db unit tests
146 / 0, the 36-migration drift-0 runner 154 / 0 in 50 suites, the two owned
suites 7 / 0, partner 24 / 0, currency 44 / 0, analytic 161 / 0, and format,
lint, boundaries, typecheck, diff check, 35-file SQL immutability, and the
no-new-marker check all passed. CI has not been rerun green. Exact commands,
evidence, and limits are in `docs/DIFF.md`.

## Stop lines

Stop the slice when a needed script cannot be opened, a synthetic preflight
cannot identify or own its target, equivalence is assumed instead of tested, a
checkpoint is not atomic with its mapping or claims a blocked item complete, or a
changed input would resume without verification. An unmet cutover gate or a live
integration without an adapter blocks the affected real cutover, not synthetic
development; record it as blocked for that cutover and continue safe synthetic
work.
