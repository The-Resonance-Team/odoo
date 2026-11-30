# Canonical action identity with subtype facets

Odoo's `ir.actions.actions` is a PostgreSQL inherited parent of window, URL,
client, server, and report action tables, while Prisma cannot express table
inheritance. The rewrite therefore keeps one generated-BigInt `Action` row and
zero-or-one subtype facet keyed by that same ID, preserving one action identity
without duplicating parent fields or requiring raw-SQL-only parent reads.

## Considered options

- **Canonical action plus subtype facets (selected):** one parent identity and
  separate subtype data. Extensible action types remain possible through
  `Action.type` and future facets.
- **Independent subtype tables with duplicated parent fields:** simpler direct
  Prisma relations but duplicates shared values and loses a single parent
  identity without another union layer.
- **PostgreSQL inherited tables plus raw SQL:** closest physical shape but
  Prisma cannot represent or query the inherited parent as one model.

## Consequences

This is an intentional difference from Odoo's physical table inheritance.
Prisma relations enforce that each facet references an existing canonical action
and cascade facet deletion with the action, but they do not enforce
one-and-only-one matching facet or require every action to have a subtype.
Application/import validation must enforce those invariants for known action
types, and unknown types must remain representable until explicitly closed.

## Legacy identities and import

Odoo's inherited action subtype tables share the parent table's serial default
(`odoo/addons/base/data/base_data.sql`). Standard generated IDs are therefore
expected to be distinct across subtypes. No evidence shows that collisions are
common in normal Odoo generation. Each child table has its own primary key, so
cross-subtype uniqueness is not enforced by the parent. Possible collision cases
include explicit or restored IDs, a direct parent row and child row with the same
ID, corrupt data, or a rewound shared sequence. These are ambiguity cases, not
tested facts about live Odoo data. No importer or collision-generation test is
implemented.

Import is not implemented. A future importer must key physical subtype rows by
`(source model, legacy ID)` and import each row once. A parent-table scan already
includes inherited child rows; it must not create a second action for a child row.
A generic reference to `ir.actions.actions.id` is ambiguous if child IDs collide
and must fail closed instead of silently selecting a subtype. Generated target
IDs are not Odoo IDs.

Stored Python code, domains, contexts, and params are inert. SQL inheritance
query semantics, action execution, view/report behavior, and authorization are
not reproduced by this schema and need separate verified implementation.
