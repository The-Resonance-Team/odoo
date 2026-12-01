# One database per tenant; multi-company stays inside a tenant

A tenant is one customer deployment with its own PostgreSQL database. Companies
inside a tenant remain `company_id` rows in shared tables, as in Odoo. Tables
carry no `tenant_id` column, and no row-level security policy separates tenants.

## Considered options

- **Database per tenant (selected):** strong isolation, keys stay identity-only,
  and it mirrors Odoo's one-database-per-customer practice (not re-verified in
  source). An empty database with about 1,000 tables is about 80 MB.
- **Schema per tenant:** 2.9 s and 68 MB per tenant in the experiment, and
  `pg_dump` failed at 40 tenants under default lock settings.
- **Shared tables with `tenant_id` and explicit predicates:** cheapest at
  runtime, but one missing predicate leaks data and `tenant_id` enters every key
  and index.
- **Shared tables with row-level security:** database-enforced isolation, but
  about one third lower throughput on the measured query, plus a non-owner role
  and a session setting per request. Pooler interaction was not tested.

## Consequences

Every migration runs once per tenant database, so a migration loop and
per-tenant connection pools are required. This is not designed yet. A tenant's
addon set is fixed by the build (ADR 0006), so a different addon set per tenant
means a different build. A shared-cluster SaaS model with `tenant_id` or RLS
would be a new decision and a schema-wide change, because tenant keys would
enter every table. Evidence: the design exploration, section 4.8 and section 7e
(design exploration, local workflow notes, not committed).

## DIFF.md entries

- [Tenancy](../DIFF.md#tenancy-adr-0007)
