# Hybrid schema generation: hand-written core, generated repeated shapes

The core Prisma schema stays hand-written. A generator may produce only repeated
shapes: mixin column groups, CHECK constraints, index boilerplate and join
tables. Its output must pass the drift gate
(`prisma migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code`).
After one slice has been ported with it, decide whether to widen the generator.

## Considered options

- **Hybrid (selected):** targets the two verified repetition sources (341 mixin
  uses, and CHECK and index SQL kept apart from the model) with a small
  generator.
- **Hand-written only:** Prisma-native and easy to review, but about 508 more
  models by hand, with mixins repeated and CHECKs in two places.
- **Generate everything from TypeScript declarations:** one source for schema,
  CHECKs, indexes and metadata rows, but a large new generator, and the risk of
  rebuilding Odoo's runtime complexity.
- **One-time generation from a live Odoo database, then hand-edit:** a fast,
  exact start, but Odoo-shaped output that conflicts with the consolidation
  decision.

## Consequences

Two styles live in one repo, and a reader must know which files are generated.
Generated files need a marker and a check that regenerating gives no diff. The
generator is not prototyped, so its feasibility is unverified. It adds a build
step to `pkg-db` that must stay inside the package boundary rules in
`packages/README.md`.

## DIFF.md entries

- [Schema generation](../diff/db-design.md#schema-generation-adr-0008)
