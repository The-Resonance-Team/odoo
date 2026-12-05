# Compile community addons into a static schema

Compile addons into one Prisma project and migration history, with addon-owned model folders and tiered migrations. Use sidecar tables for addon fields on core records by default, keeping core-semantic constraints with the core model. Reserve JSONB for sparse or user-defined data; each such field must validate an object, index only queried keys, and appear in a typed registry. This avoids runtime DDL and keeps extension ownership visible, at the cost of joins and a fixed addon set per build. Tier/dependency constraints are checked by `packages/pkg-db/tests/addon-tiers.test.ts`; runtime installation and third-party schema assembly remain outside this decision. The JSONB safeguards are target requirements, not a claim that every model has them today.

## Considered options

- **Compiled addon folders and sidecars (selected):** explicit ownership and a static schema drift gate.
- **One expanding core schema:** simple queries, but addon columns accumulate on shared tables.
- **Runtime DDL or one schema per addon:** closer to Odoo's install model, but incompatible with a single generated client and controlled migrations.
- **JSONB for every extension:** avoids DDL but loses typed fields and ordinary foreign keys.

## Consequences

Removing an addon folder does not remove its database objects; removal needs an explicit migration. Sidecars add joins, and database-specific CHECKs and indexes need catalog-level tests where Prisma drift cannot see them. Addon-owned schema files assembled outside `pkg-db` are not adopted; reconsider that boundary only for a concrete external addon.

## Compatibility ledger

See [the addon design entry](../diff/db-design.md#addon-set-as-schema-adr-0006).
