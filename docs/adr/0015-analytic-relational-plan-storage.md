# Fixed relational analytic representation without runtime DDL

**Status:** The selected design is only partly represented in the static schema. Plan, account, and applicability tables exist. Distribution values remain JSON; relational distribution groups and members, import, runtime administration, applicability resolution, and behavioral parity are not implemented.

## Context

Odoo creates plan-specific `account_id` or `x_plan<id>_id` columns at runtime. Those columns are an intentional physical difference from the compiled-addon schema. Analytic distribution is a JSON object keyed by comma-joined analytic account IDs; each key denotes one account combination and its percentage. Odoo applies cleanup, precision rounding, and partial merging. Applicability is resolved by company and business domain. The Odoo source references below describe source behavior, not verified rewrite behavior.

## Decision

- Keep the schema fixed at build time. Plans and accounts are records, not runtime DDL. Consumers that read physical `x_plan<id>_id` columns need an explicit adapter or client change.
- The selected distribution target is relational: one group represents each source combination, and member rows retain the source key and every account. Preserve the exact sourced percentage on the group. Do not split a joint combination into one row per account or silently round values. Whether member order is significant remains unknown.
- Store applicability by plan, company, and business domain, then resolve it for the active company and context, including plans forced by accounts already present. Existing rows in the schema do not implement this resolver.
- Stop any operation that would lose analytic data. Exact reparent and company-change guards require oracle tests before implementation.

## Current schema and implementation status

`packages/pkg-db/prisma/models/analytic/analytic.prisma` stores plan, account, and applicability records. It stores `analytic_distribution` in JSON columns; there are no relational distribution group/member models. The analytic fixture tracer explicitly excludes distribution and applicability. No importer, general plan-administration service, generated-column adapter, or applicability resolver is implemented. Do not treat the selected future representation as a current migration target until its schema and importer are added and reviewed.

## Trade-offs

- **Fixed relational plan, account, applicability, and distribution structures (selected):** avoids runtime DDL and allows plans to be created as data. Joint combinations remain queryable. The distribution group/member portion is not implemented.
- **Fixed named columns for known plans (not selected):** closer to Odoo physical storage, but each new plan needs a migration and a registry. This conflicts with the selected runtime plan-creation direction.
- **One assignment row per analytic account:** simpler storage, but cannot preserve the identity of a joint distribution combination without reconstructing it.
- **Defer analytic slices:** blocks accounting and dependent slices; it is not a representation decision.

## Consequences

New plans are intended to be records, not schema changes. A consumer that expects a physical `x_plan<id>_id` column needs an adapter or tested client migration before cutover. Distribution import and reconstruction remain blocked until group/member storage exists. Unverified behavior stays unknown in the [compatibility ledger](../diff/INDEX.md); this index points to the focused records.

## Sources and evidence

- Odoo source at commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`: `addons/analytic/models/analytic_plan.py:113-116,212-242,244-266,278-284,317-399,445-493`; `analytic_mixin.py:17-19,50-57,188-215,230-253,255-323`; `analytic_account.py:96-103,197-228`.
- Current schema: [`analytic.prisma`](../../packages/pkg-db/prisma/models/analytic/analytic.prisma), [`migration tracer`](../../packages/pkg-db/prisma/models/migration_tracer.prisma), and [analytic storage map](../../packages/pkg-db/docs/schema-accounting-analytic-map.md).
- Related target status: [approved differences](../diff/approved-targets.md) and [S1–S10 ledger](../diff/schema-port-stack-s01-s10.md).
