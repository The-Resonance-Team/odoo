# Stable rewrite database

The stable rewrite database is a separate PostgreSQL 19 instance for preserving
and inspecting the rewrite migration history. It is not the existing Odoo
database and contains no imported Odoo data. A separate Odoo 20 reference
profile is required for comparisons.

## Local instance

The local instance created for this work uses:

- Container: `odoo-rewrite-stable`
- Database: `odoo_rewrite_stable`
- Address: `127.0.0.1:55432`
- Named volume: `odoo-rewrite-stable-pg19-data`
- Credentials: `~/.config/odoo-rewrite/stable.env`, readable only by its owner

`docker-compose.stable.yml` overrides the normal Compose service so this
instance does not reuse the existing rewrite container, volume or port. Start
or inspect it from the repository root:

```sh
docker compose --project-name odoo-rewrite-stable \
  --env-file "$HOME/.config/odoo-rewrite/stable.env" \
  -f docker-compose.yml -f docker-compose.stable.yml up --detach --wait postgres
docker compose --project-name odoo-rewrite-stable \
  --env-file "$HOME/.config/odoo-rewrite/stable.env" \
  -f docker-compose.yml -f docker-compose.stable.yml ps
```

The credential file supplies `OD_STABLE_DB_USER` and
`OD_STABLE_DB_PASSWORD`. Do not print, copy into Git, or include their values
in comparison reports. The endpoint is bound to localhost, not all interfaces.

## Migration history and safety

At commit `e9f07de`, the database contained all 29 rewrite migrations. Their
stored Prisma checksums matched the corresponding files, and Prisma reported no
schema difference. Treat applied migration files as immutable: do not edit,
squash or replace them without a migration and recovery plan.

Use this database only for the explicitly intended stable workflow. Automated
tests, oracle captures, Prisma shadow databases and reset operations must use
separate disposable databases. Do not run `prisma migrate reset`,
`docker compose down --volumes`, `docker volume rm`, or equivalent destructive
commands against the stable instance. Applying later migrations requires an
explicit review and an appropriate backup and rollback plan.

A named volume survives container recreation; it is **not a backup**. No backup,
restore drill, high-availability setup or production readiness is established.
