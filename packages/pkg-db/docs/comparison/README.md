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

The result is limited to that source commit, addon profile and migration state. It does not establish Odoo behavior or performance parity; the summarized comparison above is the durable record.

## Evidence and limits

Every mapping cites a committed source map in the "Mapping evidence" section below. Only the documented identity column
of an evidenced mapping may be described as a generated BigInt ID; any other
integer-to-bigint column is reported as an unknown identity translation.
Generated BigInt IDs, Odoo inherited tables, intentional renames and partial
addon profiles remain caveats, never parity. A missing table may mean an
uninstalled addon or incomplete profile, not an intentional removal.

The catalog reader does not read SQL views' contents, domain values, trigger
bodies, row counts, or query plans. Server versions may differ; that alone is
not a finding. No performance experiment is proposed without a workload and
measurements; see the "Comparison ledger slice" section below for the ledger
entries this module can and cannot establish.

## Mapping evidence

Unless noted otherwise, line references point to committed files at commit
`e9f07de8cd1012c0218c4e59e157dffb78e7efc8`. A mapping means the rewrite has
documented storage for a source concept. It does **not** mean equal physical
tables, import support, or behavior parity. All twelve mappings apply only to
the `public` schema, the schema measured by the reference profile
(`packages/pkg-db/docs/odoo-reference-core.md:46`). Same-named relations in
`archive` or any other schema stay `unknown`.

| Odoo table (`public`) | Rewrite table (`public`) | Evidence                                                               | Evidenced identity column | Recorded difference                    |
| --------------------- | ------------------------ | ---------------------------------------------------------------------- | ------------------------- | -------------------------------------- |
| `res_company`         | `Company`                | `packages/pkg-db/docs/schema-foundation-map.md:13`                     | `id`                      | generated BigInt ID                    |
| `res_partner`         | `Partner`                | `packages/pkg-db/docs/schema-foundation-map.md:14`                     | `id`                      | generated BigInt ID                    |
| `res_users`           | `User`                   | `packages/pkg-db/docs/schema-foundation-map.md:18`, `docs/diff/modern-schema-rewrite.md#sql-naming-and-country-code-check` | `id`                      | BigInt ID, `default_company_id` naming |
| `res_groups`          | `Role`                   | `packages/pkg-db/docs/schema-foundation-map.md:20`                     | `id`                      | generated BigInt ID                    |
| `res_country`         | `Country`                | `packages/pkg-db/docs/schema-foundation-map.md:23`                     | `id`                      | generated BigInt ID                    |
| `uom_uom`             | `UnitOfMeasure`          | `packages/pkg-db/docs/schema-uom-map.md:14`                            | `id`                      | generated BigInt ID                    |
| `product_template`    | `ProductTemplate`        | `packages/pkg-db/docs/schema-product-map.md:31`                        | `id`                      | generated BigInt ID                    |
| `product_product`     | `ProductVariant`         | `packages/pkg-db/docs/schema-product-map.md:18-22,32`                  | `id`                      | BigInt ID, inheritance facet           |
| `utm_campaign`        | `UtmCampaign`            | `packages/pkg-db/docs/schema-utm-map.md:33`                            | `id`                      | generated BigInt ID                    |
| `utm_tag_rel`         | `UtmTagRel`              | `packages/pkg-db/docs/schema-utm-map.md:38,58-68`                      | none (composite key)      | intentional semantic column rename     |
| `stock_location`      | `StockLocation`          | `packages/pkg-db/docs/schema-stock-map.md:44`                          | `id`                      | generated BigInt ID                    |
| `ir_actions`          | `Action`                 | `packages/pkg-db/docs/schema-actions-map.md` (updated in this change)  | `id`                      | BigInt ID, inheritance facet           |

Identity-column evidence: `docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core` and
`packages/pkg-db/docs/schema-foundation-map.md:9` state that target record IDs
are generated 64-bit values and legacy integer IDs are not copied. That claim
is emitted only when the documented identity column itself widens from
`integer` to `bigint`. An arbitrary `integer` to `bigint` change on another
column is labelled an unknown identity translation, with no BigInt-ID evidence
attached.

## Global caveats

- Intentional naming: `docs/diff/modern-schema-rewrite.md#sql-naming-and-country-code-check` and
  `schema-utm-map.md:58-68`. SQL column names and semantic join names differ by
  design; a physical column diff here is expected, not a defect or parity proof.
- Inheritance: `schema-actions-map.md:3-8` and
  `schema-product-map.md:18-22`. Odoo parent/child tables become one canonical
  identity with facets; table-for-table equality is not the target.
- Partial profiles: `odoo-reference-core.md:3`,
  `community-schema-scope.md:1-4`, `schema-utm-map.md:19-22`. Absence in a
  profile is not evidence that an addon or field was removed.
- Behavior: `packages/pkg-db/docs/README.md:3-5` and `docs/diff/foundation-storage.md`. A
  matching catalog shape proves nothing about import, access rules, computed
  values, or addon behavior.

Mappings not listed here remain `unknown`; the module never infers a mapping
from similar names, including when both catalogs contain the same unrecognized
relation name. Such a pair stays two separate one-sided `unknown` entries. The
reference profile prepared by another worker may install a different addon set,
so `unknown` is the expected default for most tables in a full Odoo profile.

## Comparison ledger slice

The project-wide compatibility index is [`docs/diff/INDEX.md`](../../../../docs/diff/INDEX.md).
This table records the comparison module's evidence and limits. References to
line numbers in pre-existing source maps refer to base commit `e9f07de`.

| Area                  | Odoo 20                                                                            | Rewrite / comparison behavior                                                                                                                                                                                              | Status                                                 | Evidence                                                                            |
| --------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Record IDs            | Standard record ID is `int4`.                                                      | Generated `BigInt`; the evidenced identity column difference is reported. Other integer-to-bigint columns are unknown identity translations, never claimed as legacy ID copies.                                            | Verified from existing maps; parity not claimed.       | `docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-base-core-migration-20261128390000_modern_base_core`, `schema-foundation-map.md:9`                                    |
| Physical names        | `res_users.company_id`, `res_partner.vat`, `utm_tag_rel` named columns.            | `default_company_id`, `tax_identifier`, semantic UTM join columns. Comparison labels these `intentional-naming`.                                                                                                           | Verified and intentional.                              | `docs/diff/modern-schema-rewrite.md#sql-naming-and-country-code-check`, `schema-utm-map.md:58-68`                                       |
| Inheritance           | `ir.actions.actions` and `product.template` parent tables with inherited children. | Canonical identity with facets; table shape differs by design.                                                                                                                                                             | Verified and intentional.                              | `schema-actions-map.md:3-8`, `schema-product-map.md:18-22`                          |
| Addon profiles        | Addons can be installed at runtime; a profile has a specific installed set.        | Static Prisma schema and partial reference profiles. Missing tables stay `unknown` or `absent`, never "removed".                                                                                                           | Verified limitation.                                   | `odoo-reference-core.md:3`, `community-schema-scope.md:1-4`                         |
| Relation identity     | Odoo installs models in the database schema in use.                                | Comparison keys relations by `schema.name`; the twelve mappings apply only to `public`, and `archive.res_partner` stays `unknown`.                                                                                         | Verified in synthetic fixtures.                        | `odoo-reference-core.md:46`, the mapping-evidence section in this file  |
| Physical completeness | A catalog has defaults, indexes, checks, triggers, RLS, grants and more.           | Only table/view kind, column name/type/nullability and constraint definitions are compared. Equal compared properties yield `physical: unknown`, never `same`; unexamined properties are listed in the report and summary. | Verified limitation.                                   | this file, `comparison/tests/regressions.test.ts` |
| Constraint identity   | Foreign keys reference specific source tables.                                     | Constraint definitions (including referenced tables) are compared; constraint names are not, because renames are approved. Equal counts with different targets are `differs`.                                              | Verified in synthetic fixtures.                        | this file, `comparison/tests/regressions.test.ts`                 |
| Baseline endpoint     | The coordinator owns a persistent rewrite database at `127.0.0.1:55432`.           | Only the exact rewrite target `127.0.0.1:55432/odoo_rewrite_stable` with `--allow-stable-baseline` is accepted; it is logged in provenance and still read-only. A URL alone never proves ownership.                        | Verified guard; no connection made in tests.           | this file, `comparison/tests/regressions.test.ts` |
| Catalog client        | A client may rely on ambient `PG*` settings for missing fields.                    | Native `Bun.SQL` with explicit options and a reserved read-only connection; hostile ambient PG variables are ignored in fixture tests.                                                                                     | Verified on disposable fixtures; no stable connection. | this file, `comparison/tests/fixture.test.ts`                     |
| Host resolution       | A deployment may use DNS names for its database host.                              | Only explicit numeric loopback addresses are accepted; DNS aliases and `--allow-remote` fail closed. Remote support needs a separately reviewed design.                                                                    | Verified guard; remote support deferred.               | this file, `comparison/tests/regressions.test.ts`                 |
| Session safety        | A database client may expose arbitrary SQL to callers.                             | The catalog session accepts only six statement ids and rejects any other string before `unsafe()`; no unrestricted session is exported.                                                                                    | Verified on disposable fixtures.                       | this file, `comparison/tests/fixture.test.ts`                     |
| Factory guard         | A structurally constructed target could bypass URL parsing.                        | The exported factory revalidates every target with the shared fail-closed rules before any connection, including role, explicit baseline opt-in and its own options.                                                       | Verified with synthetic targets; no connection.        | `comparison/tests/factory-guard.test.ts`, this file               |
| Unknown pairing       | Two unrelated models can share a table name in different databases.                | Same-named relations without evidenced mappings remain two one-sided `unknown` entries; equal names never infer a mapping.                                                                                                 | Verified in synthetic fixtures.                        | `comparison/tests/regressions.test.ts`                                              |
| Fixture ownership     | A shared container could be mistaken for a test fixture.                           | Fixtures capture the full container id and an unpredictable run label, verify both before removal, stop on readiness failure, and give child processes an explicit env allowlist.                                          | Verified in disposable fixtures.                       | `comparison/tests/fixture-ownership.test.ts`, `comparison/tests/fixture.test.ts`    |
| Docker children       | Every spawned process can inherit unrelated tokens by default.                     | All Docker helpers pass a minimal `PATH`/`HOME` allowlist; the helpers are exercised with an injected stub child.                                                                                                          | Verified with stubbed children.                        | `comparison/tests/fixture-server.test.ts`, this file              |
| Performance           | Indexes, plans and workloads may differ.                                           | Module reports catalog metadata only; no workload or timing input, so no experiment or optimization is proposed.                                                                                                           | Not evaluated.                                         | this module                                 |
| Behavior              | ORM computes, validates, authorizes and imports.                                   | Stored values are inert; `parity.status` is always `not-established`.                                                                                                                                                      | Not established.                                       | `packages/pkg-db/docs/README.md:3-5`, `docs/diff/foundation-storage.md`                             |
