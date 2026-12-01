# Safe schema comparison

This module compares catalog metadata from two **separate, explicitly supplied**
PostgreSQL databases: an Odoo reference profile and the Prisma rewrite. It is a
structural triage aid, not a migration plan, data diff, behavioral oracle, or
parity certificate.

## Safety contract

- Two explicit targets are required: `ODOO_REFERENCE_DATABASE_URL` and
  `REWRITE_DATABASE_URL`. No `PG*` fallback, default host, default database, or
  implicit reuse of one target for the other role. Both URLs must include an
  explicit user **and password**; ambient `PGUSER`, `PGPASSWORD`, `PGHOST`, and
  `PGDATABASE` never fill a gap. Malformed database encoding becomes a
  `ComparisonConfigError` with no raw URL or credential in its text.
- Only explicit numeric local loopback addresses are accepted (`127.0.0.1` or
  `::1`). DNS hostnames such as `localhost` and `localhost.localdomain` are
  rejected, even when they resolve to loopback. `--allow-remote` is rejected
  outright, not silently ignored: no remote source target has been identified,
  and a future remote target needs a separately reviewed, fail-closed design.
- Loopback ports 5432 and 55439 are always refused; port 55432 is refused except
  for the exact rewrite target `127.0.0.1:55432/odoo_rewrite_stable` with
  `--allow-stable-baseline`. That exact target is never accepted as an Odoo
  reference and is never a default. The opt-in records coordinator
  authorization, not proof of ownership.
- `readCatalog` opens `BEGIN TRANSACTION READ ONLY ISOLATION LEVEL REPEATABLE
READ`, runs only the four fixed catalog queries, and ends with `ROLLBACK`.
  Provenance records the opt-in per target.
- The catalog session accepts only six statement ids (`begin`, `version`,
  `tables`, `columns`, `constraints`, `rollback`). Any other string is rejected
  before reaching the native SQL client, so callers cannot query or write
  business tables through the exported seam. Reports and errors contain no
  user, password, URL, or row values. Tests use fresh synthetic Docker
  fixtures only; no existing Odoo database or persistent container is touched.

## Interface

Package entrypoint: `@odoo/pkg-db/comparison`
(`packages/pkg-db/src/comparison.ts`). Tests use this entrypoint rather than
importing private comparison implementation files.

```ts
const targets = parseTargets({ reference, rewrite });
const report = compareSchemas({
  reference: await readCatalog(
    createCatalogSessionFactory(),
    targets.reference,
  ),
  rewrite: await readCatalog(createCatalogSessionFactory(), targets.rewrite),
  targets,
});
report.summary; // short human text, no secrets
```

`targetsFromEnv(env?, options?)` reads the two environment variables and the
same options. `describeTarget()` yields only role, host, port and database;
`redactSecrets()` scrubs known credential values from diagnostics. The session
ids, transaction helper and mapping tables are private implementation.

### Bun-first client assessment (team rule 15)

The catalog client uses native `Bun.SQL`, not a new dependency. Context7 and the
official Bun SQL docs were checked first: `new SQL({ hostname, port, database,
username, password })` takes explicit fields, `sql.reserve()` pins a dedicated
connection, and `sql.begin("read only", …)` starts a read-only transaction. A
disposable PostgreSQL 19 fixture verified all four guarantees: explicit options
selected the intended database/user despite hostile PG variables; both the
documented `begin("read only", …)` form and a manual `BEGIN TRANSACTION READ
ONLY ISOLATION LEVEL REPEATABLE READ` on a reserved connection refused `CREATE
TABLE` with "cannot execute … in a read-only transaction". The implementation
keeps the explicit `BEGIN`/`ROLLBACK` seam, maps statement ids to fixed strings,
accepts only own keys of that allowlist, and lets no values or arbitrary text
reach `unsafe()`. The native client is closed if `reserve()` rejects and also
when releasing the reserved connection fails. An independent fixture test still
proves PostgreSQL refuses a write in a read-only transaction. No connection to
port 55432 was made during this assessment.

`createCatalogSessionFactory(options?)` revalidates every target through the
same `validateTarget` function used by `parseTargets`, **before** creating a SQL
client or reserving a connection. A manually constructed target with a remote
host, a reserved port, the baseline in the reference role, or a missing baseline
opt-in is rejected. The factory's own `allowRemote` option fails closed, and the
baseline opt-in must be passed to the factory explicitly (the CLI does so from
`--allow-stable-baseline`). A URL or a `baselineOptIn` field alone is not an
ownership proof.

### Fixture and child-process discipline

Fixture tests capture the full 64-character id returned by `docker run`, bind an
unpredictable `odoo.comparison.run` label, and verify both against `docker
inspect` before any removal. A readiness failure stops before seeding. Every
Docker child (`info`, `run`, `port`, `exec` readiness, `inspect`, `rm`) receives
the same minimal environment allowlist; the helpers are tested with an injected
stub child. Child CLI processes get an explicit environment allowlist (`PATH`,
`HOME`, and the two target URLs); no ambient credential or sentinel value is
forwarded.

The JSON report has `reportVersion`, `parity`, `provenance` (including
`catalogClient: "bun-sql"` and per-target `baselineOptIn`), `servers`, `objects`,
`concepts`, `unexaminedProperties`, `caveats`, `performance` and `summary`.
Concepts are `mapped` or `unknown`; mapped `physical` values are `differs`,
`absent` or `unknown` — never `same`. `unknown` means no difference was found in
the **compared** properties while defaults, indexes, checks, triggers, rules,
RLS policies, constraint names, comments, ownership, grants, partitioning and
extension membership remain unexamined. Relation identities are
schema-qualified; the twelve mappings apply only to `public`. Same-named
relations in another schema, or unrecognized relations present on both sides,
remain separate one-sided `unknown` entries: a matching name never infers a
mapping. `unmappedReferenceRelations` and `unmappedRewriteRelations` list
unmapped relations, not necessarily physically absent names. Identifiers that
contain dots or quotes are quoted to keep relation identities unambiguous.
Table/view kind, column names/types/nullability and constraint
definitions are compared. `parity.status` is always `not-established` and
`performance.experiments` stays empty until a workload and measurements exist.

## CLI

```sh
# Supply both target URLs privately in the environment first.
bun packages/pkg-db/comparison/cli.ts --format=text
# Append --allow-stable-baseline only for the explicitly reviewed rewrite target.
```

`--allow-remote` fails closed with a sanitized error. The CLI writes JSON to
stdout by default, or a human-readable summary with `--format=text`. Errors are
short and redacted; the CLI never writes into the repository.

## Scoped local verification

At `2026-11-28T17:48:19.591Z`, an isolated synthetic Odoo 20 `stock` profile
(43 installed addons, PostgreSQL 17.12) was compared with the separate rewrite
baseline (PostgreSQL 19.0). The catalog query returned 367 reference relations
and 132 rewrite relations. Of the twelve documented mappings, ten had compared
physical differences and two were absent on at least one side; 477 other
relations remained unknown. The two absent mappings were `utm_campaign` and
`utm_tag_rel`; this stock profile did not install `utm`.

The result is limited to that source commit, addon profile and migration state.
It does not establish Odoo behavior or performance parity. The detailed report
is retained locally, not committed.

## Evidence and limits

Every mapping cites a committed source map; see
[MAPPING-EVIDENCE.md](MAPPING-EVIDENCE.md). Only the documented identity column
of an evidenced mapping may be described as a generated BigInt ID; any other
integer-to-bigint column is reported as an unknown identity translation.
Generated BigInt IDs, Odoo inherited tables, intentional renames and partial
addon profiles remain caveats, never parity. A missing table may mean an
uninstalled addon or incomplete profile, not an intentional removal.

The catalog reader does not read SQL views' contents, domain values, trigger
bodies, row counts, or query plans. Server versions may differ; that alone is
not a finding. No performance experiment is proposed without a workload and
measurements; see [comparison-diff.md](comparison-diff.md) for the ledger
entries this module can and cannot establish.
