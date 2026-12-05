# Use one database per tenant

Give each tenant its own PostgreSQL database; represent companies as rows inside that tenant, as in Odoo. This favors isolation and keeps ordinary record identities tenant-local, while requiring a future per-tenant migration runner and connection management; neither is implemented here.

## Considered options

- **Database per tenant (selected):** a clear isolation boundary.
- **Schema per tenant:** weaker operational isolation and more complex database-wide tooling.
- **Shared tables with tenant predicates or row-level security:** a different shared-cluster design with broader key, query, and pool implications.

## Consequences

Changing to shared tables or row-level security would be a system-wide decision. The tenant database inherits the build's addon set (ADR 0006); tenant-specific addon sets require separate builds unless that decision changes.

## Compatibility ledger

See [tenancy](../diff/db-design.md#tenancy-adr-0007).
