# Database

Terms for identifying Odoo records and their references in the rewrite.

## Language

**Source record**:
A record in the Odoo installation from which data may be imported.

**Legacy identity**:
The identity of a source record, consisting of its Odoo model and record ID.

**Canonical identity**:
The single identity used for the same entity across the rewrite's addons.

**Unresolved reference**:
A source reference whose intended canonical identity has not been established
unambiguously.

**Identity column**:
A `bigint` `id` declared `GENERATED ALWAYS AS IDENTITY`. The database rejects an
explicit `id` unless the insert says `OVERRIDING SYSTEM VALUE`. The Prisma
schema still declares `@default(autoincrement())`.

**timestamptz**:
`timestamp with time zone`, stored as an instant. Odoo stores naive UTC, so
migrations read existing values as UTC.

**Closed selection**:
A selection column whose value set no addon extends with `selection_add`. It
gets a `CHECK (col IN (...))` constraint.

**Open selection**:
A selection column that an addon may extend, or that is open by decision (for
example `state` and `priority`). It stays a plain string with no `CHECK`.

**Core table**:
A table defined by the base schema rather than by an addon.

**Sidecar table**:
A table owned by an addon that adds fields to one record of a core table, with at
most one sidecar row per core row.

**Addon tier**:
A declared integer rank of an addon. An addon's tier is higher than the tier of
every addon it depends on, and it sets the order in which addon schema changes
apply.
