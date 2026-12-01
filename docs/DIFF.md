# Differences from Odoo 20

This is the living ledger of known and intended differences between the rewrite and Odoo Server 20. Record new differences when they are found or approved. For each entry, state the Odoo behavior, the rewrite behavior, its status, and the evidence. Do not describe a planned behavior as implemented or an untested behavior as equivalent.

The physical schema and behavior inventory is **not yet complete**. The source manifest classification and remaining base tables are in `packages/pkg-db/docs/community-schema-scope.md`. The original snapshot covers a base installation; the separate profile in `packages/pkg-db/docs/odoo-reference-core.md` covers selected accounting, sales, and stock addons. Neither covers all Community addons or customer customizations. `packages/pkg-db/docs/SCHEMA-INVENTORY.md` describes the original snapshot at capture time; its notes about the rewrite's setup and CI may be stale. The source checkout referred to below is `odoo-old/`, a sibling of this repository.

The historical `schema/snapshots/**` artifacts contain sensitive data and are
not included in the public PR. Claims based only on them stay **reported and
unverified**. Their reproduction path is a fresh isolated Odoo 20 profile on
PostgreSQL 17 with the pinned source commit, followed by read-only catalog
queries and, if needed, introspection into a disposable project. No existing
database or snapshot may be used. See
`packages/pkg-db/docs/evidence/README.md`.

Sanitized metadata captures and synthetic oracle output are published in
`packages/pkg-db/docs/evidence/`. Their checksums and reproduction results are
in that directory. The [contract map](CONTRACT-MAP.md) lists external
boundaries and their current disposition; it does not establish behavioral
parity. Test-pass counts cited in this ledger are reports from earlier workers,
not independently re-run here.

The plan and handoff contract for issue #23 is in
[PHASED-HANDOFF.md](PHASED-HANDOFF.md). The selected fixed analytic
representation is in
[ADR 0003](adr/0003-fixed-analytic-representation.md), with the phased
[analytic and migration plan](ANALYTIC-MIGRATION-PLAN.md). The remaining open
tax decision is in [DECISIONS-PENDING.md](DECISIONS-PENDING.md). None of these
documents implements the behavior it describes.

## Migration and changelog contract

This ledger is also the migration map. Each item keeps four things: an
identifiable difference from Odoo 20, a status, a migration disposition, and an
evidence link. `Implemented or current` records present storage and gaps;
`Approved target differences` records selected behavior; `Scope and open
decisions` and `Compatibility decisions to verify` record what is blocked or
unproven. Planned behavior stays planned. A stored row, passing catalog check,
or successful script is not business parity.

Each migration-relevant feature change adds or updates its entry here (and in
`docs/ANALYTIC-MIGRATION-PLAN.md` when slice status changes) in the same PR. Do
not bulk-remove existing evidence. Client-facing migration instructions live in
the self-contained [migration skill](../skills/migrate-to-new-odoo-era/SKILL.md),
which must not reference repository-internal paths, PRs, or CI history; update
it only when client-facing migration contracts or safety rules change.

## Implemented or current

| Area                   | Odoo 20                                                                                                        | Rewrite                                                                                                                                           | Evidence and status                                                                                                                                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Runtime                | Python server and Odoo ORM.                                                                                    | Bun, NestJS, Prisma, and PostgreSQL; the current API is an infrastructure scaffold.                                                               | `apps/api/`, `packages/pkg-db/`. Business feature parity is not established.                                                                                                                                 |
| Schema layout          | Base records use Odoo tables such as `res_partner` and `res_company`.                                          | The first slice uses named Prisma models and renamed fields in a separate schema.                                                                 | `packages/pkg-db/docs/schema-foundation-map.md` lists mapped and deferred source fields; import and behavioral parity are not implemented.                                                                   |
| Partner classification | Odoo manages partner tags and industries through its ORM.                                                      | The schema stores tags, their hierarchy, memberships, and industries; it does not implement their ORM behavior.                                   | Source: `odoo-old/odoo/addons/base/models/res_partner.py`; see `packages/pkg-db/docs/schema-foundation-map.md`. Defaults, hierarchy maintenance, import, and behavioral parity are not implemented.          |
| Language and countries | Odoo stores language settings and country groups, and uppercases country-group codes in the ORM.               | The schema stores language settings, groups, and memberships; it does not normalize group codes or implement locale behavior.                     | Source: `odoo-old/odoo/addons/base/models/res_lang.py` and `res_country.py`; see `packages/pkg-db/docs/schema-foundation-map.md`. Activation, formatting, import, and behavioral parity are not implemented. |
| Partner bank accounts  | Odoo stores bank accounts and computes sanitized numbers, defaults, and other account details through its ORM. | The schema stores accounts linked to canonical partners, companies, locations, and clearing labels; it does not compute or validate those values. | Source: `odoo-old/odoo/addons/base/models/res_partner_bank.py` and `clearing_label.py`. Sanitization, authorization, payment behavior, import, and behavioral parity are not implemented.                    |
| File storage           | Attachments can use Odoo's filestore or database.                                                              | The API configures a private R2 storage disk. Attachment migration and behavior are not implemented.                                              | `odoo-old/odoo/addons/base/models/ir_attachment.py`; `apps/api/src/storage/storage.config.ts`.                                                                                                               |
| Email                  | Odoo has transactional mail features.                                                                          | The current API writes mail to files for development. Sending email is not yet wired.                                                             | `apps/api/src/mail/mail.config.ts`. This is a current gap, not a decision to remove email from v1.                                                                                                           |
| Authentication         | Odoo has users and authentication providers.                                                                   | The current API has authentication wiring but no credential provider or sign-in route.                                                            | `apps/api/src/app.module.ts`. This is a current gap.                                                                                                                                                         |

### Database client initialization

Odoo uses its Python ORM. The rewrite constructs a Prisma client when its
provider needs one, rather than reading `DATABASE_URL` at module import. Each
caller owns and disconnects its client; a missing or blank URL fails closed.
Evidence: `packages/pkg-db/src/client.ts`,
`packages/pkg-db/src/prisma.service.ts`, and
`packages/pkg-db/tests/client.test.ts`. Status: infrastructure lifecycle
difference; Odoo behavioral parity is not established.

### Reference schema comparison

The comparison tool reads catalog metadata from an explicitly selected Odoo
reference profile and rewrite database. It maps twelve documented concepts
between Odoo's `public` schema and the rewrite; unmapped relations remain
unknown, even when their names match. It compares relation kind, column
name/type/nullability and primary, unique and foreign-key definitions.
Defaults, indexes, checks, triggers and other properties remain unexamined.

Odoo uses standard `int4` record IDs; the rewrite uses generated `BigInt`
identities with legacy resolution still unimplemented. Renamed fields and
inheritance facets are documented physical differences, not parity claims.
Evidence: `packages/pkg-db/comparison/`,
`packages/pkg-db/docs/comparison/MAPPING-EVIDENCE.md`, and the focused
synthetic fixture tests. Status: structural comparison only; import,
authorization, business behavior and performance parity are not established.
One isolated stock-profile comparison is summarized in
`packages/pkg-db/docs/comparison/README.md`.

### Scheduled-action storage

Odoo cron jobs delegate to server actions through a required Many2one with
`ondelete='restrict'`; `ir_cron_ids` is a One2many, and the stored computed
`cron_name` is nullable. The rewrite stores scheduler, interval, next-call,
failure, trigger, progress, and nullable name metadata. Multiple jobs can share
one server action, and deletion is restricted while referenced. It does not
compute the name, execute Python, schedule workers, acquire locks, or implement
cron lifecycle behavior. Evidence: `odoo-old/odoo/addons/base/models/ir_cron.py`,
`ir_actions.py`, the PostgreSQL 17 snapshot, corrective migration
`20261128250000_action_cron_mapping_fixes`, and
`tests/action-cron-history-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-cron-map.md`. Import and behavioral parity are not established.

### Base action storage

Odoo action subtypes inherit a common PostgreSQL parent. The rewrite stores one
canonical `Action` identity with window, URL, client, server, and report facets,
plus action roles, webhook fields, history, and configuration todos. Window-view
action links remain optional, and `ActionWindow.recordId` is a nullable generated
target `BigInt`; a future importer must resolve Odoo's legacy `(res_model, res_id)`
instead of copying the source integer. Python code, domains, contexts, and params
remain inert; execution, view rendering, authorization, and business parity are
not implemented. Evidence: `odoo-old/odoo/addons/base/models/ir_actions.py`,
`ir_actions_report.py`, the PostgreSQL 17 snapshot, corrective migration
`20261128250000_action_cron_mapping_fixes`, and the populated upgrade test; see
`packages/pkg-db/docs/schema-actions-map.md` and `docs/adr/0002-canonical-action-identity.md`.
The coordinator confirmed the canonical identity choice. Prisma does not enforce
one-and-only-one subtype matching. Normal Odoo action IDs share one sequence and
are expected to be distinct; possible legacy collisions, parent-scan duplication,
and fail-closed generic references are documented separately. Import is not
implemented.

### UI, report-paper-format, filter, and export storage

The rewrite stores view/menu metadata, view customizations and role links, report
paper formats, saved filters, and export templates/lines/languages. Action window
view references and report paper-format references now use canonical foreign
keys. Pre-existing non-null paper-format IDs move to the explicit
`ActionReport.unresolvedPaperformatId` column under a table lock, while the new
canonical foreign key starts NULL; no ID is guessed or matched by numeric
coincidence. A check prevents a row from holding both resolved and unresolved
references. Deliberate legacy-to-target resolution is required before report
execution or import can use those rows. Menu action references remain raw Odoo
Reference text until a fail-closed legacy resolver exists. Stored XML, domains,
contexts, and sort expressions are inert. Rendering, inheritance, menu visibility,
authorization, filter evaluation, export generation, and report behavior are not
implemented.
Evidence: `odoo-old/odoo/addons/base/models/ir_ui_view.py`, `ir_ui_menu.py`,
`report_paperformat.py`, `ir_filters.py`, `ir_exports.py`, the PostgreSQL 17
snapshot, migration `20261128260000_base_ui_report_filter_export`, and
`tests/ui-metadata-upgrade.integration.ts` and
`tests/paperformat-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-ui-report-filter-export-map.md`.

### Embedded-action and default-value storage

The rewrite stores embedded actions, their role memberships, and field defaults.
Embedded actions reference the existing canonical `ActionWindow` parent and
`Action` target without duplicating identities. The target-action FK is an
intentional physical difference from Odoo's inherited-parent table and enforces
the source-declared cascade semantics. Parent record IDs are target
`BigInt` values paired with the source model name; polymorphic resolution remains
fail-closed future import work. Saved filters now retain canonical embedded-action
links, BigInt parent record IDs, the source cross-field check, and source-shaped
indexes. Python methods, domains, and contexts remain inert. Field defaults retain
exact JSON text, nullable user/company scopes, cascade deletes, and no invented
uniqueness or SQL JSON/type validation. Default lookup, validation, access,
runtime configuration, and statutory tax configuration are not implemented.
Evidence: `odoo-old/odoo/addons/base/models/ir_embedded_actions.py`,
`ir_default.py`, the PostgreSQL 17 snapshot, migration
`20261128270000_base_embedded_actions_defaults`, and
`tests/embedded-defaults-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-embedded-actions-defaults-map.md`.

### Mail foundation storage

The rewrite stores a canonical `MailMessage` identity, message subtypes,
followers, a `MailMail` delegation facet, and canonical message/partner/
attachment join tables. `mail.mail` delegates through a required FK to the
one message identity instead of duplicating it. Many source addons extend
`mail.message` in place, so future activity, discuss, notification, and
business models must reuse that identity. Polymorphic `res_id` widens Odoo's
`int4` to generated-target `BigInt` and keeps its model discriminator; source
`0` and SQL `NULL` remain distinct. Legacy resolution must fail closed and is
not implemented. Selection fields stay strings, translated fields stay JSONB,
and HTML bodies stay inert. The source follower uniqueness, delete rules, and
indexes are reproduced; the captured profile has no CHECK constraints on these
tables. Odoo's model-removal cleanup by raw model name and its polymorphic
attachment cleanup are deferred, as are delivery, rendering, sanitization,
notification, follower-derived permissions, authorization, and import.
Evidence: `odoo-old/addons/mail/models/{mail_message,mail_message_subtype,
mail_followers,mail_mail}.py`, a fresh isolated Odoo 20 `mail` profile on
PostgreSQL 17.12 with 28 installed addons (not mail-only), migration
`20261128280000_base_mail_foundation`, and
`tests/mail-foundation-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-mail-foundation-map.md`. Import and behavioral parity are not
established.

### Notification, activity, and mail role storage

The rewrite stores notifications, activities, activity types, and the mail
addon's `res.role` identity. `res.role` is deliberately separate from the
rewrite `Role`, which maps Odoo `res.groups`: the two tables have independent
ID sequences and separate foreign keys, and equal numeric IDs are never used
to equate them. Activities keep both `res_model_id` to canonical `ir.model`
metadata and the independently stored `res_model` string; no equality
constraint is invented and legacy values are not discarded. Polymorphic
`res_id` widens source `int4` to `BigInt` and keeps NULL and zero distinct.
Source notification checks, partial uniqueness, activity model/res_id and
user checks, cascade/restrict/SET NULL delete rules, and source-shaped indexes
are reproduced. `mail.message` now carries the source-declared nullable
activity-type link with `SET NULL` and, after successor migration
`20261128300000_mail_activity_checkpoint_repair`, the source partial index on
`(mail_activity_type_id) WHERE mail_activity_type_id IS NOT NULL`. The earlier
migration omitted that index; the catalog assertion, not Prisma drift, caught
the omission. The same successor migration drops the SQL `DEFAULT true` that
`20261128290000` had placed on `res_role.active`, `mail_activity_type.active`,
and `mail_activity.active`: the captured schema has no physical defaults there.
Odoo's Python application defaults are not SQL defaults, and the rewrite does
not implement their behavior; omitted inserts now store SQL NULL while
existing true/false/NULL rows are unchanged. Selection values remain
extensible strings and HTML remains inert. Odoo's write/delete guards,
scheduling, completion, notification delivery, sending, authorization, and
import are not implemented. Evidence:
`odoo-old/addons/mail/models/{mail_notification,mail_activity,
mail_activity_type,res_role}.py`, a fresh isolated Odoo 20 `mail` profile on
PostgreSQL 17.12 with the same recorded 28-addon list (not mail-only),
migrations `20261128290000_base_mail_notification_activity` and
`20261128300000_mail_activity_checkpoint_repair`, and
`tests/mail-notification-activity-upgrade.integration.ts` and
`tests/mail-activity-repair-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-mail-foundation-map.md`. Import and behavioral parity are not
established.

### Sales-team storage

The rewrite stores `crm.team`, `crm.team.member`, `crm.tag`, the team favorite
join, and a nullable `User.saleTeamId` FK. Canonical `User`, `Company`, and
existing identities are reused; Odoo's non-stored computed `member_ids` and
`crm_team_ids` are backed by the one `CrmTeamMember` table and get no duplicate
membership identity. The captured physical schema has no SQL defaults for
sequence/active/color or member active, so none is added and Odoo's Python
defaults are not claimed as implemented. `crm.tag.name` keeps its source unique
key; no membership uniqueness constraint is invented because Odoo permits
archived duplicate memberships, and archived duplicates are stored. Translated
names stay JSONB; source `SET NULL`/`CASCADE` delete rules and indexes are
reproduced. `res.users.crm_team_member_ids` is a non-stored `One2many` rather
than a computed field; `crm_team_ids` and `member_ids` are computed, and all
three read over the one membership table. The physical `res_users.sale_team_id`
FK (`ON DELETE SET NULL`) was later captured in an isolated `utm,sales_team`
profile because the earlier FK query omitted `res_users`; it is not inferred
from a query that never observed it. `crm.tag.name` is a named `UNIQUE`
constraint in `pg_constraint`, not just a unique index: the initial migration
created the compatible index and successor migration
`20261128320000_sales_team_tag_unique_constraint` adds the named constraint
from that index, preserving rows and enabling `ON CONFLICT ON CONSTRAINT`.
Legacy `sale_team_id` resolution and import are not implemented and must fail
closed. No team selection, membership synchronization, favorites UI,
mail/chatter, access control, multi-company rule, or Sales behavior is
implemented. Evidence: `odoo-old/addons/sales_team/models/`, isolated PG17
`packages/pkg-db/docs/evidence/salesteam-ref-pg17.txt` and `packages/pkg-db/docs/evidence/utm-ref-pg17.txt`, migrations
`20261128310000_base_sales_team` and
`20261128320000_sales_team_tag_unique_constraint`, and
`tests/sales-team-upgrade.integration.ts` and
`tests/sales-team-tag-constraint-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-sales-team-map.md`. This is partial storage, not addon parity.

### UTM storage

The rewrite stores `utm.campaign`, `utm.stage`, `utm.medium`, `utm.source`,
`utm.tag`, and `utm_tag_rel`. `utm.mixin` is abstract and gets no table, so no
campaign identity is duplicated for future inheriting models. Translated names
and titles stay JSONB; non-translated names are plain strings. The source's
named `UNIQUE` constraints are reproduced as named `pg_constraint` entries built
from compatible indexes, so `ON CONFLICT ON CONSTRAINT` matches Odoo.

Odoo's `utm_tag_rel` columns are inverted: source `tag_id` references campaign
and source `campaign_id` references tag. Migration `20261128330000` reproduced
that physical quirk, but exposing it directly in Prisma (`tagId -> UtmCampaign`,
`campaignId -> UtmTag`) was unsafe because both IDs are BigInts and natural
calls could connect wrong rows when IDs overlap. This is an intentional
physical difference from Odoo: successor migration
`20261128340000_utm_semantic_join_columns` renames the columns losslessly so
target `campaign_id` / `campaignId` references `UtmCampaign` and target
`tag_id` / `tagId` references `UtmTag`. Each existing FK keeps its values and
target; no row is reinterpreted. Target PK order is `(campaign_id, tag_id)` and
the reverse index is `(tag_id, campaign_id)`. Source `RESTRICT`/`CASCADE`
delete rules, nullability, and omission of SQL defaults are preserved;
Python-only defaults and unique-name generation are not implemented. No
tracking cookies, HTTP endpoints, marketing actions, legacy resolution,
permissions, or Sales behavior is implemented. Evidence:
`odoo-old/addons/utm/models/`, isolated PG17 `packages/pkg-db/docs/evidence/utm-ref-pg17.txt` (30 installed
addons), migrations `20261128330000_base_utm` and
`20261128340000_utm_semantic_join_columns`, and
`tests/utm-upgrade.integration.ts` plus
`tests/utm-semantic-join-upgrade.integration.ts`; see
`packages/pkg-db/docs/schema-utm-map.md`. This is partial storage, not addon parity.

### Stock location and lot storage

The rewrite stores `stock.location`, `stock.lot`, and the canonical
lot/partner join. Canonical `ProductVariant`, `Company`, `Partner`, and
`StockLocation` identities are reused; no duplicate product or partner model
is created, and future quant/move/picking/warehouse/valuation models must
reference the same identities. The captured schema's named
`UNIQUE (barcode, company_id)` constraint, non-negative inventory-frequency
CHECK, btree indexes, and `SET NULL`/`RESTRICT`/`CASCADE` delete rules are
reproduced; PostgreSQL NULL-distinct semantics keep NULL-barcode locations
valid. Lot uniqueness is Python-only in Odoo and gets no SQL constraint.
Odoo declares a trigram index on `stock_lot.name`, but
`odoo/orm/registry.py` creates such indexes only when trigram support is
available (`self.has_trigram`). The captured 43-addon profile has neither that
index nor `pg_trgm` (only `plpgsql`), while the separate 67-addon profile has
the extension but no recorded lot-name trigram index. The rewrite does not add
an extension or change permissions; its missing lot trigram index is a
potential profile-dependent performance difference, not a claim that Odoo
profiles physically differ. Odoo's Python defaults are not SQL defaults and are not
implemented. The source join table name begins `res_partner` but its columns
are semantic, so target `stockLotId`/`resPartnerId` always reference their
named identities; this naming difference is documented in
`packages/pkg-db/docs/schema-stock-map.md`.

Migration `20261128360000_base_stock_warehouse` adds `stock.warehouse` and
`stock.storage.category` storage plus nullable location FKs to them. The source
circular relationship is preserved exactly: warehouse view/stock locations are
required with `RESTRICT`, and the location's computed warehouse link is nullable
with `SET NULL`; pre-existing locations keep SQL NULL and no legacy value is
guessed. Named `UNIQUE (name, company_id)` and `UNIQUE (code, company_id)`, the
storage-category non-negative-weight CHECK, the view-location index, the
partial storage-category index, and source FK delete rules are reproduced;
storage category name has no invented uniqueness and no ORM default became an
SQL default. Routes, picking types, capacity rules, hierarchy/path maintenance,
and all operational behavior remain deferred. The stock suite also passes on a
disposable database with `pg_trgm` and an unrelated trigram index; the
migration neither requires nor removes the extension. No quantities,
reservation, valuation, moves, pickings, warehouse creation, lot-number
generation, dynamic properties, authorization, or import is implemented.

Migration `20261128370000_base_stock_package_quant` adds `stock.package`,
`stock.package.type`, and `stock.quant` storage. Quant source columns are
unbounded `numeric`, so target columns are plain `DECIMAL` (Prisma `Decimal`
with `@db.Decimal`) and exact negative/fractional values round-trip without
float conversion. The captured schema has no quant unique key and no
non-negative quantity CHECK, and none is added; duplicate and negative rows
remain valid storage. Package type dimension columns are source `float8` with
four source non-negative CHECKs and a named `UNIQUE (barcode)`; `baseWeight`
has no source CHECK. A quant's stored company is independent of its location's
company, with no invented cross-table equality constraint, and the one canonical
`StockPackage` is the only package identity referenced by quants. Package
parent and destination self-links are distinct with source `SET NULL` rules.
As with lots, no trigram index is created for package names and unrelated
extensions are permitted. Package hierarchy maintenance, quantity calculations,
reservations, moves, pickings, valuation, authorization, and import remain
deferred. Evidence: `odoo-old/addons/stock/models/{stock_location,stock_lot,
stock_warehouse,stock_storage_category,stock_package,stock_package_type,
stock_quant}.py`, three isolated PG17 `stock` profiles with 43 recorded
installed addons each (not stock-only), `packages/pkg-db/docs/evidence/stock-ref-pg17.txt`,
`packages/pkg-db/docs/evidence/wh-ref-pg17.txt`, `packages/pkg-db/docs/evidence/quant-ref-pg17.txt`, migrations `20261128350000_base_stock`,
`20261128360000_base_stock_warehouse`, and `20261128370000_base_stock_package_quant`,
plus the stock/warehouse/package-quant upgrade tests; see
`packages/pkg-db/docs/schema-stock-map.md`.

Migration `20261128380000_base_stock_movement` adds one canonical move and one
canonical move-line identity, pickings, picking types, and directed move/move
and consume/produce joins in a single additive step. Source `SET NULL`,
`RESTRICT`, and `CASCADE` rules, the source partial indexes mapped in the Prisma
schema, the named `UNIQUE (name, company_id)` picking constraint, and unbounded
DECIMAL quantities are reproduced; no uniqueness, non-negative CHECK, or SQL
default was invented. One source partial index,
`stock_move_line_free_reservation_index`, is intentionally **not** reproduced;
its omission is a potential query-performance difference, not a data-semantics
claim, and the existing migration was not amended. Picking name and company
stay nullable.

The consume/produce link needed a direction correction without changing any
physical row. Odoo's `Many2many` column1 refers to the current record, so
physical `consume_line_id` holds the produced/finished line and
`produce_line_id` holds the consumed/raw line (`stock_move_line.py:87-88`,
`fields_relational.py:1247-1251`, `mrp/tests/test_traceability.py:290-303`). A
fresh isolated PG17 capture (`packages/pkg-db/docs/evidence/direction-synthetic-results.txt`) confirmed row
`consume_line_id=2, produce_line_id=1` for raw line 1 and finished line 2. The
target API now maps semantic `produced` to `consume_line_id` and `consumed`
to `produce_line_id`, with `producedLinks`/`consumedLinks` traversal; PK and
index column order are unchanged. A red-then-green regression is recorded in
`tests/move-line-consume-direction.integration.ts`. Prior users of the
incorrect API may have written rows with the opposite interpretation, so any
pre-existing rewrite rows are ambiguous: **no persistent database was read or
mutated in this correction**, and an explicit fail-closed audit/reconciliation
is required before interpreting old links. Numeric ID equality must never be
used to guess direction. A reproducible synthetic Odoo oracle
(`packages/pkg-db/docs/evidence/oracle-synthetic.py`, `packages/pkg-db/docs/evidence/oracle-synthetic-results.txt`) observed a 5-unit
receipt creating a 5.0 quant and a 2-unit delivery leaving 3.0; this is a
future comparison target, not an implemented rewrite behavior. The cited
results file was empty at capture time. Its exact output was recovered from the
recorded run log in the same directory and re-verified in a fresh, uniquely
named disposable PG17 container; see
`packages/pkg-db/docs/evidence/README.md` and
`packages/pkg-db/docs/evidence/REPRODUCTION.md`. The
red-then-green test result is a report from an earlier worker and was not
re-run here. No balance, reservation, valuation, transfer execution, hierarchy
maintenance, authorization, import, or addon installation is implemented.
Evidence:
`odoo-old/addons/stock/models/{stock_picking_type,stock_picking,stock_move,
stock_move_line}.py` and one combined PG17 capture `packages/pkg-db/docs/evidence/move-ref-pg17.txt` (43
installed addons, not stock-only); see `packages/pkg-db/docs/schema-stock-map.md`. This is
partial storage, not addon parity.

### Base sequences and product extensions

Odoo stores sequence and date-range configuration and a company-scoped partner
pricelist assignment. The rewrite stores those canonical relationships and
selected fields, but does not allocate numbers, create runtime PostgreSQL
sequences, compute partner/country pricelists, create company defaults, or
implement other product extension hooks. Evidence:
`odoo-old/odoo/addons/base/models/ir_sequence.py` and
`odoo-old/addons/product/models/res_partner.py`; see
`packages/pkg-db/docs/schema-sequences-product-extensions-map.md`. Import and behavioral
parity are not established.

### Attachment and product-document storage

Odoo stores attachment metadata, file or URL content references, and product
document facets that delegate to attachments. The rewrite stores those values
and canonical attachment identity, but does not implement filestore/R2 storage,
file serving, content hashing/indexing, migration, copy/unlink behavior, or
access authorization. Evidence: `odoo-old/odoo/addons/base/models/ir_attachment.py`
and `odoo-old/addons/product/models/product_document.py`; see
`packages/pkg-db/docs/schema-attachment-map.md`. Import and behavioral parity are not established.

### Technical metadata storage

Odoo stores model, field, selection, inheritance, external-ID, and system
parameter metadata in its registry. The rewrite has additive storage for these
values and access-rule metadata, and selected source SQL checks, but does not
execute Python compute or domain expressions, install addons, create runtime
custom fields, resolve legacy IDs, or grant permissions. Evidence:
`odoo-old/odoo/addons/base/models/ir_model.py`,
`ir_config_parameter.py`, `ir_access.py`, and
`schema/snapshots/prisma/schema.prisma` (reported, unverified; not published); see
`packages/pkg-db/docs/schema-technical-metadata-map.md`. Registry reflection, migration,
access, and behavioral parity are not implemented.

### Product catalog storage

Odoo's `product` addon has canonical product templates and delegated variants,
attributes, packaging UOMs, vendor records, pricelists, and combos. The rewrite
stores those identities and selected source-backed fields, unique keys, and
checks, but does not implement computed values, variant generation, product
integration with UOM conversion, pricing, attachments, mail/activity behavior,
or authorization.
Evidence: `odoo-old/addons/product/models/` and a fresh disposable Odoo 20
`product` profile on PostgreSQL 17.12; see `packages/pkg-db/docs/schema-product-map.md` and
`packages/pkg-db/docs/odoo-product-reference-pg17.md`. Import and behavioral parity are not
established.

### Unit of measure storage

Odoo's `uom.uom` stores a translated name, a relative unit, and conversion
factors, and computes conversions and other values through its ORM. The
rewrite has source-backed storage and the non-zero factor SQL check, but does
not compute stored factors, hierarchy maintenance, or defaults. Separate pure
conversion and rounding functions are described below; they are not wired to
the database or ORM. Installed physical-schema and behavioral parity are not verified.
Evidence: `odoo-old/addons/uom/models/uom_uom.py`; see
`packages/pkg-db/docs/schema-uom-map.md`.

### Pure unit conversion and rounding

`packages/addon-uom` implements source-backed calculations for quantities,
prices, rounding, comparison, packaging quantities, and derived factors. It
uses canonical `BigInt` identities, requires callers to resolve factors and
rounding precision, and fails closed on invalid inputs. The synthetic fixtures
in `packages/addon-uom/tests/fixtures/` cover direct float operations, method
stand-ins, and actual Odoo methods called with synthetic records. The latter
do not exercise a full ORM registry. Error classes differ from Python; zero
relative factors are rejected even where the source computation could multiply
them. Database resolution, hierarchy maintenance, access checks, defaults,
imports, addon overrides, and endpoints remain unimplemented.

Evidence: `odoo-old/addons/uom/models/uom_uom.py:67-73,114-199`,
`odoo-old/odoo/tools/float_utils.py:21-53,72-153,170-260`, and the synthetic
fixtures and tests under `packages/addon-uom/tests/`. Status: verified only for
the listed synthetic cases, not general UOM or ORM parity.

The `float_*` primitives (`floatRound`, `floatCompare`, `floatIsZero`) moved
unchanged to `packages/pkg-currency/lib/float-round.ts` and are exposed as
`@odoo/pkg-currency/float-round`. `addon-uom` imports and re-exports them, so
its public API and tests are unchanged. No behavior change.

### Pure currency-rate selection and unrounded conversion

`packages/pkg-currency` selects a rate using Odoo's strict-before, earliest,
and `1.0` fallback order and preserves the float operation order
`1 / (fromRate / toRate)` for unrounded conversions. It uses canonical
`BigInt` identities and rejects duplicate currency/company/day rows. It does
not resolve database records or root companies, check access, parse dates, or
apply currency rounding; it is not Odoo's default rounded `_convert`.

Evidence: `odoo-old/odoo/addons/base/models/res_currency.py:174-216,225-236,348-378,433-439`,
`odoo-old/odoo/addons/base/models/res_company.py:190-194`, and the focused
tests and synthetic-oracle provenance in `packages/pkg-currency/evidence.md`.
Status: source-backed and verified only for the listed cases; rounded monetary
and general ORM parity remain unverified.

### Role metadata and precision

Odoo stores role privileges, application categories, API-key duration limits,
and named decimal precisions and uses them in ORM behavior. The rewrite stores
these values and the non-negative duration check; it does not evaluate
permissions, expire API keys, install addons, or apply precision settings.
Import and behavioral parity are not implemented. Sources:
`odoo-old/odoo/addons/base/models/res_groups.py`, `res_groups_privilege.py`,
`ir_module.py`, and `decimal_precision.py`.

### SQL naming and country-code check

- **Implemented naming difference:** Odoo uses tables such as `res_partner` and columns such as `create_date`, `write_date`, `vat`, `zip`, and `company_id` on `res_users`. The rewrite keeps its existing quoted PascalCase table names and maps camelCase Prisma scalar fields to snake_case SQL columns, for example `created_at`, `updated_at`, `tax_identifier`, `postal_code`, and `default_company_id`. Other renamed concepts follow the rewrite field name, not necessarily the Odoo column name. Relation fields are not SQL columns. Evidence: `schema/snapshots/prisma/schema.prisma` (reported, unverified; not published) and `packages/pkg-db/prisma/models/`; the snake_case and corrective migrations rename or relax columns in place without changing the public Prisma field names.
- **Implemented database check, validation pending:** Odoo's `res_country.py` declares `CHECK (length(code) = 2 and upper(code) = code)`. The rewrite adds the same expression to `Country.code` as `NOT VALID`. New or updated rows must pass; pre-existing rows remain until reviewed and repaired. An update to any pre-existing invalid row can fail even if the update does not change its code. Validate the check only after that review. This expression does not restrict codes to alphabetic characters. Odoo's ORM also uppercases country codes on create and write; the rewrite does not implement that normalization, so lowercase Prisma writes fail instead. Prisma migration drift checks do not verify PostgreSQL CHECK expressions.
- **Corrected access-note mapping:** Odoo's `ir.access.note` is non-translated
  `fields.Html` stored as text in the base snapshot. The rewrite now uses
  `AccessRule.note String?`; migration `20261128210000_source_mapping_fixes`
  locks `AccessRule` against writes before its preflight and holds that lock
  through conversion and commit. It aborts unless every non-SQL-null JSONB note
  is a JSON string. Valid strings retain their exact contents and SQL NULL
  remains SQL NULL. Non-string JSON, including JSON null, is rejected rather
  than converted ambiguously. A two-client regression verifies that an
  uncommitted invalid insert cannot commit between preflight and conversion.
  Access domains and notes remain inert metadata and do not grant permission.
- **Unknown or deferred:** The base snapshot has an unbounded `res_currency.name` column, while Odoo's source declares `size=3` for the ORM field. A three-character SQL limit is not added: legacy stored values and ORM input conversion need further evidence. ORM defaults, cross-table rules, and hierarchy rules are not inferred as new SQL constraints. Selections that no addon extends are checked by the modern-rewrite migrations below; selections that addons extend stay open. Existing optional columns stay nullable. See `packages/pkg-db/docs/schema-foundation-map.md`.

### Analytic-plan source identity and checkpoint tracer (M1 slice, partial)

A narrow vertical tracer creates real `AnalyticPlan` rows through one concrete,
data-driven operation and maps legacy identities to their generated `BigInt`
identities. A legacy identity is source installation + Odoo model + source
record ID (text); an empty record ID is refused before any write. The validated
request item is the only source of a plan name: it is hashed and persisted,
with no second names array. `MigrationSourceMapping.planId` is a real FK to
`AnalyticPlan.id` with `ON DELETE RESTRICT`. At the initial M1 milestone only
root `account.analytic.plan` inputs were accepted; the later child tracer below
extends that case. Unsupported models, empty names or ids, and a changed name
on an existing mapping fail closed. Additive
migration `20261129000000_source_identity_checkpoint` holds the new storage;
all 29 historical migration files are byte-identical to base `82247fd`.

`MigrationCheckpointIdentity` records every identity a checkpoint claims
complete; a checkpoint records one individual batch. `MigrationBlockedScope`
separately records the actual per-identity scope provenance: evidence locations,
the current scope of a plain replay carrying an identity with evidence
elsewhere, and the scopes of checkpoints that claimed the identity, never a
Cartesian product. Late evidence invalidates only the completed checkpoints
whose identity rows claim the unresolved identity; an independent completed
batch in the same scope keeps its checkpoint, mapping, and business row, while
the affected scopes stay blocked for future work. A surviving batch checkpoint
does not mean the blocked scope or the cutover is complete.
`readMigrationCatalog.blockedScopesFor` is the named catalog observation of
that provenance. All work for one installation is serialized by an advisory
lock, capping throughput to one batch per installation; the lock prevents
cross-scope races, and any finer-grained design is deferred to measured need
with the safety invariant preserved (tracking: #30). Source version and addon
profile are fixed per installation, script version per scope; completed batches
hash every written field with code-unit ordering.

**Historical fixture proof, now retired:** an earlier fixture took a loopback
port from an inspected container and used it for a host connection. That method
allowed a later process to rebind the port and is unsafe. The current fixture
has no published port: it exposes a Unix socket through a fresh owner-only
directory, and database creation and Prisma deploy/diff run inside the verified
container. Ownership is not a database marker, a caller description, or a
readable label. A grant is an opaque object in a module-private registry.
Fixture creation first proves Docker uses the local `default` unix socket, then
starts the locally available `postgres:19` image pinned by digest. Every
operation re-inspects the live container and endpoint before use. Bootstrap is
checked before the first write: the full Docker id and per-run label from
`docker run` must match a live `inspectOwnership` result before database creation or
`prisma migrate deploy`. A failed bootstrap inspection leaves the
container untouched; cleanup and stop require a fresh proof.
`checkMigrationDrift` proves the owned endpoint before creating its shadow
database. The bootstrap regression drives the public fixture entrypoint in an
isolated child with a fake Docker that opens no socket; no real database is
contacted and no existing baseline is touched. Cross-process resume is
implemented only through a test-owned IPC harness: a committed static child
sends source/batch data (bigint ids as decimal strings), never a target, URL,
client, transaction, container description, or callback; the grant-owning
parent constructs the target and is the sole database executor. A deterministic
test kills the child after the parent commits and before its reply, then a new
child replays and continues; the test compares mapped plan IDs and asserts no
duplicate mappings or checkpoints, not mapping/checkpoint row IDs.
A child without the authority is refused while the fixture is still live, and
loss of the parent grant refuses work. Interruption of the parent/database
executor itself remains unproven and blocked.

No production importer, HTTP endpoint, business access checks, authorization, full hierarchy,
distributions, applicability, other-domain atomicity, or real cutover is
implemented in this plan tracer slice. The synthetic account tracer recorded in
the next entry is fixture-only and does not implement full analytic-account
behavior. M1 and M2 remain incomplete and parity stays unknown.

Evidence: public-seam tests in `packages/pkg-db/tests/migration-ownership.test.ts`,
`packages/pkg-db/tests/migration-preflight.test.ts`,
`packages/pkg-db/tests/migration-catalog.integration.ts`,
`packages/pkg-db/tests/migration-fixture-bootstrap.test.ts`, and
`packages/pkg-db/tests/migration-history-guard.test.ts` (4 pre-existing); plus
`packages/addon-analytic/tests/migration.integration.ts`,
`packages/addon-analytic/tests/migration-quarantine.integration.ts`,
`packages/addon-analytic/tests/migration-integrity.integration.ts`,
`packages/addon-analytic/tests/migration-quarantine-durability.integration.ts`,
`packages/addon-analytic/tests/migration-checkpoint-history.integration.ts`,
`packages/addon-analytic/tests/migration-input-validation.integration.ts`,
`packages/addon-analytic/tests/migration-ipc.integration.ts`, and
`packages/addon-analytic/tests/migration-safety.integration.ts`.
An earlier targeted run under the exact canary
(`bun` 1.4.6-canary.1+e3bbc3fc3), before the checkpoint-history suite was added,
reported 49 tests in 11 files and 151 runtime `expect()` calls, 0 failures; 45
were slice-specific and 4 were pre-existing history guard. That historical run
does not cover the later tests. Red was actually observed: with record-ID
validation and per-identity provenance temporarily disabled, two tests failed;
with the current-scope association missing, one test failed; with blocked-scope
checking disabled earlier one test failed; with the checkpoint-identity lookup
and installation lock disabled two tests failed; and the first IPC run timed out
before the child exit fix. All were restored and re-run green. With scope-wide
checkpoint invalidation restored, the two new regression tests failed (before
they were split into their own file) because an independent completed checkpoint
and an earlier valid batch were deleted. After the batch-scoped fix, the new
checkpoint-history file alone reported 3 pass / 22 assertions in 1 file, and it
together with the durability file reported 7 pass / 43 assertions in 2 files,
both with 0 failures. The bootstrap ownership regression was red at 1 pass /
2 fail with 13 assertions before the startup check and green at 3 pass / 0 fail
with 24 assertions after it; its fake Docker opened no socket and contacted no
real database. The real owned-fixture catalog suite passed 4 pass / 0 fail with
6 assertions, including migration apply and drift check exit 0.
`bun fmt`, root `bun run lint` (including `generate:check`),
`bun run check`, `bun run lint:boundaries`, the pre-commit hook, additive
migration apply and drift check all pass under the canary, as does the pkg-db
integration suite at 158 pass / 0 fail in 51 files. `.github/workflows/ci.yml`
now runs the addon integration suite after the pkg-db constraints job through
`env -i PATH="$PATH" HOME="$HOME" CI=true TMPDIR="${RUNNER_TEMP:-/tmp}" bun
--filter @odoo/addon-analytic test:integration --max-concurrency=2`, so runner
secrets and unrelated variables are not inherited and test concurrency is
capped for the self-hosted runner. The addon tests create their own uniquely
labeled PG19 fixtures and do not use the service database. That exact command
was run locally with isolated canary: 35 pass / 0 fail in 7 files, 120
assertions before the checkpoint-history suite was added, and the current addon
run, in the recorded order, is 38 pass / 0 fail in 8 files with 153 assertions.
The earlier 49-test run, these addon runs, and the pkg-db 158-test suite are
separate runs, not one combined total. The simultaneous quarantine/valid test
now accepts either lock order: it checks that the result, mapping, and
checkpoint agree for S2, that the scope is blocked for later work, and that the
source value stays in evidence. No `.github/tests` workflow guard exists in
this repository, so the rule's guard command has no matching files here. GitHub
Actions had not run at the time of that local record; PR #31 later passed CI at
`2e76ca2`. The
step assumes the existing self-hosted Linux runner has a local Docker daemon
with the default context, which the fixture seam verifies and otherwise
refuses. Successful fixture tests used newly created owned containers; no
existing baseline or stable database was touched. No real data was migrated; cutover
remains blocked.

### Analytic-account source identity and checkpoint tracer (M2 slice, partial)

A narrow vertical tracer creates real `AnalyticAccount` rows only for synthetic
`account.analytic.account` source rows whose source plan is an **already mapped
root analytic plan** and whose source company is **explicitly null**. The
validated source account name is the only name written (stored under `en_US`);
translations, remaining source fields, and actual source inventory are not
claimed preserved. The account's generated `BigInt` identity is a real FK target
for a distinct source-installation/model/record-ID mapping in
`MigrationAccountMapping`; its `plan_id` is a real FK to the mapped
`AnalyticPlan`. The account row, its mapping, and one completed batch checkpoint
commit in one transaction. A rerun reuses the account, mapping, and checkpoint.
An expected canonical account id verifies only an existing mapping; an equal
generated number on a new row is refused, as is a source plan reference matched
by numeric equality rather than its source identity and mapping.

The source plan reference is resolved only through the existing mapping for the
same installation and Odoo model, never inferred from equal numbers. A missing
or unmapped plan reference is preserved as quarantine evidence against the
affected **account identity and its source plan reference**, not against the
plan record: it blocks the account scope without a completed checkpoint, and an
independently valid plan import in another scope still succeeds. There is no
input for fabricating evidence about a different plan: an unsupported account
field is rejected before any mapping or checkpoint, and genuine plan evidence
comes only from the plan entrypoint, in either lock order. An absent or ambiguous company
field fails closed rather than becoming null. A non-null legacy company
reference is preserved as unresolved evidence, blocks its scope, and never
writes a raw legacy id into the canonical company FK (which stays SQL NULL;
there is no company identity importer). The plan identity an account checkpoint
depends on is recorded in `MigrationCheckpointIdentity`: later quarantine of
that plan invalidates only the dependent account checkpoints and blocks those
scopes, while unrelated batch checkpoints survive. Quarantine of an account does
not quarantine its otherwise independent plan. Existing quarantine,
installation/source/profile/script-version, replay-hash, opaque-grant,
installation-lock, rollback, and per-identity scope-provenance invariants are
reused from the M1 seam. All work for one installation remains serialized by the
advisory lock, so both quarantine orders and a concurrent replay converge.

Additive migration `20261129010000_analytic_account_identity` holds the new
tables, indexes, and restrictive FKs. All 30 migrations already in `8269582`
are byte-identical to that commit (sha256 comparison of every pinned
`migration.sql`); the 31-migration deploy produced `APPLIED_MIGRATIONS 31`,
`20261129010000_analytic_account_identity true`, and a fresh drift check
returned status 0 with `No difference detected`. The named catalog observation
`accountRelationContract` now reads both FK targets and both separate delete
rules from `pg_constraint`: `MigrationAccountMapping` → `AnalyticAccount` with
`ON DELETE RESTRICT` and `AnalyticAccount` → `AnalyticPlan` with `ON DELETE
RESTRICT`. `checkpointDependenciesFor` resolves the full
installation/scope/batch checkpoint key rather than an arbitrary first row with
the same batch key.

Evidence: public-seam tests in `packages/addon-analytic/tests/migration-account.integration.ts`,
`packages/addon-analytic/tests/migration-account-quarantine.integration.ts`, and
`packages/addon-analytic/tests/migration-account-race.integration.ts`, and
`packages/addon-analytic/tests/migration-diagnostics.integration.ts`, and
`packages/addon-analytic/tests/migration-item-shape.integration.ts`, and
`packages/addon-analytic/tests/migration-proxy-input.integration.ts`, and
`packages/addon-analytic/tests/migration-mode-preflight.integration.ts`, added
to the existing `test:integration` package script (the CI workflow is unchanged). Actual red/green under the isolated canary
`1.4.6-canary.1+e3bbc3fc3`: cycle 1 was red at 0 pass / 1 fail
(`migrateAnalyticAccountBatch is not a function`) before implementation and
green at 1 pass / 0 fail with 6 assertions after the minimum positive seam;
the added regression suite was red at 11 pass / 2 fail because two new tests
queried the wrong identity and batch key, and green after correcting those
assertions at 13 pass / 0 fail with 57 assertions in 2 files. The provenance follow-up was red at 3 pass / 4 fail before the fix (plan evidence wrongly claimed by a missing account reference, a fabricated plan reference voiding another plan's checkpoint, and inaccurate scope provenance in both lock orders), then red at 15 pass / 1 fail when one scope-provenance assertion still expected the wrong identity, and green at 16 pass / 0 fail with 82 assertions in 2 files. The unknown-input follow-up was red at 7 pass / 2 fail: an unsupported account field still completed a checkpoint, and an already-mapped plan quarantined before the account call recorded different scope provenance; it was red again at 17 pass / 1 fail when an assertion still expected account-side evidence for a mapped plan, and green at 18 pass / 0 fail with 100 assertions in 3 focused files. Unsupported account fields now fail closed before any mapping or checkpoint, with static error text that reflects neither field names nor source values. The diagnostics follow-up was red at 1 pass / 8 fail: unsupported field names and model values were echoed by both addon wrappers and both underlying public operations, and unknown plan-item fields still completed a checkpoint; it was green at 9 pass / 0 fail with 36 assertions after all validation messages became static and a type-checked per-item key guard was added to both PLAN and ACCOUNT seams. The own-key follow-up was red at 9 pass / 5 fail because inherited-name keys set as own properties allowed both a plan and an account checkpoint to complete; it was green at 14 pass / 0 fail with 60 assertions after both guards switched to `Reflect.ownKeys` plus `Object.hasOwn`, so unsupported own keys are rejected even when they are non-enumerable, symbols, or names such as `constructor` and `__proto__`, while the exhaustive type-checked key records and static diagnostics are retained. The stated input contract rejects all unsupported own item keys; it does not rely on prototype inheritance or untyped success casts. The supported request shape is now explicit: source, target, batch, and every item must be plain data objects with `Object.prototype` or a null prototype, own data descriptors only, supported primitive field values, and explicit own required fields (`model`, `recordId`, `sourcePlanName` for plans; `model`, `recordId`, `sourceAccountName`, `planRef`, `companyRef` for accounts). Accessor-backed fields are rejected without invoking the getter. The addon wrappers delegate directly to the underlying public pkg-db operations; only those concrete operations take a frozen data snapshot before the first `await` and use that one snapshot for validation, version checks, replay hashing, source-plan resolution, checkpoint dependency identities, quarantine and row writes, so caller mutation after invocation cannot change any of them. The item-shape follow-up was red at 2 pass / 5 fail (inherited company null and inherited required PLAN/ACCOUNT fields completed checkpoints) and red again at 7 pass / 3 fail when own accessors and post-invocation mutation still changed persisted values; it was green at 10 pass / 0 fail with 52 assertions in its file, and the five account-focused files together reached 42 pass / 0 fail with 212 assertions. The proxy and public-snapshot follow-up was red at 3 pass / 5 fail because proxy traps were invoked and a trap marker leaked into exposed errors; it was green at 8 pass / 0 fail with 47 assertions after `types.isProxy` from `node:util` rejects proxies on request, source, target, batch, item, and items-array objects before any reflective operation. The package no longer exports a snapshot utility: the addon wrappers delegate model validation to the concrete pkg-db operations, which snapshot once internally, and the snapshot module constructs fully typed values without unsafe type assertions. The six account-focused files reached 50 pass / 0 fail with 259 assertions, including target/batch/source metadata mutation after invocation. The tested contract does not claim arbitrary exotic-object safety beyond these checks. A runtime-mode regression was independently reproduced with `bun test --check ./tests/migration-ownership.test.ts ./tests/migration-preflight.test.ts`: 4 pass / 2 fail / 6 assertions, because the snapshot mode boundary raised `MigrationValidationError` instead of the expected `MigrationPreflightError`. The snapshot now throws the static `MigrationPreflightError('only disposable-fixture execution is allowed')` for any mode outside the supported union before any grant lookup; explicit `real-cutover` still reaches the same preflight refusal and no mode value is echoed. The corrected repro reported 6 pass / 0 fail / 6 assertions. New red-first mode tests were red at 2 pass / 4 fail across both public seams and green at 6 pass / 0 fail with 36 assertions. The complete pkg-db generic unit suite (`bun --filter @odoo/pkg-db test`) reported 96 pass / 0 fail with 247 assertions in 15 files. Synthetic probe strings are confined to test code and are not written to logs, errors, or this ledger. One real `Promise.all` race between the public PLAN and ACCOUNT operations on a previously mapped plan settles with no dependent account checkpoint, genuine plan evidence and affected scopes recorded, and independent plan/account checkpoints surviving; assertions hold for either lock winner and do not assume scheduling. Deterministic plan-first and account-first ordering tests remain; the single
concurrent run does not claim exhaustive interleaving. A named catalog regression reuses one batch key across distinct scopes and installations and returns each full installation/scope/batch dependency set. The full analytic integration suite in a clean,
pinned-canary environment (`env -i PATH=... HOME=... CI=true TMPDIR=<fresh>`,
concurrency 2) reported 94 pass / 0 fail with 448 assertions in 15 files; the
migration-history guard reported 4 pass / 0 fail with 19 assertions. Intentional
physical differences from Odoo 20 are the generated `BigInt` account identity
instead of an `int4` id, a fixed `AnalyticAccount` table with a nullable canonical
company FK instead of plan-generated `x_` fields, and a JSONB name carrying only
the supplied synthetic string under `en_US`. No test contacts a
real or ambient database; each uses a newly owned, inspection-verified PG19
fixture created only through the approved fixture seam. At that local evidence
milestone GitHub Actions had not run; PR #31 later passed CI at `2e76ca2`.

No account hierarchy migration, reparent, company change, analytic line, distribution,
authorization, general business-write callback, arbitrary database client, real
importer, or real cutover is implemented; unsupported changes fail closed. M1
and M2 remain partial. Company mapping, translations, full analytic-account
behavior, and Odoo parity stay unknown; real cutover remains blocked.

### Analytic-plan child identity and checkpoint tracer (M2 slice, partial)

Odoo 20 `account.analytic.plan.parent_id` references another plan and uses
`ondelete='cascade'`; its `root_id` is computed from the ancestor path
(`addons/analytic/models/analytic_plan.py:27-40,124-130`, source commit
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`). This fixture-only extension
creates one child level under an already mapped root. The supplied source
parent record ID is resolved only through an existing plan mapping for the same
installation and model. The generated `BigInt` parent identity is stored in a
fixed self-referencing FK; equal source and target numbers do not establish a
mapping. Additive migration `20261129020000_analytic_plan_parent` uses
`ON DELETE RESTRICT`, an intentional physical difference from Odoo's cascade;
no plan-delete behavior or equivalence is claimed.

The existing fixture request contract treats an omitted or blank `parentRef` as
an assertion that the source plan is a root, not as an unknown reference.
There is no production extractor that proves source-field completeness; a future
extractor must not turn an unread parent into this root assertion.

Child rows, mappings, their batch checkpoint, and links to both source
identities commit atomically. Reruns reuse the row. Missing or foreign-source
parents, a parent first appearing in the same batch, deeper hierarchy, and
reparenting retain the unconverted source value as evidence against the child
and block its scope. An omitted root reference on an attempted promotion is
recorded as `{"parentRef":null}`; a supplied blank string stays exact.
Conflicting duplicate source identities retain every distinct proposed parent
value, with an explicit kind for an omitted root assertion. Distinct blank root
assertions for the same source identity also retain both raw values and block
the scope, even though each individual blank asserts a root.
Later quarantine of the parent invalidates its dependent child checkpoints;
it does not quarantine the child identity or an unrelated checkpoint. The
installation lock serializes the operations; deterministic tests cover both
orders and one simultaneous run does not prove all interleavings.

The account tracer still accepts only mapped root plans: a child reference is
preserved against the account and blocked, pending full ancestor dependency
tracking. No root-id field, plan reparent or line movement, multi-level
hierarchy, production importer, authorization, or real cutover is implemented.
M1 and M2 remain incomplete and Odoo parity remains unknown.

Evidence: the first public-seam child test was red with
`MigrationValidationError: plan hierarchy is not supported`, then green at
1 pass / 0 fail. A duplicate-parent evidence regression was red at 0 / 1 when
the first proposed value was lost, then green at 1 / 0. The parent-FK catalog
test was red before its named observation and probe existed, then green with
`RESTRICT` and Prisma `P2003`. Tests are in
`packages/addon-analytic/tests/migration-plan-child*.integration.ts` and
`packages/pkg-db/tests/migration-catalog.integration.ts`. All 31 migrations
published before this child slice remain unchanged.

### Migration text input validation (M1/M2 partial)

PostgreSQL text and JSONB cannot safely represent a zero byte, and UTF-8
encoding can silently replace an unpaired JavaScript surrogate. Migration
metadata, plan inputs, and account inputs containing those invalid strings now
fail before a database write, using static `MigrationPreflightError` or
`MigrationValidationError` diagnostics without echoing the input. No
unrepresentable value is replaced or marked complete; its source remains
untouched. Well-formed Unicode names still round-trip. The public-seam
`migration-text-input.integration.ts` sweep first reported 1 pass / 16 fail for
zero-byte cases, then 17 pass / 0 fail after the guard; a source identity with
an unpaired surrogate also reproduced a false successful checkpoint before its
guard. The final sweep passed 25 / 25 with 85 assertions. The source identity
was synthetic and the fixture disposable.

### Typed unresolved source evidence (M1/M2 partial)

Additive migration `20261129030000_typed_migration_evidence` adds a separate
typed-evidence table without changing or copying the existing untyped evidence
rows. Discovery reads both tables, so earlier untyped evidence remains blocking;
its missing kind is reported as `legacy-untyped`, not invented. New rows retain
the exact source value and a kind that distinguishes an omitted root assertion,
a literal parent reference, an account plan reference, an account company
reference, and general source evidence. In particular, the literal string
`{"parentRef":null}` is not conflated with an omitted parent.

The new typed table does not put raw evidence text in a B-tree index, so a long
PostgreSQL-representable value is retained rather than causing an index-size
failure before checkpoint invalidation. The old table and its index stay
unchanged. Exact value-and-kind deduplication is performed under the existing
installation-wide transaction lock. Unlike the old table's indexed constraint,
the new table has no database-level uniqueness constraint on that unbounded
text; the guarantee applies to the concrete public operations that take the
lock, not arbitrary direct SQL. Empty and whitespace-only unresolved values
are preserved as evidence rather than treated as absent.

Independent reviews found that the initial child candidate could lose evidence
for a 16 KiB parent value, conflate a literal sentinel with an omitted root, or
drop an earlier blank variant. The three public-seam regressions were red at
0 / 3 and green after this change. The follow-up suite also checks concurrent
identical replay and equal account plan/company values with distinct kinds.
Evidence is in
`packages/addon-analytic/tests/migration-parent-evidence.integration.ts` and
`packages/addon-analytic/tests/migration-evidence-review.integration.ts`. The
owned upgrade fixture checks the complete pinned migration inventory, deploys
the first 32 migrations with Prisma from an owned temporary staging directory,
inserts synthetic old evidence and a checkpoint, then deploys the remaining
migrations. `packages/pkg-db/tests/legacy-public-upgrade.integration.ts` checks
the Prisma migration ledger and verifies the upgraded row blocks the public
migration operation and invalidates its old checkpoint.

**Fixture safety rework; independent review findings resolved:** the earlier
loopback-port design allowed a later connection to reach a rebound port. The
regression in `packages/pkg-db/tests/migration-unowned-socket.test.ts`
reproduced a `CREATE DATABASE` attempt against a fake socket before the fix. The
migration fixture now runs a local Linux container with no network and no
published port. PostgreSQL exposes a Unix socket through a fresh, owner-only
parent directory. Database creation and Prisma deploy/diff run inside the
verified container; Prisma uses the caller's Bun executable, mounted read-only
with the project. The host Prisma client and legacy seeder use the private Unix
socket. The fake socket receives no connection; fake-Docker tests refuse
changed socket or runtime mounts, network, directory permissions, or socket
directory before database creation. Both runtime bind mounts now use
`bind-recursive=readonly,bind-propagation=rprivate`, which Docker applies on
kernels that support it and refuses otherwise. Fake-Docker regressions in
`packages/pkg-db/tests/migration-fixture-bootstrap.test.ts` refuse a rejected
recursive mount or a changed read-only/propagation state before database
creation.

This boundary assumes the current OS user and local Docker daemon are trusted:
it does not defend against another process with the same user or Docker access.
The comparison fixture now creates its two synthetic databases and runs its
seven cases through `@odoo/pkg-db/comparison` inside a verified container with
no network or published port. Its fake-Docker regressions refuse a non-isolated
network, a writable project mount, an unsupported recursive mount, and a changed
read-only/propagation state before database creation. The former host-TCP schema
gate is retired. The committed
`packages/pkg-db/scripts/isolated-schema-gate.sh` owns a fresh PG19 container,
checks the local default Docker context, container identity, network isolation,
absence of published ports, and recursive read-only mounts before any write. It
requires exactly 34 applied migrations and drift 0, then runs the 50 ordinary
schema suites inside that container. The two self-owning suites run separately
in CI. These fixture changes are still limited to the documented trust boundary
and are not proven on other operating systems.

The endpoint check requires the named database, `public` schema, Unix socket,
and writable session. A child test supplies hostile PostgreSQL session, TLS,
encoding, and URL environment values. Replication mode is refused before Docker
runs. Bootstrap and upgrade cleanup failures preserve both errors and report
the container identity, run label, and directory for ownership-checked recovery.
Prisma subprocesses use an environment allowlist and disable automatic `.env`
loading. The pinned inventory checks SQL contents for the first 34 migrations,
and the staged legacy history is checked again before deploy.

### Wide migration keys and evidence batches (M1/M2 partial)

Additive migration `20261129040000_wide_migration_keys` replaces the tracer's
full text-key B-tree indexes with partial indexes. The partial indexes retain
database uniqueness when the indexed text totals at most 2,000 bytes. Longer
source identities, installations, scopes, and batch keys stay exact in their
columns; named fixture operations compare them under the installation-wide
transaction lock. For keys outside the partial indexes, uniqueness is an
application guarantee of these operations, not a database constraint. Direct
SQL or a writer that bypasses the lock can create duplicate long keys; this
design is not approved for a production importer.

The old untyped evidence table and all 33 prior migration files stay unchanged.
Distinct parent proposals are collected once per source identity; evidence is
deduplicated by complete value and kind and inserted in bounded groups inside
the same transaction. No hash or truncation substitutes for source text.
Public-seam regressions first reproduced PostgreSQL index-size errors for a
16 KiB scope and source ID, the rejection of empty evidence, completion for
distinct blank root assertions, and transaction timeout for large conflicting
batches. Tests now cover 40,000 distinct plan and account references, 30,000
repeated valid replays, 5,000 new valid mappings, concurrent wide-key replays,
and checkpoint invalidation. The operations read an installation's mappings,
evidence identities, and checkpoint identities for exact in-memory comparison,
instead of issuing an unbounded parameter list or one indexed lookup per item.
This costs memory and scans that are unmeasured on large installations. Bulk
writes are chunked inside a `ReadCommitted` transaction with a 30-second
timeout; the installation lock remains in force. An execution error is a failed
run; a prior checkpoint alone does not prove that a later failed attempt or
cutover is complete. The tested quarantine cases include 40,000 distinct source
identities in one batch.

An expected plan or account ID must match a mapping that existed before the
batch; a duplicate later in the same batch cannot validate an ID by coincidence.
The two public-seam cases in
`packages/addon-analytic/tests/migration-expected-identity.integration.ts` were
red before the guard and passed after it. Both passed again on the isolated
socket fixture; the fixture rework still awaits independent review.

At earlier commit `ce7e95e`, under Bun `1.4.6-canary.1+618c2546e`, the analytic
integration suite passed 152 / 152 with 683 assertions in 22 files, and the
database integration suite passed 160 / 160 with 778 assertions in 52 files.
All 34 migrations deployed on
an owned disposable PG19 fixture and schema drift exited 0. Format, lint,
boundaries, uncached typecheck, unit tests, and build passed. CI for this
follow-up has not been observed. No real data was migrated. M1 and M2 remain
partial; production import, executor-crash recovery, and cutover remain blocked.

After the session, ledger, and large-batch fixes, the same local gates passed:
159 / 159 analytic integration tests with 713 assertions in 23 files;
161 / 161 database integration tests with 718 assertions in 52 files; and
100 / 100 `pkg-db` unit tests. The fixture again deployed all 34 migrations
with drift 0. CI for these later fixes has not been observed.

On the current socket candidate, 161 / 161 analytic integration tests passed
with 721 assertions in 24 files. A fresh isolated schema gate deployed all 34
migrations, found no schema drift, and passed 154 / 154 tests with 702
assertions in 50 files. The separate migration catalog and staged legacy upgrade
suites passed 7 / 7 with 16 assertions in two files. The isolated comparison
fixture passed all seven cases. CI and independent review remain open.

### Isolated schema-test runner and recursive read-only fixture mounts

Odoo 20 has no equivalent test harness; this entry records a test-only safety
difference, not a product-behavior claim. The old `SCHEMA_TEST_DATABASE_URL`
guard accepted a plain loopback TCP URL without proof, and CI deployed schema
history over an unowned, host-published service port that a later process could
rebind. That path is closed. `packages/pkg-db/tests/test-database.ts` now
requires a runner-issued proof bound to the full container id, fixture password,
and port. It also requires the process to run as root from `/fixture-bun`, with
the container hostname, PostgreSQL PID 1, and `POSTGRES_PASSWORD` matching that
proof. It refuses `localhost`, remote hosts, URL options, and non-`odoo_test`
databases, and is used only by tests. The runner invokes this real guard after
ownership inspection and before `createdb`; matching caller-supplied strings on
the host fail before a client is constructed. The retired local gate at
`/tmp/opencode/odoo-isolated-schema-gate.sh` and its local candidate now refuse
to run; the committed runner is
`packages/pkg-db/scripts/isolated-schema-gate.sh`.

The runner creates a fresh disposable PG19 container, checks the local default
Docker context and unix socket, checks the full container id, run label,
`none` network, empty port bindings, and recursive read-only runtime mounts, and
then creates the shadow database. Prisma deploy must report exactly 36
migrations and a complete, non-rolled-back ledger of 36 before `migrate diff`
runs; drift must report `No difference detected`. The runner derives its test
inventory from `package.json`, requires that it equal the on-disk integration
suite set, excludes exactly the two self-owning fixture suites, and requires the
remaining 50 suites. It runs deploy, diff, and those 50 suites inside the
verified container. The two omitted suites run separately in CI through their
owned fixture seam. The runner removes its owned scratch directory on success
and failure. No production API changed, no host-published port is used,
and no fixture grant, database URL, or host endpoint is exposed to a caller.

The direct-invocation boundary trusts the current OS user and local Docker
administrator. The kernel checks refuse an ordinary host process even when its
URL, proof, and password strings match, but they do not claim to resist a
malicious same-user actor or Docker administrator who can reproduce the
container context. Docker inspection and use are separate operations, so a
trusted administrator changing ownership, network, ports, or mounts after an
inspection remains a time-of-check/time-of-use risk. Missing runtime facts,
unsupported recursive mount propagation, a changed container identity or
label, a published port, or a non-isolated network all fail closed before
`createdb`, migration deploy, or suite writes.

**Retired 30 Nov 2026 — historical evidence below.** The exact first-party asset
installer described in this dated entry was replaced by the SHA-pinned
`oven-sh/setup-bun` `canary` channel; see
[Canary CI runtime switch](#canary-ci-runtime-switch-30-nov-2026). Asset
`806649343` now returns HTTP 404. The digests, revisions, counts, and claims in
this section remain evidence of the earlier slice, not statements about current
CI.

The migration and comparison fixture inspectors require both `RW=false` and
`Propagation=rprivate`, matching their requested mounts; fake inspect data with
shared propagation is refused before database creation. At the time of that
slice, both CI workflows installed Bun with
`.github/scripts/install-pinned-bun.sh` instead of following the floating canary
channel or passing a strict semver to `setup-bun`.

At the pinned `oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6`,
`src/download-url.ts` maps a strict semver to release tag `bun-v${version}`. The
GitHub release API and direct download URL both returned 404 for
`bun-v1.4.6-canary.1+618c2546e` and `bun-v1.4.6-canary.1`; npm registry queries
for that version of `bun` and `@oven/bun-linux-x64` also returned 404. The
upstream `canary` tag currently points at a different git commit, so restoring
it would not be an exact pin. The first-party GitHub release asset
`806649343` (`bun-linux-x64.zip`) has API digest
`sha256:72009759babe8da9005b05a477e68434eb8c3efc1b53c7d5bc7c07b0bc806523` and
currently contains the exact build. The installer pins that asset id plus the
archive digest, extracted binary digest
`b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77`, and full
revision `1.4.6-canary.1+618c2546e`. It refuses any mismatch before adding the
binary to `GITHUB_PATH`. Those four literals are readonly in the script; no
`PINNED_BUN_*` environment value can replace the asset id, digests, or revision
in the CI installation contract. A negative regression supplies hostile override
values and proves the real asset and revision still govern. Digest and revision
enforcement is tested with a temporary script copy whose literals are substituted,
so fake-curl and fake-unzip tests need no mutable production pin values. The
mutable canary release remains the upstream source; the pin is the immutable asset
id and content digests, and CI fails closed if upstream replaces or retires that
asset. The `ci.yml` change filter now includes `.github/scripts/**`; a regression
checks that an installer-only change still selects the gates job. This is CI-only
infrastructure; no production contract or `packageManager` value changed.

Status: implemented and locally verified; CI workflow was updated but CI itself
was not observed. Migration disposition: test-only infrastructure, no real data
migrated, no cutover approved. Evidence under pinned Bun
`1.4.6-canary.1+618c2546e` in a clean environment: the committed runner reported
`34 migrations found`, `APPLIED_MIGRATIONS 34`, `No difference detected`, and
154 pass / 0 fail with 702 assertions in 50 files; the two separate suites
reported 7 pass / 0 fail with 16 assertions; the comparison live suite and
bootstrap regressions reported 6 pass / 0 fail; the migration bootstrap and
socket regressions reported 16 pass / 0 fail; the schema URL guard reported
15 pass / 0 fail; the nine fake-Docker runner regressions reported 9 pass / 0
fail. The local Python gate harness reported 6 pass / 0 fail against the
committed runner. Red was observed for the comparison recursive-mount regression
before its implementation, for the migration recursive-mount regression before
its implementation, for the URL proof guard against the old implementation, and
for rejected recursive mounts, wrong migration counts, incomplete ledgers, and
untrusted temporary parents in the fake-Docker loops. All 34 `migration.sql`
files remain byte-for-byte identical to `ce7e95e`; the concatenated sha256 is
`41a704e5998fab4bf37eeaf37f9ca80e6774eb53eb9d5edc44610daaf9b00dfc` in both
trees. The final follow-up's combined guard, runner and fixture regressions passed
47 / 47 with 166 assertions; it also verified scratch removal on success,
owned setup failure, and changed mount state. A fresh runner-like installation
with `env -i PATH=/usr/local/bin:/usr/bin:/bin` downloaded first-party asset
`806649343`, verified both digests, wrote a fresh `GITHUB_PATH`, and executed
both `bun --revision` and `bunx --revision` as
`1.4.6-canary.1+618c2546e`. A second fresh install supplied hostile
`PINNED_BUN_*` values and still installed asset `806649343` at that revision.
The installer creates `bunx` and `bunpm` symlinks;
without `bunx`, the clean-PATH `bun run lint` generated-client check was red with
`prisma generate failed: undefined`, and it became green after the symlinks. Seven
pinned-installer and workflow regressions passed 7 / 0 with 35 assertions,
including hostile environment override refusal, archive-digest and
binary-digest refusal, full-revision refusal, substituted-literal enforcement,
and installer-only path-filter selection.
Limits: other operating systems, real cutover, production import,
executor-crash recovery, Odoo parity, and CI execution remain unknown or blocked;
if upstream retires the pinned asset, CI fails closed and needs re-approval.

Direct-invocation guard follow-up (30 Nov 2026): the host regression drives the
real `connectTestClient` path in a child process with a mocked client factory.
It first went red at 13 pass / 1 fail: matching synthetic URL and proof strings
reached the factory. After the guard change, the same seam refused before the
factory ran; the final focused guard and fake-Docker runner regressions passed
27 / 27 with 81 assertions. The fake-Docker cases cover changed container id,
label, network, published port, writable or shared-propagation mounts, rejected
recursive mounts, migration count and ledger gaps, and guard-before-write
ordering. The real committed runner then created a fresh ownership-verified
PG19 container with no published port, applied 35 migrations, reported drift 0,
and passed 154 / 154 tests with 702 assertions in the retained 50 ordinary
suites. The two self-owning suites passed 7 / 7 with 16 assertions, all pkg-db
unit tests passed 140 / 140 with 404 assertions, analytic integration passed
161 / 161 with 721 assertions, and currency integration passed 44 / 44 with 436
assertions. All 35 baseline `migration.sql` files are byte-identical to
`bb3c6d6df590c43b0d4b4e21cf6b9f5da135c633`.

These runs used the pre-existing pinned Bun binary
`1.4.6-canary.1+618c2546e` with SHA-256
`b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77`; the
first-party asset endpoint currently returned 404, so no replacement artifact
was accepted. An initial owned-runner attempt stopped at test typechecking
because the generated Prisma client was absent; generation with placeholder
URLs fixed the local setup without a database connection. No host or unowned
database was contacted, no GitHub Actions run was observed, and no production
import or cutover was performed.

### res.currency source identity and checkpoint tracer (fixture-only, partial)

Odoo 20 stores `res.currency.name` as the required unique ISO code and a required `symbol`. Its ORM computes `decimal_places`, applies defaults, and manages rates and multi-company behavior. This fixture-only slice is an intentional physical difference, not Odoo parity: a real target `Currency` row receives only the exact supplied `sourceCode` and `sourceSymbol`, with no normalization, Odoo default, rate, company, partner, label, computed field, or business behavior. Source: `odoo-old/odoo/addons/base/models/res_currency.py:51-94`; target: `packages/pkg-db/prisma/models/locale.prisma`. Status: implemented for synthetic data only; omitted source fields stay unclaimed.

A distinct legacy identity is source installation + Odoo model + source record ID. Additive migration `20261129050000_res_currency_identity` adds `MigrationCurrencyMapping` with a real generated-`BigInt` FK to `Currency` under `ON DELETE RESTRICT`. It carries the same partial identity/uniqueness and source-scope index pattern as the existing tracers, so long keys remain exact and are compared under the installation lock; that is a fixture trust boundary, not a production uniqueness design. The currency row, mapping, checkpoint, and checkpoint-identity links commit in one transaction. An expected canonical id verifies only a mapping that existed before the batch; an equal generated number on a new row or on a different legacy identity is refused. A code collision with an unrelated currency, a conflicting duplicate source identity, and every unresolved source value are retained as exact evidence, block the affected scope, and invalidate only checkpoints claiming that identity. No numeric equality infers identity. The owned-fixture grant, disposable-mode preflight, installation lock, version checks, replay hash, quarantine, and blocked-scope provenance are reused. A second transaction-scoped currency lock permits one fixture currency batch per database at a time, even across installations, so cooperating tracers cannot race on a code. This limits throughput and does not protect writers outside this fixture operation. Approved public seams are `commitResCurrencyBatch` and its request/result types at `@odoo/pkg-db/migration`, and `migrateResCurrencyBatch` at the new `@odoo/addon-base` entrypoint. The only catalog additions are the named observations `currencyMappingFor`, `currencyFor`, and `currencyRelationContract`; no raw client, transaction, callback, resolver, company importer, or generic database access is exposed.

Evidence under pinned Bun `1.4.6-canary.1+618c2546e`: the first public-seam run was red at 0 pass / 1 fail before the seam existed; an intermediate run was red at 15 pass / 1 fail because the test expected rejection while a code collision returned a quarantined result. Before the follow-up fixes the focused suite passed 18 / 0 with 101 assertions in 3 files. The committed isolated schema runner reported 35 migrations, `APPLIED_MIGRATIONS 35`, drift 0, and 154 pass / 0 fail with 702 assertions in the retained 50 ordinary suites; the two self-owning fixtures reported 7 pass / 0 fail with 16 assertions; the unchanged analytic integration suite reported 161 pass / 0 fail with 721 assertions in 24 files. `bun fmt`, `bun run lint`, `bun run lint:boundaries`, and `bun check` passed. Every one of the 34 prior `migration.sql` files remains byte-identical to base `3e5a69ab`; the 35-file checksum is `c22a9f68dcdb29b40104394190c3da1cc5b89315b8ef64cbff70b11db14d4343`. Database-backed integration and schema runs used newly created, ownership-verified disposable PG19 fixtures with no published host port; static checks did not use PostgreSQL fixtures. No ambient URL, existing database, snapshot, real data, production import, or cutover was touched. Migration disposition: fixture-only script needed and implemented inside approved seams; no real data migrated. Cutover remains blocked pending rewrite readiness, an approved cutover, verified backup/restore, explicit source and target validation, and a freeze of writes to the old system. The addon-base integration command ran locally; no GitHub Actions run was observed and no workflow change had yet been made.

Follow-up fixture evidence: the first regression run was red at 1 pass / 9 fail; changed mapped code or symbol was checkpointed, collision evidence lost the supplied symbol (including when code and symbol text matched), and a cross-installation code race raised a uniqueness error. Duplicate cases from that run were consolidated. A same-batch numeric-coincidence test was also red (0 pass / 1 fail) when the pre-batch mapping guard was temporarily replaced with a same-batch lookup; the guard was restored. The test derives its expected ID from a fresh fixture and verifies sequence advancement after rollback. The five-file currency suite then passed 28 / 0 with 170 assertions; after adding mapping-preservation checks it passed 28 / 0 with 172 assertions. It covers independent code and symbol changes, typed evidence and replay, preserving an unrelated owner, code races between installations, late checkpoint invalidation, and the numeric coincidence. Changed mapped content takes quarantine precedence over the replay hash check; an unrelated change to a completed batch still requires verification. A later public-seam regression found that empty or whitespace-only supplied code and symbol were rejected before changed-value evidence could be written. The guard now accepts representable text unchanged, including blank strings, while rejecting zero bytes and unpaired surrogates before writes; changed blank values are retained as typed evidence. The corresponding blank-change tests were red at 0 / 2 before the fix; the final five-file currency gate passed 32 / 0 with 192 assertions under the pinned Bun revision. On the final code, the isolated schema gate applied 35 migrations with drift 0 and passed 154 / 0 tests; the two self-owning fixture suites passed 7 / 0, and the analytic suite passed 161 / 0 in 24 files. Odoo behavior for blank code or symbol remains unknown. Fixture results do not establish Odoo parity, external-writer concurrency safety, or cutover readiness.

CI wiring follow-up: `.github/workflows/ci.yml` now runs all currency integration suites with `env -i`, no ambient database URL, `--no-env-file`, `--check`, and a concurrency cap of two. The suites use newly owned, network-isolated PG19 fixtures with no published host port. The approved runner-seam regression in `packages/pkg-db/tests/currency-ci.test.ts` parses the workflow, executes the actual step with a stub and synthetic ambient settings, and checks the suite inventory. It was red at 1 pass / 1 fail before the step existed, then green at 2 pass / 0 fail. These are local results; no GitHub Actions run was observed.

Currency review follow-up: conflicting proposals now retain each exact code/symbol pair as a JSON array in additional `currency-conflict` evidence alongside the individual typed values. Duplicate identical pairs remain idempotent; distinct pairings, special characters, blank strings, prior mappings, and checkpoint invalidation are covered through the existing fixture seam. A new identity whose code or symbol is empty or whitespace-only is now quarantined without creating a currency, mapping, or completed checkpoint; changed blank values on an existing mapping remain evidence rather than a validation error. This conservative fixture policy supersedes the earlier blank-creation behavior described above; Odoo's exact blank behavior is unknown. Collision detection now queries only submitted distinct codes in parameterized chunks of at most 500 while retaining the installation and database-wide fixture locks and the transaction timeout. The paired-provenance regression was red at 0 pass / 1 fail before paired evidence was added; the blank-creation regressions also failed before quarantine was added. A large-input case covers collisions in three chunks, duplicate proposals, exact near-matches, and wide text; it passed before and after the bounded-query change, so it is behavioral coverage, not a red test of query shape.

Final local verification of this follow-up used pinned Bun `1.4.6-canary.1+618c2546e`: the exact currency CI command passed 38 / 0 with 330 assertions in five files; the CI/runner regressions passed 11 / 0 with 50 assertions; all pkg-db unit tests, including those regressions, passed 137 / 0 with 383 assertions; the isolated schema runner applied all 35 migrations with drift 0 and passed 154 / 0 with 702 assertions in 50 files; the two self-owning suites passed 7 / 0 with 16 assertions; and analytic integration passed 161 / 0 with 721 assertions in 24 files. The formerly order-dependent expected-ID and collision cases each passed when selected alone (1 / 0 each). Database-backed integration and schema runs used newly owned, network-isolated fixtures without an ambient database URL. The CI/runner guards used stubs or file inspection, not PostgreSQL fixtures; formatting, lint, dependency boundaries, and type checking also used no PostgreSQL fixtures and passed. All 34 pre-existing migration SQL files were compared byte-for-byte against `3e5a69ab`; the 35-migration inventory checksum remains `c22a9f68dcdb29b40104394190c3da1cc5b89315b8ef64cbff70b11db14d4343`. These fixture results do not establish Odoo parity or external-writer safety; no GitHub Actions run, production import, or cutover is claimed.


Wide-code and quarantine-replay review: a redacted owned-PG19 probe of a 12,000-byte high-entropy code observed a Prisma `P2039` program-limit/index-row error with no mapping, checkpoint, or typed evidence; a 3,000-byte high-entropy code produced a 3,016-byte row against the 2,704-byte maximum for the `Currency_code_key` B-tree index. A 2,600-byte high-entropy code and a compressible 12,000-byte code succeeded in that probe, so byte length alone is a conservative policy, not the database's exact acceptance rule or an Odoo length limit. New synthetic identities with codes over 2,000 UTF-8 bytes are now quarantined before creation, retaining their exact code, symbol, and JSON pair; no code is truncated or normalized. An already mapped, unchanged identity is not rejected solely by this new-identity policy. Odoo's corresponding length and blank behavior remain unknown.

When recorded evidence already identifies a submitted currency as quarantined, a replay now also records its newly supplied exact code, symbol, and pair in the submitted scope. Scope-wide blocking alone does not attach evidence or blocked-scope provenance to unrelated identities. Same- and cross-scope replay, duplicate and identical pairs, blank and wide values, escaped control text, unaffected identities and checkpoints, and idempotence are covered at the existing fixture seam.

Both mapping and code lookups now select only submitted identities or codes in sequential parameterized groups of at most 500 values and 64,000 bytes measured over their individual JSON-encoded strings. A single larger value is sent intact in its own group; installation parameters and SQL framing are not included in that byte budget. This bounds individual lookup groups, not total input, process memory, evidence/JSON expansion, or the shared installation-wide evidence and checkpoint scans. The fixture-wide lock still serializes one currency batch per database and cannot protect external writers. Resource exhaustion, the transaction timeout, or PostgreSQL text limits can still prevent evidence persistence; failed transactions must not be described as successful quarantine or cutover readiness.

Local red-green evidence under pinned Bun `1.4.6-canary.1+618c2546e`: the oversized-code test was red at 0 pass / 1 fail with zero evidence before the guard, including a deterministic high-entropy recheck with the new guard temporarily disabled; the same- and cross-scope replay tests were red at 0 / 2 before recorded-identity preservation, and the escaped multi-item replay was red at 0 / 1 with only three of six expected evidence rows. The focused new suites passed 6 / 0 with 106 assertions. The updated CI integration command now runs seven currency files and passed 44 / 0 with 436 assertions; the CI/runner guards passed 11 / 0 with 50 assertions; pkg-db unit tests passed 137 / 0 with 383 assertions; the 50-suite isolated schema gate applied 35 migrations with drift 0 and passed 154 / 0 with 702 assertions; the two self-owning suites passed 7 / 0 with 16 assertions; and analytic integration passed 161 / 0 with 721 assertions in 24 files. Format, lint, dependency boundaries, and type checking passed. All 35 migration SQL files remain byte-identical to `81c9c7e`, including all 34 files from base `3e5a69ab`; the 35-file inventory checksum remains `c22a9f68dcdb29b40104394190c3da1cc5b89315b8ef64cbff70b11db14d4343`. Database-backed integration and schema runs used newly owned, network-isolated fixtures without an ambient database URL. The CI/runner guards used stubs or file inspection, not PostgreSQL fixtures; formatting, lint, dependency boundaries, and type checking also used no PostgreSQL fixtures. No GitHub Actions run, real import, or cutover is claimed.

### res.partner source identity tracer (fixture-only, partial)

Odoo 20 defines partner name, type, active, company, hierarchy, location,
industry, and salesperson fields in `odoo/addons/base/models/res_partner.py:301-375`.
Its commercial partner is computed and, for a root, is the partner itself
(`res_partner.py:395-398,602-608`; pinned source commit
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`). This slice is only a synthetic
projection, not an implementation or proof of that Odoo behavior. It accepts
only an explicitly nonblank name, type `contact`, explicit boolean-or-null
`isCompany` and `active`, null company, parent, country, state, industry and
salesperson references, a commercial reference equal to the same source record
ID, and an empty deferred list. Supplied scalar values, including nulls, are
written exactly; no Odoo or target default is inferred. Unrepresented fields are
not claimed migrated: callers must supply deferred evidence for any such known
value. In particular, a non-null company reference is quarantined, not replaced
with null. Odoo's full partner behavior and a future jointly owned
company/partner cycle remain unknown; no company importer or resolver is added.

Additive migration `20261129060000_res_partner_identity` adds a legacy identity
mapping from source installation, model, and record ID to the real generated
`Partner.id` with `ON DELETE RESTRICT`. The fixture-only partial indexes and
exact, installation-locked comparisons follow the existing identity tracer;
the canonical Partner schema is not redesigned. The partner insert and its
generated self-FK update, mapping, checkpoint, and dependency identity commit
in one transaction, or all roll back. An expected partner ID verifies only a
mapping present before that batch; names and equal numbers never infer identity.
Only the named public migration operations and partner catalog observations are
added; no raw client, transaction, callback, importer, or resolver is exposed.

Unsupported or changed scalar and reference values, and every deferred field,
are retained as typed evidence with field/encoding and whole-item provenance;
affected identities and scopes are blocked and dependent checkpoints are
invalidated. Deferred `raw` is a string with the explicitly supplied
`json-text` or `base64-bytes` encoding. The snapshot retains its exact raw
representation, deferred order and repeated elements; malformed encodings,
missing fields, zero bytes and unpaired surrogates are refused before writes
with static diagnostics. A supplied expected BigInt in a quarantined whole-item
snapshot is tagged and recorded as decimal text. Evidence rows that are exact
duplicates are idempotent, while distinct item pairings and duplicate elements
inside a source item remain in its whole-item snapshot. Replay records new
snapshots for an already quarantined identity, even in a different scope;
scope-wide blocking alone does not attach evidence to unrelated identities.

Red/green evidence: the first public-seam root/self-FK test was red at 0 pass /
1 fail because `migrateResPartnerBatch` was absent, then green at 1 pass / 0
fail with 7 assertions. The red was a missing-interface test, not a live Odoo
oracle or a pre-implementation SQL failure. The owned PostgreSQL fixture tests
observe the mapping FK's `RESTRICT` rule through the read-only catalog, not a
delete probe; rollback tests inspect the absence of rows, mappings and
checkpoints after a later expected-ID failure. A later regression for three
conflicting items with two expected-ID associations was red at 0 / 1 with
only two item snapshots, then green at 1 / 0 with five assertions; the conflict
path now retains all distinct whole-item associations. The isolated schema runner
applied all 36 migrations, reported drift 0, and passed 154 / 0 tests with 702
assertions in the 50 ordinary suites.

Final local gates used Bun `1.4.6-canary.1+618c2546e`: the partner integration
command passed 24 / 0 with 223 assertions in five files; currency passed 44 / 0
with 436 assertions in seven files; analytic passed 161 / 0 with 721 assertions
in 24 files; and the two separately owned schema suites passed 7 / 0 with 16
assertions. The pkg-db unit command passed 139 / 0 with 391 assertions in 21
files. The partner/currency CI and schema-runner guards passed 13 / 0 with 58
assertions. Format, lint including generated-client check, package boundaries,
and uncached typecheck passed. All 35 earlier `migration.sql` files matched
`bb3c6d6df590c43b0d4b4e21cf6b9f5da135c633` byte-for-byte; the 36-migration
inventory checksum is `d0bee6c265bd692fc6535e48fb92c9fa37c80963a8044515ef744895a69ef44b`.

Database-backed integration and schema tests used newly created, ownership-
verified PG19 fixtures with no network or host-published port and no ambient
database URL. The pkg-db unit command also includes an owned isolated comparison
fixture, in addition to stubbed and static tests. The CI/runner guard tests use
file inspection and stubs, not PostgreSQL. The workflow explicitly names all
partner suites under an isolated environment and concurrency cap, and its guard
checks the on-disk suite inventory and executes the workflow step with a stub.
These are local results; no GitHub Actions run, real import, or cutover is claimed.

One self-owning schema-suite attempt timed out at the default five-second limit
during fixture cleanup (6 pass / 1 fail). Docker subsequently reported container
`f37623fd73f681ddd899eb1d47638663d82390cd0bc00c0c86a479550ab57772` absent.
Its private scratch root `/tmp/opencode/odoo-pg-HPXCRx` remained with inodes
`13707390` through `13707394`; a socket and its lock remained below it, but no
PostgreSQL data files were found. On 30 Nov 2026, a separate worker removed the
path through fresh ownership-checked recovery after verifying the empty/stale
socket artifacts, the absent container, no `fuser` holders, and no matching
`lsof +L1` entries. The original inode ownership proof from the stopped test was
lost and was not recovered. This cleanup trusts the current OS user and local
Docker administrator; it does not prove that a same-user actor was prevented.
The stopped-grant case then passed alone (1 / 0), and both self-owning suites
passed at concurrency one (7 / 0). This is a local timeout and cleanup
limitation, not a CI result.

During final checks the default `bun` changed to stable `1.4.4+38afee6c8`, and
one lint attempt recursively invoked the package script until `E2BIG`. The
checks were repeated with a private copy of the exact pinned binary, verified
against SHA-256 `b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77`
and its full revision. The global Bun installation was not changed by this task.

Limitations: each installation is serialized by the fixture advisory lock.
Submitted mapping lookups use groups of at most 500 values and 64,000 bytes of
individual JSON-encoded strings; one larger value is sent intact. Installation
parameters and SQL framing are outside that budget. Evidence and checkpoint
scans, total input, memory, JSON expansion and throughput remain unbounded or
unmeasured, and the transaction timeout is 30 seconds. The partial indexes do
not protect long keys against external writers; resource exhaustion, timeout or
PostgreSQL text limits can prevent evidence persistence, in which case the
transaction fails rather than reporting quarantine. No 2,000-byte currency
code policy is applied to unindexed Partner.name. The fixture boundary trusts
the current OS user and local Docker daemon. Real import, executor recovery,
Odoo parity and production cutover are not established. A real cutover stays
blocked until rewrite readiness, an approved cutover, verified backup/restore,
source and target validation, and a freeze of source writes.

### Integrated feature branch verification (30 Nov 2026)

This branch combines the independently accepted partner tracer
(`91600c780bfccd3056a1cf896d9586102d93cd1b`) and schema proof guard
(`97127f737996c1181cf5e8abf33c603c65266e97`) with no new public contract,
schema design, test seam, or behavior. Four files overlapped. The guard's
fake-Docker regressions and guard-before-write ordering in
`packages/pkg-db/tests/schema-gate.test.ts` were retained, with the fake
inventory set to 36 migrations and the wrong-history cases set to 35 so they
still fail before drift. The runner keeps the guard call before `createdb`
and the 36-migration deploy, ledger, and `APPLIED_MIGRATIONS` checks. The
coverage map and this ledger keep both features; current-state counts say 36,
while earlier 34/35 counts stay as historical evidence of prior slices.

Integrated local gates used the pre-existing pinned Bun binary at
`/tmp/opencode/partner-bun.LuT2tl8L/bun`, revision
`1.4.6-canary.1+618c2546e`, SHA-256
`b813d051a32ddfc78b2828ea56383e00b5302beb068167ef8c6c56fb7980de77`. The
first-party asset endpoint still returned 404, so no replacement artifact was
accepted and the global Bun installation was not changed. Dependencies were
installed from the local cache with `bun install --frozen-lockfile --offline`;
Prisma client generation used placeholder URLs only, with no database
connection. `bun run format:check` (227 files), `bun run lint` plus the
generated-client check, `bun run lint:boundaries` (208 modules, 729
dependencies), `bunx turbo run check --force` (6/6 packages, zero cached),
and `git diff --check HEAD` all passed. No new `ponytail:` marker was
introduced.

The focused CI/runner guard command over `partner-ci`, `schema-gate`,
`test-database`, `currency-ci`, `pinned-bun`,
`migration-history-guard`, and `generate-check` passed 49 / 49 with 154
assertions in seven files. All `@odoo/pkg-db` unit tests passed 142 / 142 with
412 assertions in 21 files. The committed isolated runner, invoked with an
`env -i` allowlist and a disposable ownership-verified PG19 container with no
published host port, reported `36 migrations found`, `APPLIED_MIGRATIONS 36`,
`No difference detected`, and 154 / 154 tests with 702 assertions in the
retained 50 ordinary suites. The two self-owning suites passed 7 / 7 with 16
assertions at concurrency one. Partner integration passed 24 / 24 with 223
assertions in five files, currency integration 44 / 44 with 436 assertions in
seven files, and analytic integration 161 / 161 with 721 assertions in 24
files.

All 35 earlier `migration.sql` files stayed byte-identical to
`bb3c6d6df590c43b0d4b4e21cf6b9f5da135c633`; the 36th partner migration
matches its accepted commit, and the 36-file inventory checksum remains
`d0bee6c265bd692fc6535e48fb92c9fa37c80963a8044515ef744895a69ef44b`.
Every database-backed command used a newly owned, network-isolated fixture
with no host-published port and no ambient database URL; no unowned database
was contacted. These are local results only: no GitHub Actions run, Odoo
parity, production import, or cutover is claimed. The runner boundary still
trusts the current OS user and local Docker administrator, and inspection and
use remain separate operations.

### Canary CI runtime switch (30 Nov 2026)

Odoo 20 has no Bun CI bootstrap. Status: implemented and locally verified on the
new canary revision; actual GitHub Actions execution has not been observed.
Migration disposition: CI-only infrastructure, no real data migrated, no
production contract, packageManager, or lockfile change, and no cutover.

**Decision and rule conflict, recorded truthfully.** Mandatory team
`github-actions` rule #1 requires a Bun-native `ci.yml` to provision with
`oven-sh/setup-bun@v2` and `bun-version-file: package.json`, so the runtime
comes from `packageManager`/`devEngines` and never a hand-typed tag. For this
task the user decided to override that version-file guidance and pass the
`canary` channel explicitly through the action. No rule patch was proposed, no
human approval exists, and the team rule was not changed. The action itself
remains full-SHA pinned with a trailing version comment, per the supply-chain
rule.

**Why the old pin was retired.** The first-party asset `806649343` recorded in
the dated pin entry above now returns HTTP 404 (verified directly against the
GitHub release asset API). The current canary release exposes asset
`810423529`: archive SHA-256
`7d037c686ae2a7c02c29dc196d36a5f50d9be4b4064687d8b48bf95edb138b3d`, extracted
binary SHA-256
`6707122743ff51ffb2afa1ae9d1afafa594d90029ccee1cc5a6f1a4bb4e91d58`,
`bun --version` `1.4.6`, and `bun --revision`
`1.4.6-canary.1+1099a5e1a`. That revision is newer and different than the
`1.4.6-canary.1+618c2546e` used for every earlier gate; cross-revision parity
is not assumed.

**Changed files.** Both `.github/workflows/ci.yml` and
`.github/workflows/force-gate.yml` now install Bun with
`uses: oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 # v2` and
`bun-version: canary`; timeouts, env allowlists, checkout pinning, isolated
fixture steps, and the uncached force gate are unchanged. The explicit action
input governs CI, not `packageManager`. `.github/scripts/install-pinned-bun.sh`
and its seven now-false tests in `packages/pkg-db/tests/pinned-bun.test.ts`
were removed. The new approved-seam regression
`packages/pkg-db/tests/setup-bun-ci.test.ts` parses both workflows and refuses
a missing SHA pin, missing `# v2` comment, strict semver, version file, mutable
action tag, or any installer path; `schema-gate.test.ts` was updated to require
the setup-bun pin. The `ci.yml` code filter already contains
`.github/workflows/**`, so workflow changes still select gates; no filter edit
was needed. The regression was red before the workflow change at 14 pass / 3
fail (72 assertions), then green at 17 pass / 0 fail (96 assertions) in the two
files.

**Floating-channel tradeoff.** setup-bun `canary` is a floating channel: a
future upstream release changes the CI runtime without this repository's
approval. Exact reproducibility from the retired asset/revision pin is
intentionally traded for channel availability; this is not a claim of an
immutable pin. Local gates were rerun with the newly verified canary binary,
not the retired one; a GitHub Actions run with this input has not yet been
observed.

**Gate evidence on the new revision** (binary SHA-256
`6707122743ff51ffb2afa1ae9d1afafa594d90029ccee1cc5a6f1a4bb4e91d58`,
`bun --revision` `1.4.6-canary.1+1099a5e1a`; every command used an `env -i`
PATH/HOME/CI/TMPDIR allowlist with a new disposable directory and no ambient
database URL): `bun install --frozen-lockfile --offline`, Prisma generation
with placeholder URLs, `bun run format:check` (227 files),
`bun run lint` plus the generated-client check (197 files),
`bun run lint:boundaries` (208 modules, 726 dependencies), and
`bunx turbo run check --force` (6/6 packages, zero cached) all passed.
The focused CI/runner guards over `partner-ci`, `schema-gate`,
`test-database`, `currency-ci`, `setup-bun-ci`, `migration-history-guard`,
and `generate-check` passed 46 / 0 with 150 assertions in seven files; all
`pkg-db` unit tests passed 139 / 0 with 408 assertions in 21 files. The
committed isolated runner, using a newly owned, ownership-verified PG19
container with `none` network, recursively read-only mounts, and no published
host port, reported `36 migrations found`, `APPLIED_MIGRATIONS 36`,
`No difference detected`, and 154 / 0 tests with 702 assertions in the 50
ordinary suites. The two self-owning suites passed 7 / 0 with 16 assertions;
partner integration 24 / 0 with 223 assertions in five files; currency
integration 44 / 0 with 436 assertions in seven files; and analytic integration
161 / 0 with 721 assertions in 24 files. `git diff --check HEAD` passed. All
35 earlier `migration.sql` files remain byte-identical to base `bb3c6d6` by
git blob id (concatenated SHA-256
`a2cd2ca25f03e3da69c4f74828325340812a359849a1f7ccd80ac2c2272218b9`
in both trees); the 36th matches accepted commit `8919965`, and the
36-file inventory concatenation hashes to
`36a74bc2db326667b9a45d91ad087c9c644d7934a826ee9b915c099d0e58af32`.
Every database-backed command created and removed its own fixture; no unowned
database, ambient URL, real source data, snapshot, credential, production
import, or cutover was used.

Limits: GitHub Actions execution on the canary channel, other operating
systems, Odoo parity, external-writer concurrency, and real cutover remain
unobserved or blocked.

### CI trusted temp root follow-up (30 Nov 2026)

Odoo 20 has no equivalent CI harness. Status: implemented and locally verified;
CI has not yet been rerun green. Migration disposition: CI-only infrastructure,
no real data migrated, no production contract change, and no cutover.

PR #31 run `46339360025`, job `141587163173`, failed at `Isolated schema gate`
with `Refusing an untrusted temporary directory.` The workflow set
`TMPDIR="${RUNNER_TEMP:-/tmp}"`. On runner-8,
`RUNNER_TEMP=/home/xiro/github-runners/runner-8/_work/_temp`; its parent
`/home/xiro/github-runners/runner-8/_work` was mode `0775`, uid `1000`, and
group-writable without the sticky bit. The trusted-temp guard walked that parent
and correctly rejected it. Bun canary `1.4.6-canary.1+1099a5e1a` was installed
correctly; this was not a Bun installation failure.

The gates job now creates `/tmp/odoo-ci-tmp` with `install -d -m 0700` and all
five isolated `env -i` steps (schema gate, two owned suites, analytic, currency,
and partner) set `TMPDIR="/tmp/odoo-ci-tmp"` instead of inheriting
`RUNNER_TEMP`. The guard is unchanged. The 36-migration runner, 50 ordinary
suites, two owned suites, no published port, recursive read-only mounts,
ownership rechecks, SHA-pinned setup-bun canary action, and timeouts are
unchanged.

The approved CI/runner regression in
`packages/pkg-db/tests/ci-temp.test.ts` parses the workflow and executes every
isolated step with command stubs under a fake runner tree whose `_work` parent
is mode `0775` and non-sticky. It was red at 6 fail / 14 pass across the new CI
temp tests and existing schema-runner tests, then green at 28 / 0 with the
partner, currency, and setup-bun guards. The negative schema-runner case still
refuses a private temp directory below a group-writable non-sticky parent before
Docker runs.

Local evidence used Bun `1.4.6-canary.1+1099a5e1a` (binary SHA-256
`6707122743ff51ffb2afa1ae9d1afafa594d90029ccee1cc5a6f1a4bb4e91d58`) and
`env -i PATH=/home/xiro/.bun/bin:/usr/local/bin:/usr/bin:/bin HOME=... CI=true
TMPDIR=/tmp/odoo-ci-tmp`; the temp root was newly created mode `0700`, uid
`1000`. Format check passed on 228 files, lint and generated-client check on
198 files, boundaries on 209 modules / 732 dependencies, and typecheck on all
six packages. The focused CI/runner and fixture guards passed 53 / 0 with 181
assertions in eight files; all pkg-db unit tests passed 146 / 0 with 439
assertions in 22 files. The committed runner reported 36 migrations,
`APPLIED_MIGRATIONS 36`, `No difference detected`, and 154 / 0 tests with 702
assertions in the 50 ordinary suites. The two owned suites passed 7 / 0 with 16
assertions; partner passed 24 / 0 with 223 assertions; currency passed 44 / 0
with 436 assertions; and analytic passed 161 / 0 with 721 assertions. Every
database-backed command used a newly owned, network-isolated PG19 fixture with
no published host port and no ambient database URL. `git diff --check` passed,
all 35 prior migration SQL files stayed byte-identical to base `bb3c6d6`, and
the diff added no new Ponytail debt marker. No GitHub Actions success is claimed.

### Modern schema rewrite: base core (migration `20261128390000_modern_base_core`)

The identity, timestamp and closed-selection rows in the six modern-rewrite sections below are recorded as decisions in `docs/adr/0003-identity-columns-replace-bigserial.md`, `docs/adr/0004-timestamptz-replaces-timestamp.md` and `docs/adr/0005-check-constraints-for-closed-selections.md`.

Covers the models in `identity`, `locale`, `banking`, `partners`, `access_rules`,
`metadata` and `base_sequences` (21 models with an `id`). Storage maps:
`packages/pkg-db/docs/schema-foundation-map.md` and
`schema-sequences-product-extensions-map.md`. Test evidence:
`packages/pkg-db/tests/base-core-modern.integration.ts` (constraint behavior on the
migrated database) and `base-core-modern-upgrade.integration.ts` (populated
pre-migration schema, replayed to `20261128380000_base_stock_movement`, then
upgraded). Every change below is a rewrite decision, not Odoo behavior. The migration
is non-destructive and fails before changing anything when a preflight finds rows
the new constraints would reject.

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| Identity feasibility pilot | `id` is an `int4` serial column. | A scratch migration converted `Currency.id` to `GENERATED ALWAYS AS IDENTITY`; `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code` on PostgreSQL 19.0 with Prisma 7.10.1 reported no difference. The scratch migration was deleted. | Passed, so identity is adopted for slices 1-6. See the next row. |
| Generated ids | Serial column with an owned sequence. | Every `id` column in this slice is `GENERATED ALWAYS AS IDENTITY`. The migration drops the default and the owned sequence and restarts the identity after the larger of `max(id)+1` and the old sequence position, so ids that were handed out and later deleted are not reused. The Prisma schema keeps `BigInt @default(autoincrement())`. An explicit `id` now needs `OVERRIDING SYSTEM VALUE`. | Implemented and tested (identity flag, rejection with SQLSTATE `428C9`, counter ahead of seeded data). Tests that created rows with explicit ids through Prisma now insert those rows with raw SQL. Existing deployments importing legacy ids must use `OVERRIDING SYSTEM VALUE`. |
| Timestamps | Naive UTC `timestamp` columns. | All `created_at` and `updated_at` columns in the slice are `timestamptz(6)`. Existing values are read as UTC (`AT TIME ZONE 'UTC'`), so each instant is preserved. | Implemented and tested (column types, round trip under a non-UTC session zone, upgrade preserves instants). |
| Closed selections | Python selection, stored as `varchar`, checked by the ORM only. | `CHECK (col IN (...))`, added `NOT VALID` and validated in the same migration after a preflight. NULL stays allowed. Columns: `Country.name_position`, `Country.postal_requirement`, `Currency.position`, `Language.direction`, `Language.time_format`, `Language.week_start`, `Language.grouping`, `RecordSequence.implementation`. | Implemented and tested. Closed means no `selection_add` for that field in `odoo-old/addons` (scanner output `scripts/scan-odoo-addons.py --all`). Odoo does not enforce these in SQL, so data written by custom code can now be rejected. The test helper `ui-test-helpers.ts` used `'HH:mm:ss'` and `'3'` for a language; it now uses Odoo's `'%H:%M:%S'` and `'[3,0]'`. |
| Open selections left as strings | `Partner.type` is extended by `l10n_es_edi_facturae`; `ir.access` `operation` has no static value list; `Language.date_format` is computed. | No CHECK on `Partner.type`, `AccessRule.operation`, `Language.date_format`. | Evaluated, not adopted: addons extend or compute the values. Evidence: scanner output. |
| `Country.code` | `CHECK (length(code) = 2 and upper(code) = code)` | The `NOT VALID` check is validated after a preflight. | Implemented and tested. See "SQL naming and country-code check". `NOT ENFORCED` evaluated, not adopted. |
| Sequence date ranges | `UNIQUE(sequence_id, date_from, date_to)` only. `ir_sequence.py` has no overlap or order check. | `EXCLUDE USING gist (sequence_id WITH =, daterange(date_from, date_to, '[]') WITH &&)` (needs `btree_gist`) and `CHECK (date_from <= date_to)`. The migration aborts if existing ranges overlap or are reversed. | Intentional stricter rule, implemented and tested; `prisma migrate diff` stays clean with the exclusion constraint. PostgreSQL 18 `WITHOUT OVERLAPS` needs one range column, so it does not apply to two date columns. Odoo behavior for overlapping ranges: unknown (it picks the first match with `limit=1`). |
| `CurrencyRate` | `_unique_name_per_day` is `UNIQUE (currency_id, company_id, name) NULLS NOT DISTINCT` (`res_currency.py:433`). | `CurrencyRate_scope_date_key` already is `UNIQUE (currency_id, company_id, effective_date) NULLS NOT DISTINCT` (since `20261128070000_foundation`) and is unchanged. The table stores one `effective_date`, not a range, so `WITHOUT OVERLAPS` does not apply. | Evaluated, no change needed. Odoo's second index (`name DESC`) is a physical duplicate and is not mirrored. |
| Foreign-key indexes added | Not compared index by index. | Added: `User.sale_team_id`, `Country.currency_id`, `CurrencyRate.company_id`, `ClearingLabel.country_id`, `PartnerBankAccount.region_id`, `PartnerBankAccount.clearing_label_id`, `Company.currency_id`, `Partner.industry_id`. | Implemented; these columns are used by `ON DELETE` actions and joins. `prisma migrate diff` and an index-name test cover them. No query-plan measurement was made. |
| Redundant indexes | n/a | None found in this slice. | Reviewed. |
| `NOT NULL` and invariant checks | Many columns are nullable in Odoo, including `active`, `create_date`, `write_date`. | Unchanged. | Considered, not applied: the Prisma schema, the reference profile (`odoo-reference-core.md`) and existing tests keep these nullable, and none proves a safe `NOT NULL`. |
| `NOT ENFORCED` constraints | n/a | Not used. | Evaluated, not adopted: no rule in this slice must be documented without enforcement. |
| Test-only changes | n/a | Tests that created `ProductVariant` rows with explicit ids through Prisma (a table converted by the next migration) now insert them with raw SQL and `OVERRIDING SYSTEM VALUE`. | `stock.integration.ts`, `package-quant.integration.ts`, `stock-movement.integration.ts`. |

### Modern schema rewrite: technical metadata and products (migration `20261128400000_modern_technical_product`)

Covers the models in `technical_metadata`, `attachments`, `units`, `products` and
`product_pricing` (25 models with an `id`). Storage maps:
`schema-technical-metadata-map.md`, `schema-attachment-map.md`, `schema-uom-map.md`,
`schema-product-map.md`. Tests: `technical-product-modern.integration.ts` and
`technical-product-modern-upgrade.integration.ts` (replayed to
`20261128390000_modern_base_core`, then upgraded). Same preflight and non-destructive
rules as the base-core migration.

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| Generated ids | Serial column. | `GENERATED ALWAYS AS IDENTITY` for every `id` column in the slice, with the same restart rule as the base-core migration. | Implemented and tested. Identity pilot result is recorded in the base-core section. |
| Timestamps | Naive UTC. | `created_at`, `updated_at` and `ProductPricelistItem.start_date`/`end_date` are `timestamptz(6)`; values are read as UTC. `ProductSupplierInfo` `start_date`/`end_date` stay `date`. | Implemented and tested. |
| Closed selections | ORM-only check. | CHECK added for `ModelMetadata.state`, `ModelFieldMetadata.state`, `ModelFieldMetadata.translate`, `ModelFieldMetadata.on_delete`, `ProductTemplate.type`, `ProductAttribute.create_variant`, `ProductAttribute.display_type`, `ProductPricelistItem.applied_on`, `ProductPricelistItem.base`, `ProductPricelistItem.compute_price`. | Implemented and tested. Each has no `selection_add` in `odoo-old/addons` (scanner output). |
| Open selections left as strings | `ProductTemplate.service_tracking` is extended by `sale_project`, `event_product`, `repair` and others; `Attachment.attachment_type` by `cloud_storage`; `ModelFieldMetadata.field_type` (`ttype`) by `base_sparse_field`; `ModelFieldMetadata.index` has no static list. | No CHECK. | Evaluated, not adopted. Evidence: scanner output; `technical-product-modern.integration.ts` inserts an extended value into `service_tracking` and `attachment_type`. |
| `ProductPricelistItem` dates | `date_start`/`date_end` are datetimes. | The rewrite columns are timestamps and become `timestamptz(6)`. The rewrite adds no range constraint. Odoo's `_check_date_range` rejects `date_start >= date_end` in the ORM (`product_pricelist_item.py:382`); that rule is not added. | Considered, not applied: not proven safe for existing data. |
| Redundant indexes dropped | n/a | Dropped `ModelFieldMetadata_technical_model_name_idx` (prefix of the unique key `technical_model_name, name`), `ModelFieldSelection_field_id_idx` (prefix of `field_id, value`), `ProductTemplateAttributeValue_line_id_idx` (prefix of `line_id, value_id`), and `ProductUnit_barcode_idx` (partial copy of the unique `barcode` index). | Implemented; reads covered by the unique indexes keep their plan. No query-plan measurement was made. |
| Foreign-key indexes added | n/a | Added `ProductCategory.company_id` and `ProductTemplate.currency_id`. | Implemented. |
| `NOT NULL` and invariant checks | Nullable in Odoo. | Unchanged. | Considered, not applied (same reason as base core). |
| `NULLS NOT DISTINCT` | n/a | No unique key in this slice changed. | Considered, not applied: NULL semantics of each Odoo unique definition in this slice were not re-verified; behavior is unchanged. |

### Modern schema rewrite: UI and actions (migration `20261128410000_modern_ui_actions`)

Covers the models in `actions`, `cron`, `defaults`, `embedded_actions`, `filters_exports`, `menus`, `views` and `report_paperformat` (16 models with an `id`; facet and relation tables keyed by `action_id` or composite keys keep their keys). Storage maps: `schema-actions-map.md`, `schema-cron-map.md`, `schema-ui-report-filter-export-map.md`, `schema-embedded-actions-defaults-map.md`. Tests: `ui-actions-modern.integration.ts` and `ui-actions-modern-upgrade.integration.ts` (replayed to `20261128400000_modern_technical_product`, then upgraded). Same preflight and non-destructive rules as the base-core migration.

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| Generated ids | Serial column. | `GENERATED ALWAYS AS IDENTITY` for the 16 `id` columns, restart rule as in base core. Facet tables (`ActionWindow`, `ActionServer` etc.) use `action_id` as key and have no `id`. | Implemented and tested. Prisma drift check clean (see base-core pilot). |
| Timestamps | Naive UTC. | Every `created_at`, `updated_at`, `CronJob.next_call`, `last_call`, `first_failure_date` and `CronTrigger.call_at` is `timestamptz(6)`; values are read as UTC. | Implemented and tested (`ui-actions-modern-upgrade` checks `next_call`, `last_call`, `call_at`). |
| Closed selections | ORM-only check. | CHECK added for `Action.binding_type`, `ActionWindow.target`, `ActionUrl.target`, `ActionClient.target`, `ActionServer.update_m2m_operation`, `.update_boolean_value`, `.evaluation_type`, `ActionTodo.state`, `CronJob.interval_type`, `View.mode`, `ReportPaperFormat.orientation`. | Implemented and tested. None has `selection_add` in `odoo-old/addons` (scanner output over all addon dirs; `mail` re-declares `ir.cron.interval_type` and `ir.actions.server.evaluation_type` with `tracking=True` only). |
| Open selections left as strings | `ActionServer.state` (extended by `mail`, `sms`), `ActionServer.usage` (`base_automation`), `ActionReport.report_type` (`base_report_wkhtmltox`, `base_report_paper_muncher`), `View.type` (`mail`, `web_hierarchy`), `View.technical_usage` (`mail`, `mass_mailing`), `ActionWindowView.view_mode` (`mail`, `web_hierarchy`). `ReportPaperFormat.format` uses a callable list. | No CHECK. | Evaluated, not adopted. Evidence: scanner output; `ui-actions-modern.integration.ts` inserts extended values for `View.type`, `View.technical_usage` and `ActionReport.report_type`. |
| ADR 0002 facet invariant | `Action.type` names the one concrete facet. | Unchanged. The rule "exactly one facet row matching `type`" spans two tables, so it is not a per-row expression. `Action.type` stays open because addons add action classes. | Considered, not applied. Stays in the service layer (ADR 0002). |
| Translated JSON shape | Translated `Char`/`Html`/`Text` are stored as a jsonb language dictionary. | CHECK `col IS NULL OR jsonb_typeof(col) = 'object'` on `Action.name`, `Action.help`, `ActionReport.print_report_name`, `EmbeddedAction.name`, `Menu.name`, `View.arch_db`. Other Json columns in the slice: none. | Implemented and tested (`ui-actions-modern` rejects string and array values; upgrade test fails loudly on a string name). Source: `translate=True`/`xml_translate` in `ir_actions.py`, `ir_ui_menu.py`, `ir_ui_view.py`, `ir_embedded_actions.py`, `ir_actions_report.py`. Does not check keys or value types inside the dictionary. |
| Redundant index dropped | n/a | `ActionWindowView_action_id_idx` (prefix of unique `action_id, view_mode`). | Implemented; no query-plan measurement. |
| Foreign-key indexes added | n/a | `SavedFilter.action_id` (the existing composite starts with `model_name`), `ViewCustom.view_id` (the existing composite starts with `user_id`). | Implemented. |
| `NOT NULL` and invariant checks | Nullable in Odoo or ORM-only. | Unchanged, for example `CronJob.active`, `ActionServer.sequence`, `View.type`. | Considered, not applied: the reference profiles do not show the columns as `NOT NULL`, and existing upgrade seeds omit them. |
| `NULLS NOT DISTINCT` | n/a | No unique key changed. `Action.path` stays NULLS DISTINCT: many actions have no path. | Considered, not applied. |

### Modern schema rewrite: mail (migration `20261128420000_modern_mail`)

Covers `mail`, `mail_activity`, `mail_notification` and `mail_relations` (8 models with an `id`; relation tables keep composite keys). Storage maps: `schema-mail-foundation-map.md` and the notification/activity sections of `docs/DIFF.md`. `Role` (res.groups) and `MailRole` (`res.role` from the mail addon) stay separate tables; nothing here links them. Tests: `mail-modern.integration.ts` and `mail-modern-upgrade.integration.ts` (replayed to `20261128410000_modern_ui_actions`, then upgraded).

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| Generated ids | Serial column. | `GENERATED ALWAYS AS IDENTITY` for `MailMessageSubtype`, `MailMessage`, `MailFollower`, `MailMail`, `MailRole`, `MailActivityType`, `MailActivity`, `MailNotification`. | Implemented and tested. |
| Timestamps | Naive UTC. | `created_at`, `updated_at`, `MailMessage.date`, `MailMail.scheduled_date` and `MailNotification.read_date` are `timestamptz(6)`; read as UTC. `MailActivity.date_deadline` and `date_done` stay `date`. | Implemented and tested. |
| Closed selections | ORM-only check. | CHECK on `MailActivityType.delay_unit`, `.delay_from`, `.decoration_type`, `.kpi_provider_visibility`, `MailMail.failure_type` and `MailNotification.notification_status`. | Implemented and tested. No `selection_add` for these in `odoo-old/addons` (scanner output). `mail.mail.failure_type` is not extended; `sms`, `sms_twilio` and `snailmail` extend `mail.notification.failure_type`, not the mail one. |
| Open selections left as strings | `MailMessage.message_type` (`sms`, `snailmail`), `MailNotification.notification_type` (`sms`, `snail`) and `.failure_type` (`sms`, `sms_twilio`, `snailmail`), `MailActivityType.category` (`calendar`), `MailActivity.technical_usage` (`hr`). `MailMail.state`, all `res_model`/`model` columns and `priority`-like fields are open by decision. | No CHECK. | Evaluated, not adopted. `MailMail.state` has no `selection_add` in `odoo-old/addons` but stays open because the plan keeps mail `state` extensible for addons outside the scanned tree. `mail-modern.integration.ts` inserts extended values. |
| Translated JSON shape | Translated fields are jsonb language dictionaries. | CHECK `col IS NULL OR jsonb_typeof(col) = 'object'` on `MailMessageSubtype.name`, `.description` and `MailActivityType.name`, `.summary`, `.default_note`. | Implemented and tested. Source: `translate=True` in `mail_message_subtype.py`, `mail_activity_type.py`. |
| `Role` vs `MailRole` | Two models. | Unchanged and separate. | Unchanged; see "Notification, activity, and mail role storage". |
| Redundant indexes dropped | n/a | `mail_message_model_res_id_idx` (prefix of `model, res_id, id`), `mail_followers__res_model_index` (prefix of the unique `res_model, res_id, partner_id`), `mail_notification__res_partner_id_index` (prefix of the composite starting with `res_partner_id`). | Implemented; no query-plan measurement. |
| Foreign-key indexes added | n/a | `MailMessage.record_company_id`, `MailActivityType.suggested_next_type_id`, `.default_user_id`, `.default_role_id`, `MailNotification.author_id` (the existing author index is partial on failure statuses). | Implemented. |
| `NOT NULL` and invariants | Nullable in Odoo or ORM-only. | Unchanged. Existing CHECKs on `MailNotification` and `MailActivity` stay. | Considered, not applied. |
| `NULLS NOT DISTINCT` | n/a | `MailFollower` unique `res_model, res_id, partner_id` stays NULLS DISTINCT: Odoo's SQL unique treats NULL `res_id` as distinct and `0` is the valid sentinel. | Considered, not applied. |

### Modern schema rewrite: sales team and UTM (migration `20261128430000_modern_sales_utm`)

Covers `sales_team` and `utm` (8 models with an `id`: `SalesTeam`, `CrmTeamMember`, `CrmTag`, `UtmCampaign`, `UtmStage`, `UtmMedium`, `UtmSource`, `UtmTag`; `TeamFavoriteUser` and `UtmTagRel` keep composite keys). Storage maps: `schema-sales-team-map.md`, `schema-utm-map.md`. Tests: `sales-utm-modern.integration.ts` and `sales-utm-modern-upgrade.integration.ts`; the `sales-team-tag-constraint` tests are unchanged and pass.

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| Generated ids | Serial column. | `GENERATED ALWAYS AS IDENTITY` for the 8 `id` columns, restart rule as in base core. | Implemented and tested. Prisma drift check clean. |
| Timestamps | Naive UTC. | `created_at` and `updated_at` are `timestamptz(6)`; values are read as UTC. | Implemented and tested (`sales-utm-modern-upgrade`). |
| Closed selections | n/a | None: neither addon declares a stored selection column in the mapped models. | Nothing to apply. |
| Translated JSON shape | Translated fields are jsonb language dictionaries. | CHECK `col IS NULL OR jsonb_typeof(col) = 'object'` on `SalesTeam.name`, `CrmTag.name`, `UtmCampaign.title`, `UtmStage.name`, `UtmTag.name`. | Implemented and tested. Source: `translate=True` in `crm_team.py`, `crm_tag.py`, `utm_campaign.py`, `utm_stage.py`, `utm_tag.py`. |
| Foreign-key indexes added | n/a | `SalesTeam.user_id`, `UtmCampaign.user_id`, `UtmCampaign.stage_id`. | Implemented. |
| Redundant indexes dropped | n/a | None found. | Checked by prefix comparison of all indexes and keys. |
| `NOT NULL` and invariants | Nullable in Odoo or ORM-only (`active`, `sequence`, `color`). | Unchanged. | Considered, not applied: reference profiles show them nullable and upgrade seeds omit them. |
| `NULLS NOT DISTINCT` | n/a | No unique key changed. | Considered, not applied. |

### Modern schema rewrite: stock (migration `20261128440000_modern_stock`)

Covers `stock`, `stock_warehouse`, `stock_quant` and `stock_movement` (11 models with an `id`: `StockLocation`, `StockLot`, `StockWarehouse`, `StockStorageCategory`, `StockPackageType`, `StockPackage`, `StockQuant`, `StockPickingType`, `StockPicking`, `StockMove`, `StockMoveLine`; the three relation tables keep composite keys). Storage maps: `schema-stock-map.md`. Tests: `stock-modern.integration.ts` and `stock-modern-upgrade.integration.ts`; the move-line consume-direction and uniqueness tests are unchanged in intent and pass.

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| Generated ids | Serial column. | `GENERATED ALWAYS AS IDENTITY` for the 11 `id` columns, restart rule as in base core. | Implemented and tested. Prisma drift check clean. |
| Timestamps | Naive UTC. | Every `created_at`, `updated_at`, `StockQuant.in_date`, `StockPicking.scheduled_date`, `.date_deadline`, `.date_done`, `StockMove.date`, `.date_deadline` and `StockMoveLine.date` is `timestamptz(6)`; read as UTC. `date` columns (`StockLocation.last_inventory_date`, `StockPackage.pack_date`, `StockQuant.inventory_date`) are unchanged. | Implemented and tested (`stock-modern-upgrade`). |
| Closed selections | ORM-only check. | CHECK on `StockLocation.usage`, `StockWarehouse.reception_steps` and `.delivery_steps`, `StockStorageCategory.allow_new_product`, `StockPackageType.package_use`, `StockPickingType.move_type`, `.create_backorder` and `.reservation_method`, `StockPicking.move_type`, `StockMove.procure_method`. | Implemented and tested. None has `selection_add` in `odoo-old/addons` (grep of `selection_add` for these field names). Values copied from `stock/models/*.py`. A future addon that extends one of them must drop its CHECK in its own migration. |
| Open selections left as strings | `StockPickingType.code` (extended by `mrp`, `repair`, `stock_dropshipping`), `StockPicking.state`, `StockMove.state`, `StockMoveLine.state`, `.priority` on pickings and moves. | No CHECK. | Open by decision for state and priority; `code` has `selection_add` in `odoo-old/addons`. Tested (`open stock selections stay unconstrained`). |
| Translated JSON shape | Translated fields are jsonb language dictionaries. | CHECK on `StockPickingType.name`. | Implemented and tested. |
| Quantity and dimension types | `numeric` quantities, `float8` package dimensions. | Unchanged: quantity columns stay unbounded `numeric`, `StockPackageType` dimensions and `StockPackage.shipping_weight` stay `float8`. | Kept as in the base stock migrations; asserted in `stock-modern.integration.ts`. |
| Redundant indexes dropped | n/a | `stock_location__parent_path_index` (prefix of `stock_location_parent_path_id_idx`), `stock_move__product_id_index` (prefix of `stock_move_product_location_index`). | Implemented; no query-plan measurement. |
| Foreign-key indexes added | n/a | `StockLocation.warehouse_id`, `StockLot.location_id`, `StockWarehouse` company, partner, stock/input/QC/output/pack location, `StockStorageCategory.company_id`, `StockPackageType.sequence_id`, `StockQuant.user_id`, `StockPickingType` source/destination/allocated location, warehouse, sequence, `StockPicking` source/destination location and user, `StockMove.uom_id`, `.warehouse_id`, `StockMoveLine.uom_id`, `.package_id`. | Implemented. Each speeds the parent-delete FK check (`RESTRICT`/`SET NULL`/`CASCADE`); costs write overhead on those tables. |
| `NULLS NOT DISTINCT` on quants | Odoo creates no unique key on `stock.quant` (`quant-ref-pg17.txt`): duplicates are allowed and the quant uniqueness is enforced by code. | No unique key added. | Unknown whether a NULLS NOT DISTINCT key would match Odoo's quant merge rules (lot, package and owner NULL handling); not applied. Other unique keys (`barcode, company_id`, `name, company_id`) keep NULLS DISTINCT: unchanged behavior. |
| `NOT NULL` and invariants | Nullable in Odoo or ORM-only (`active`, `sequence`, `state`). | Unchanged. | Considered, not applied: the reference profile shows them nullable and existing seeds omit them. |
| Test-only changes | n/a | Tests that created rows with explicit ids through Prisma now relax the identity column inside their own rolled-back transaction (`tests/explicit-ids.ts`); warehouse tests use the valid `ship_only` delivery step; the `stock.integration.ts` catalog test no longer lists the dropped index. | Test-only. |

### Port stack: slice S1, kernel and platform (migrations `t00_base__*` to `t3_*`)

Covers 18 addons of S1 (15 own tables, 3 add only sidecar tables) and records the table-less `base_setup` in the tier registry. 49 tables arrive (42 models with an `id` and 7 relation tables), 8 sidecar tables carry S1 extension columns, and 16 `base` columns are added to `Company`, `Country` and `User`. Storage map: `schema-kernel-platform-map.md`. Tests: `kernel-platform.integration.ts`, `kernel-platform-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and skipped items: `s1/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area                                      | Odoo 20                                                                                                                                                          | Rewrite                                                                                                                                                                                                                                                  | Status and evidence                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migration layout                          | One DDL pass per installed addon.                                                                                                                                | One migration directory per addon, named `t<tier>_<addon>__<name>` (ADR 0006); declared tiers and dependencies are in `prisma/addons.json` and `tests/addon-tiers.test.ts` checks folders, names and dependency order.                                   | Implemented and tested. Prisma applies directories in text order, so tiers 0 to 9 sort correctly; tier 10 and above would sort before tier 2. Open for a later slice (see `decisions.md`).                                                                                                                                         |
| New tables                                | 51 reported missing for S1 (`missing-tables-report.csv`).                                                                                                        | 49 ported. `html_editor.converter.test` and `.sub` are test fixtures and are not ported.                                                                                                                                                                  | Implemented. Table set confirmed against the live capture (`c1-tables.txt`, all 51 exist).                                                                                                                                                                                                                                        |
| Generated ids, timestamps                 | Serial ids, naive UTC timestamps.                                                                                                                                | `GENERATED ALWAYS AS IDENTITY` ids on the 42 `id` tables, `timestamptz(6)` for every datetime (ADR 0003, 0004). New tables are empty, so no restart or conversion step is needed.                                                                       | Implemented and tested (`kernel-platform.integration.ts`).                                                                                                                                                                                                                                                                        |
| Audit columns                             | `create_uid`, `write_uid`, `create_date`, `write_date` on every model.                                                                                           | `created_at` and `updated_at` only, as in the earlier slices. `UserLog.user_id` and `PasskeyKey.user_id` keep the user that Odoo stored in `create_uid` because the row has no other owner.                                                              | Implemented. Who created or last wrote a row is not recorded for other S1 tables; whether that matters for import or audit is unknown.                                                                                                                                                                                            |
| Column names                              | `model`, `module`, `module_id`, `company`, `user`, `report_tables_id`, relation columns such as `onboarding_onboarding_id`.                                      | `model_id`, `addon_id`, `company_id`, `template_user_id`, `region_id` (`res_city.state_id`), `pkcs_password`, `user_settings_id`, `table_design`, `onboarding_id`, `step_id`, `progress_id`, `progress_step_id`, `tour_id`, `account_id`, `printer_id`, `report_id`. FK columns end in `_id`.                                              | Implemented. Each mapping is in `odoo-name-map.json`. Odoo names were not required.                                                                                                                                                                                                                                               |
| Closed selections                         | ORM-only check.                                                                                                                                                  | CHECK on `Addon.state` and `.license`, `Asset.directive`, `LogEntry.type`, `MailServer.smtp_encryption`, `UserDeletion.state`, `Company.font` and `.table_design`, `OnboardingProgress.onboarding_state`, `OnboardingProgressStep.step_state`, `TourStep.tooltip_position`, `Certificate.content_format`, `IapAccount.state`, `Printer.type`, `PopulateJob.operation`. | Implemented and tested. Values from the source; each field has no `selection_add` in `odoo-old/addons` (scanner `extends_selection`). `Addon.state` and `Asset.directive` values come from module constants and were read by hand.                                                                                     |
| Open selections left as strings           | `MailServer.smtp_authentication` (extended by `google_gmail`, `microsoft_outlook`), `Certificate.scope` (extended by four `l10n_es_edi_*` addons).                 | No CHECK.                                                                                                                                                                                                                                                | Open because an addon extends them. Tested (`Certificate.scope` accepts a new value).                                                                                                                                                                                                                                             |
| Translated columns                        | jsonb language dictionaries.                                                                                                                                     | `jsonb_typeof(col) = 'object'` CHECK on every translated column (19 columns).                                                                                                                                                                            | Implemented and tested.                                                                                                                                                                                                                                                                                                           |
| Source constraints                        | `_sql_constraints` and `models.Constraint`.                                                                                                                      | Kept as unique indexes or CHECK: `MailServer` certificate needs TLS, populate blueprint definition, populate job record count and create-without-domain, `UserApiKey` and `TotpDevice` index length 8, and every UNIQUE listed in the storage map.       | Implemented and tested.                                                                                                                                                                                                                                                                                                           |
| Expression unique indexes                 | `UNIQUE INDEX (onboarding_id, COALESCE(company_id, 0))` and the same for progress steps.                                                                         | Two partial unique indexes each: one where `company_id IS NOT NULL`, one where it `IS NULL`.                                                                                                                                                             | Same uniqueness rule. Prisma can express partial but not expression indexes, so the drift gate sees both. Tested.                                                                                                                                                                                                               |
| Indexes                                   | `index=True` and `models.Index` per field.                                                                                                                       | Kept for the S1 columns, including the two partial indexes on `UserDeviceLog`. Foreign keys that Odoo leaves unindexed are indexed where the parent-delete check needs it.                                                                                 | Implemented. No query-plan measurement.                                                                                                                                                                                                                                                                                           |
| Sidecar tables                            | Addon columns on core tables (`ir_attachment.original_id`, `ir_model_fields.serialization_field_id`, `res_partner` address and geolocation columns, `res_country.enforce_cities`, `res_users` tour, TOTP and Microsoft columns). | Eight sidecar tables keyed by the core primary key (ADR 0006): `AttachmentOriginal`, `ModelFieldSerialization`, `PartnerAddressDetail`, `PartnerGeolocation`, `CountryAddressSetting`, `UserTourSetting`, `UserTotpState`, `UserMicrosoftToken`.         | Implemented and tested. Reads need a join. Odoo recomputes `street_name`, `should_be_geolocalized` and `tour_enabled` in the ORM; nothing recomputes them here (unknown: import and backfill).                                                                                                                                     |
| Sidecar cascade                           | `original_id` and `serialization_field_id` use `ondelete='cascade'` on the core row.                                                                            | The sidecar row cascades away; the attachment or field row stays.                                                                                                                                                                                        | Different: deleting an original attachment no longer deletes its derived attachments, and deleting a serialization field no longer deletes the sparse fields that use it. A service must do it. Not tested beyond the sidecar row.                                                                                                |
| `base` columns on core tables             | `res_company` (14 columns), `res_country.address_view_id`, `res_users.action_id`.                                                                                | Added as nullable columns on `Company`, `Country`, `User`. `email` and `phone` stay stored copies of the partner values.                                                                                                                                 | Implemented and tested. Unknown: sync between `Company.email`/`phone` and the partner (Odoo uses a stored related field). Existing rows get NULL.                                                                                                                                                                                  |
| Columns reported missing but mapped       | 76 of the 107 reported gaps on existing tables.                                                                                                                  | Already stored under another name (for example `res_partner.zip` is `Partner.postal_code`, `ir_attachment.res_model` is `Attachment.resource_model`).                                                                                                    | Verified against the existing Prisma models and the live column list. Mapping added to `odoo-name-map.json`. Not a parity claim for behavior.                                                                                                                                                                                     |
| Binary content of certificates            | `content`, `pem_*` are attachment-backed Binary fields.                                                                                                          | Not columns; `Attachment` rows (`resource_field`) hold them.                                                                                                                                                                                             | Matches Odoo storage. Certificate import and parsing are not implemented.                                                                                                                                                                                                                                                         |
| Secrets                                   | `smtp_pass`, `smtp_ssl_private_key`, LDAP password, certificate and key passwords, IAP `account_token`, Microsoft tokens are plain columns.                       | Same: plain columns. API-key and TOTP-device `key` hold a hash, as in Odoo.                                                                                                                                                                              | Unchanged from Odoo. The secret-storage policy (K05, K15) is an open decision; nothing is encrypted by this slice.                                                                                                                                                                                                                |
| Columns owned by later slices             | Extension columns declared by addons in S2 to S10 on S1 tables (`ir_asset.website_id`, `ir_mail_server.owner_*` and OAuth columns, 80 `website` columns, most `res_users_settings` columns, `res_city.l10n_*`, `iap_account.sender_name`, `res_users_log.ip`). | Not created in S1; the declaring slice adds them (sidecar by default).                                                                                                                                                                                   | Deferred by design; listed in `counts.md`.                                                                                                                                                                                                                                                                                        |
| Behavior                                  | Install, upgrade, LDAP, TOTP, passkeys, IAP, onboarding, tours, profiler, populate.                                                                              | Storage only.                                                                                                                                                                                                                                            | Not implemented. Schema and a passing migration do not prove any of it.                                                                                                                                                                                                                                                           |

### Port stack: slice S2, communication platform (migrations `t02_resource__*` to `t8_*`)

Covers 43 S2 addons; 29 of them get a model folder and migration. 104 tables arrive (74 models with an `id` and 30 relation tables), 44 sidecar tables carry S2 extension columns, and 14 columns are added to the existing `MailActivity`, `MailMail` and `MailMessage` models. Storage map: `schema-communication-platform-map.md`. Tests: `communication-platform.integration.ts`, `communication-platform-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s2/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Migration layout | One DDL pass per installed addon. | 29 migration directories `t<tier>_<addon>__<name>` for tiers 2 to 8 (`t02_resource` to `t08_spreadsheet_dashboard`). Registry `prisma/addons.json` grows to 53 addons in total (the new ones and their dependency closure). | Implemented and tested (`addon-tiers.test.ts`, `communication-platform-upgrade.integration.ts`). All tiers are below 10, so text order still equals tier order. The tier-10 question from S1 stays open for S4 and later. |
| New tables | 104 reported missing for S2 (`missing-tables-report.csv`). | 104 ported: 74 models with an `id` and 30 relation tables. None is blocked by the tax rule. | Implemented. Names of the 30 relation tables are chosen for readability; the Odoo table name is in `odoo-name-map.json`. |
| Generated ids, timestamps | Serial ids, naive UTC timestamps. | `GENERATED ALWAYS AS IDENTITY` ids on the 74 `id` tables (the 44 sidecar tables use the owner primary key); every datetime is `timestamptz(6)` (ADR 0003, 0004). New tables are empty. | Implemented and tested (`communication-platform.integration.ts`). |
| Audit columns | `create_uid`, `write_uid`, `create_date`, `write_date` on every model. | `created_at` and `updated_at` only. `DiscussGifFavorite.user_id` keeps the `create_uid` value because that user owns the row and the unique key (`create_uid`, `tenor_gif_id`) uses it. | Implemented. Who created or last wrote other rows is not recorded; unknown whether import or audit needs it. |
| Closed selections | ORM-only check. | 49 CHECK constraints on selections with no `selection_add` and a literal value list. | Implemented and tested for a sample (`default_display_mode`, `periodicity`, `calendar_type`, `server_type`). Not every CHECK has a violating insert. |
| Open selections left as strings | Extended by other addons or built in code. | No CHECK, for example `discuss_channel.channel_type` (`im_livechat` adds `livechat`), `calendar_recurrence.rrule_type`, `mail_alias.alias_contact`, `payment_provider.code`. | Conservative. A selection built from a module constant is treated as open; a later pass can close it. |
| Translated columns | jsonb language dictionaries. | `jsonb_typeof(col) = 'object'` CHECK on 28 translated columns. | Implemented and tested for `DigestDigest.name`. |
| Source constraints | `_sql_constraints`, `models.Constraint`, `Index`, `UniqueIndex`. | 67 in S2 addons: 40 unique keys, 5 extra indexes and 21 CHECKs are ported; 2 are the column `NOT NULL`. 43 `@api.constrains` methods are ORM-only and not ported. | Implemented. Tested: channel and member rules, alias uniqueness, resource ranges, rating range, translated and closed selections. Others are copied from source and exercised only by the migration replay. |
| Expression unique index | `UNIQUE INDEX (alias_name, COALESCE(alias_domain_id, 0))` on `mail_alias`. | Two partial unique indexes: `alias_domain_id IS NOT NULL` and `alias_domain_id IS NULL`. | Same rule; Prisma cannot express expression indexes. Tested. |
| Odoo `guest_id` typed as partner | `res.users.settings.volumes.guest_id` is `Many2one('res.partner')` in `odoo-old/addons/mail/models/discuss/res_users_settings_volumes.py`, although the unique index, the check and the name say guest. | Ported as declared: FK to `Partner`, `ON DELETE CASCADE`. | Unknown whether Odoo intends `mail.guest`. Kept as the live schema has it; change with a forward migration if a deployment needs a guest FK. |
| Sidecar tables | Addon columns on tables other addons own (`res_users`, `res_partner`, `res_company`, `ir_act_server`, `ir_model`, `mail_notification`, `calendar_*`, `fetchmail_server` and others). | 44 sidecar tables keyed by the owner primary key (ADR 0006). Columns an addon declares on a model it defines stay on that table, including `mail_group.alias_id` and the template mixin columns of `sms_template`. | Implemented and tested for `PartnerMail` and `UserMail`. Reads need a join. `NOT NULL` sidecar columns (for example `UserMail.notification_type`) need the service to create the sidecar row; nothing does so yet. |
| Sidecar cascade | Deleting the owner row removes the addon columns with it. | `ON DELETE CASCADE` from the sidecar to the owner; deleting a sidecar row does not touch the owner. | Implemented and tested (`UserMail` removed with `User`). |
| Columns beyond the missing-columns report | The report omitted columns that S2 addons declare on S2 tables: 6 `fetchmail_server` tokens (`google_gmail`, `microsoft_outlook`), 13 `calendar_*` sync columns (`google_calendar`, `microsoft_calendar`), `mail_group.alias_id`, `mail_template.lang` and `.template_fs`, `sms_template.lang` and `.template_fs`. | 24 columns ported (sidecars or inline as above). | Found by the AST scan against the live column list; each exists in `c2-columns.csv`. |
| Columns not ported | 7 S2 report rows are absent from the live database (`res_users.name`, `.email`, `.phone`, `res_partner.contact_address_inline`, `res_users.outgoing_mail_server_type` twice, `calendar_event.videocall_source`). | Not ported. | Confirmed against `c2-scan-columns-not-in-db.csv`. 6 further rows were already stored under another name (`res_partner.vat` is `tax_identifier`, `res_partner.user_id` is `salesperson_id`, `ir_attachment.type` is `attachment_type`, `mail_message_subtype.default` is `is_default`, `ir_act_server.name` lives on `Action`, `mail_activity_type.create_uid` is dropped). |
| Polymorphic ids | `res_id` as integer, no FK (`mail_message`, `mail_activity`, `calendar_event`, `rating_rating`, `mail_scheduled_message`). | `BigInt` with no FK, as the S0 mail tables. | Implemented. Same widening as `MailMessage.res_id`. |
| Deferred foreign keys | Targets in later slices (`account.*`, `hr.*`, `crm.*`, `website.*`). | None needed in S2: every many2one declared by an S2 addon points at a table that exists after S1 or S2. | Checked by the emitter (no unresolved target). Later-slice columns on S2 tables arrive with their slice. |
| Indexes | `index=True` and `models.Index`. | Ported, plus an index on every foreign key unless a unique key already leads with it. `trigram` indexes are not ported (`mail_blacklist.email`, `mail_canned_response.source`). | Implemented. No query-plan measurement. `pg_trgm` is not enabled by any migration. |
| Secrets | `fetchmail_server.password`, Google and Microsoft OAuth tokens (`fetchmail_server`, `res_users_settings`), `res_users.oauth_access_token`, `sms_twilio_auth_token`, `mail_push_device.keys`, `mail_guest.access_token`, calendar access tokens are plain columns. | Same: plain columns. | Unchanged from Odoo. The secret-storage policy (K05, K15) is an open decision; nothing is encrypted by this slice. |
| Tax-blocked tables | None in S2. | None skipped. | Nothing in S2 touches `account_tax`, `account_tax_group` or `account_fiscal_position`. |
| Behavior | Discuss, mail gateway, templates, calendars, payments, automation, dashboards. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S3, product catalog (migrations `t02_barcodes__*`, `t03_barcodes_gs1_nomenclature__*`, `t05_product__*`)

Covers the 4 S3 addons (`uom`, `barcodes`, `barcodes_gs1_nomenclature`, `product`). Most of the catalog was ported before the stack; S3 adds 4 tables (2 with an `id`, 2 relation tables) and 3 sidecar tables. Storage map: `schema-product-catalog-map.md`. Tests: `product-catalog-s3.integration.ts`, `product-catalog-s3-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s3/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | 4 reported missing for S3: `barcode_nomenclature`, `barcode_rule`, `product_attribute_product_template_rel`, `product_product_uom_uom_rel`. | 4 ported, plus 3 sidecars (`BarcodeNomenclatureGs1`, `BarcodeRuleGs1`, `CompanyBarcodes`). None is tax-blocked. | Implemented and tested (`product-catalog-s3.integration.ts`). |
| Columns the report lists as missing on existing tables | 28 columns of S3 addons on existing product, unit and partner tables. | None added. All 28 are stored under renamed physical names (for example `product_pricelist_item.product_tmpl_id` is `template_id`, `product_product.lst_price` is `list_price`, `res_partner.specific_property_product_pricelist` is `PartnerProductPricelist.pricelist_id`). | Checked column by column against the live test schema. Whether the per-company storage of `qty_available` and `standard_price` matches Odoo semantics is unknown; not re-verified. |
| `res_company.nomenclature_id` | Column on `res_company` added by `barcodes`. | Sidecar `CompanyBarcodes` keyed by the company id, `ON DELETE CASCADE`; the nomenclature FK is `ON DELETE SET NULL`. | Implemented and tested. A missing sidecar row means "no nomenclature chosen"; Odoo defaults to the first nomenclature via `_get_default_nomenclature`, which is not implemented. |
| `barcode_nomenclature.upc_ean_conv` | Selection built from the module constant `UPC_EAN_CONVERSIONS`, required, default `always`. | CHECK on `none`, `ean2upc`, `upc2ean`, `always`; `NOT NULL`. | Implemented and tested. The constant was read from source, not evaluated. This closes one selection that S2 would have left open. |
| `barcode_rule.encoding` and `.type` | Selections that `barcodes_gs1_nomenclature` extends (`gs1-128`, nine rule types). | Open strings, `NOT NULL`, no CHECK. | Conservative. A CHECK would have to live in the GS1 migration and replace the base one, which this slice does not do. |
| `gs1_content_type` | Closed selection, four values. | CHECK on `date`, `measure`, `identifier`, `alpha`. | Implemented and tested. |
| Renamed column | `barcode_nomenclature.gs1_separator_fnc1`. | `BarcodeNomenclatureGs1.gs1_separator_fnc_1`. | Superseded by S11: the column is `gs1_separator_fnc1` again (see "Port stack: slice S11"). Original status: Implemented. `tests/prisma-mapping.test.ts` requires the physical column to equal the snake_case of the Prisma field, which splits a trailing digit (`Fnc1` becomes `fnc_1`). The Odoo name is kept in `odoo-name-map.json` `fields`. |
| Defaults | `upc_ean_conv` default `always`, `encoding` default `any`, `type` default `product`, `pattern` default `.*`, `alias` default `0`, `gs1_separator_fnc1` default `(Alt029\|#\|\x1D)`. | No column defaults; the service sets them. | Same stance as the earlier slices. Unknown whether a service-less insert must work. |
| Source constraints | `@api.constrains('pattern')` on `barcode.rule` (regex validity), `@api.constrains('gs1_separator_fnc1')` on the nomenclature. | Not ported (ORM-only). | Not implemented; invalid regexes can be stored. |
| Relation tables | `product.attribute.product_tmpl_ids` (stored compute), `product.product.extra_uom_ids`. | Composite primary key, reverse index, both ends `ON DELETE CASCADE`. | Implemented and tested. Odoo keeps `product_attribute_product_template_rel` in sync through `_compute_products`; the rewrite stores rows only. |
| Tax-blocked tables | `product_taxes_rel`, `product_supplier_taxes_rel` belong to `account`. | Not in S3. | Left to S4 where the tax-config rule applies. |
| Behavior | Barcode parsing, GS1 decoding, price computation, variant generation. | Storage only. | Not implemented. |

### Port stack: slice S4, accounting and analytic (migrations `t05_analytic__*`, `t08_account__*`, nine `t9_*` sidecar and link migrations)

Covers the 19 S4 addons; 11 of them get a model folder and migration. 69 tables arrive with the slice. Storage map: `schema-accounting-analytic-map.md`. Tests: `accounting-analytic-s4.integration.ts`, `accounting-analytic-s4-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s4/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | 69 reported missing: 5 analytic, 55 `account`, 3 `account_edi`, 1 `account_edi_proxy_client`, 2 `account_payment`, 2 `account_peppol`, 1 `account_test`. | 52 ported (34 with an `id`, 18 relation tables), plus 24 sidecars. | Implemented and tested (`accounting-analytic-s4.integration.ts`). |
| Tax-blocked tables | `account_tax`, `account_tax_group`, `account_fiscal_position`, `account_fiscal_position_account`, `account_tax_repartition_line` and 6 join tables. | Not created. | Blocked by `rule:prisma:no-runtime-statutory-config`, whose text was not found. Nothing guesses it. The test asserts the tables are absent. Status: blocked, rule scope unknown. |
| FK-dependent join tables | `account_move_line_account_tax_rel`, `account_reconcile_model_line_account_tax_rel`, `product_taxes_rel`, `product_supplier_taxes_rel`. | Not created. | Each would hold a foreign key to a blocked table. Left with the blocked group. |
| Columns that point at blocked tables | `account_move.fiscal_position_id`; `account_move_line.tax_line_id`, `group_tax_id`, `tax_repartition_line_id`, `tax_group_id`. | Not ported. | They arrive with the tax configuration. Moves and lines can be stored without tax links until then, which Odoo does not allow for invoices. |
| Tier 10 addons | `account_peppol` (2 tables, 22 columns on existing tables), `account_payment_interco` (3 columns). | Deferred. | Migration directory names sort as text, and `t10_` sorts before `t1_`. Waiting for the tier-number decision. Status: deferred, not rejected. |
| Renamed column | `account_report.filter_hide_0_lines`. | `AccountReport.filter_hide0_lines`. | Superseded by S11: the column is `filter_hide_0_lines` again (see "Port stack: slice S11"). Original status: Implemented. `tests/prisma-mapping.test.ts` requires the physical column to equal its snake_case of the Prisma field (same cause as S3 `gs1_separator_fnc_1`). The Odoo name is kept in `odoo-name-map.json` `fields`. |
| Physical names | Odoo snake_case tables. | PascalCase tables from the Prisma model names (as in S1 to S3), snake_case columns. `odoo-name-map.json` maps both. | Implemented. |
| Company-dependent columns | `company_dependent` fields (for example `res.partner.credit_limit`, `property_account_receivable_id`). | `jsonb` keyed by company id, as the live capture stores them, typed `Json` with no value CHECK. | Matches the capture. Whether the rewrite keeps this layout for later services is open. |
| Selections | Closed selections of the S4 models. | 49 CHECKs on the closed ones. `account_check_printing_layout` and four company-dependent selections have no CHECK. | Implemented and tested for `move_type`, `state`, `display_type`, `engine`. The check-printing layout list has one value in the community tree and is extended elsewhere. |
| Journal entry rules | `account.move.line` constraints `_check_credit_debit`, `_check_amount_currency_balance_sign`, `_check_accountable_required_fields`, `_check_non_accountable_fields_null`; `account_move_unique_name`; `account_payment_check_amount_not_negative`. | Copied as CHECKs and a partial unique index (`state = 'posted' AND name <> '/'`). | Implemented and tested. The two `l10n_latam_invoice_document` variants of the name index arrive with a later slice. |
| Indexes | 19 declared indexes on moves, lines, payments, statements, lock exceptions. | Ported as Prisma indexes, partial predicates written the way PostgreSQL prints them (`= ANY (ARRAY[...])`). | Implemented. The `regexp_replace` expression index and 7 trigram indexes are not ported (no `pg_trgm`, no expression indexes in Prisma). |
| Defaults | Column defaults and `required` flags set in Python. | No column defaults; nullability comes from the capture. | Same stance as the earlier slices. Unknown whether a service-less insert must work. |
| ORM-only constraints | `@api.constrains` on moves, lines, journals, reports. | Not ported. | Not implemented; invalid combinations can be stored. |
| Extension columns | `res_company` (63 columns), `res_partner` (20), `product_category`, `product_template`, `res_partner_bank`, `uom_uom`, `digest_digest`, `ir_act_report_xml`, `payment_transaction`. | Sidecars (ADR 0006), cascade from the owner. | Implemented and tested for the company sidecar. A missing sidecar row means "defaults". |
| Behavior | Posting, sequence numbering, reconciliation, taxes, reports, EDI, payment flows. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S5, inventory, procurement, manufacturing (migrations `t05_maintenance__*`, `t08_stock__*`, `t09_mrp__*`, `t09_purchase__*` and four `t9_*` sidecar migrations)

Covers the 25 S5 addons; 8 of them get a model folder and migration. 86 tables are reported missing for the slice. Storage map: `schema-inventory-mrp-map.md`. Tests: `inventory-mrp-s5.integration.ts`, `inventory-mrp-s5-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s5/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | 86 reported missing: 8 `maintenance`, 24 `stock`, 26 `mrp`, 6 `purchase`, 2 `stock_account`, and 20 in addons at tier 10 and above. | 65 ported (32 with an `id`, 33 relation tables), plus 33 sidecars. | Implemented and tested (`inventory-mrp-s5.integration.ts`). |
| Tier 10 and above addons | `mrp_account`, `mrp_subcontracting`, `purchase_alternative`, `purchase_requisition`, `purchase_stock`, `stock_landed_costs`, `mrp_landed_costs` own 20 tables and 103 report rows in total; nine more addons at tier 10 to 13 own nothing. | Deferred. | Migration directory names sort as text, and `t10_` sorts before `t1_`. Waiting for the tier-number decision (open since S2). Status: deferred, not rejected. Purchase receipts, landed costs, requisitions and WIP accounting have no storage until then. |
| FK-dependent join table | `account_tax_purchase_order_line_rel`. | Not created. | Its foreign key would point at the blocked `account_tax`. Left with the tax-blocked group. The test asserts it is absent. |
| Column that points at a blocked table | `purchase_order.fiscal_position_id`. | Not ported. | Arrives with the tax configuration, which stays blocked by `rule:prisma:no-runtime-statutory-config` (text not found, scope unknown). |
| Existing stock tables | `stock_location`, `stock_lot`, `stock_move`, `stock_move_line`, `stock_picking`, `stock_picking_type`, `stock_warehouse` miss columns the `stock` addon declares. | 68 columns added in place (migration `t08_stock__inventory`), all nullable, no default. | Implemented. Other addons' columns on these tables (`mrp`, `stock_account`, `product_expiry`) go to sidecars (ADR 0006), with a named relation where a table already points at the same target (`StockMove` to `Partner` and `UnitOfMeasure`). |
| Physical names | Odoo snake_case tables. | PascalCase tables from the Prisma model names (as in S1 to S4), snake_case columns. `odoo-name-map.json` maps both. | Implemented. |
| Mixin columns | `analytic_distribution` (analytic), `resource_id`, `company_id` (resource), `access_token` (portal). | Inline columns of the owning table, not sidecars (S2 decision 3). | Implemented for `purchase_order_line`, `mrp_workcenter`, `purchase_order`. |
| Selections | Closed selections of the S5 models. | 38 CHECKs on the closed ones. Selections extended with `selection_add` or built in code stay open. | Implemented. The `selection_add` values of later addons are not checked. |
| Constraints | `models.Constraint` rules on `mrp_*`, `purchase_order_line`, `stock_storage_category_capacity`, 8 unique keys. | 8 CHECKs and 8 unique keys copied. | Implemented and tested for the storage category capacity. Constraint names are not compared with a real Odoo catalog. |
| Indexes | Trigram index on `purchase_order.name`, expression unique index on `mrp_workcenter_capacity`, indexes on existing stock tables. | Not ported. | Prisma cannot declare an expression index and `pg_trgm` is not enabled. Capacity uniqueness for rows with no product is not enforced. |
| Defaults | Column defaults and `required` flags set in Python. | No column defaults; nullability comes from the capture. | Same stance as earlier slices. A sidecar row with a `NOT NULL` column (for example `CompanyStock.horizon_days`) needs a value on insert, so a service must write it. Unknown whether a service-less insert must work. |
| ORM-only constraints | `@api.constrains` on production, BoM, workorder, picking and warehouse models. | Not ported. | Not implemented; invalid combinations can be stored. |
| Behavior | Reservation, procurement rules, replenishment, MO planning, valuation, purchase flow. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S6, sales, CRM, point of sale (migrations `t08_crm__*`, `t08_im_livechat__*`, `t08_payment_custom__*`, `t09_loyalty__*`, `t09_point_of_sale__*` and two `t9_*` sidecar migrations)

Covers the 79 S6 addons; 7 of them get a model folder and migration. 134 tables are reported missing for the slice. Storage map: `schema-sales-crm-pos-map.md`. Tests: `sales-crm-pos-s6.integration.ts`, `sales-crm-pos-s6-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s6/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | 134 reported missing: 8 `crm`, 20 `im_livechat`, 10 `loyalty`, 33 `point_of_sale`, 63 in addons at tier 10 and above, and others. | 69 ported (34 with an `id`, 35 relation tables), plus 23 sidecars. | Implemented and tested (`sales-crm-pos-s6.integration.ts`). |
| Tier 10 and above addons | `sale`, `sale_management`, `delivery`, `repair`, `pos_restaurant`, `sale_loyalty`, `sale_stock`, `sale_pdf_quote_builder`, `crm_iap_mine`, `partnership` and others own 63 tables and 505 report rows in total. | Deferred. | Migration directory names sort as text, and `t10_` sorts before `t1_`. Waiting for the tier-number decision (open since S2). Status: deferred, not rejected. Sales orders, order lines, quotation templates and carriers have no storage until then. |
| Tax-blocked join table | `account_fiscal_position_pos_config_rel` (inferred as a join of the fiscal position configuration). | Not created. | Left with the tax-blocked group. The test asserts it is absent. |
| FK-dependent join table | `account_tax_pos_order_line_rel`. | Not created. | Its foreign key would point at the blocked `account_tax`. The test asserts it is absent. |
| Columns that point at a blocked table | `pos_config.default_fiscal_position_id`, `pos_order.fiscal_position_id`, `pos_preset.fiscal_position_id`. | Not ported. | Arrive with the tax configuration, which stays blocked by `rule:prisma:no-runtime-statutory-config` (text not found, scope unknown). |
| Existing sales tables | `crm_team`, `crm_team_member`, `utm_campaign` already store what `sales_team` and `utm` declare. | No column added in place. `crm` columns go to sidecars `SalesTeamCrm`, `CrmTeamMemberCrm`. | Implemented (ADR 0006). |
| Physical names | Odoo snake_case tables. | PascalCase tables from the Prisma model names (as in S1 to S5), snake_case columns. `odoo-name-map.json` maps both. | Implemented. |
| Mixin columns | `utm_reference` of `crm_lead` (from `utm.mixin`, tier 2). | Inline column of `CrmLead`. | A tier 2 sidecar cannot reference a tier 8 table (S2 decision 3). |
| Selections | Closed selections of the S6 models. | 32 CHECKs on the closed ones. Selections extended with `selection_add` or built in code stay open. | Implemented. The `selection_add` values of later addons are not checked. |
| Constraints | `models.Constraint` rules on `crm_lead`, `crm_recurring_plan`, `im_livechat_*`, `loyalty_*`, 10 unique keys. | 12 CHECKs and 10 unique keys copied. | Implemented and tested for CRM, loyalty and POS. Constraint names are not compared with a real Odoo catalog. The `l10n_in_pos` UPI unique key is not ported. |
| Indexes | Trigram indexes on `crm_lead` text columns; 4 plain or partial indexes. | The 4 plain or partial indexes ported; trigram not ported. | Prisma cannot enable `pg_trgm`. Lead search by name is unindexed. |
| Defaults | Column defaults and `required` flags set in Python. | No column defaults; nullability comes from the capture. | Same stance as earlier slices. A sidecar row with a `NOT NULL` column (for example `CompanyPointOfSale.point_of_sale_ticket_portal_url_display_mode`, `SalesTeamCrm.alias_id`) needs a value on insert, so a service must write it. Unknown whether a service-less insert must work. |
| ORM-only constraints | `@api.constrains` on lead, program, session and order models. | Not ported. | Not implemented; invalid combinations can be stored. |
| Behavior | Lead scoring, pipeline, loyalty rules, POS sessions and payments, live chat routing. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S7, people, projects, operations (migrations `t05_fleet__*`, `t05_gamification__*`, `t05_lunch__*`, `t08_hr__*`, `t08_project__*`, `t09_hr_*__*` and other `t6` to `t9` sidecar migrations)

Covers the 64 S7 addons; 19 of them get a model folder and migration. 129 tables are reported missing for the slice. Storage map: `schema-people-project-operations-map.md`. Tests: `people-project-operations-s7.integration.ts`, `people-project-operations-s7-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s7/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | 129 reported missing: 14 `fleet`, 13 `gamification`, 12 `lunch`, 16 `hr`, 19 `project`, 18 `hr_recruitment`, 9 `hr_skills`, 5 `hr_expense`, 4 `hr_work_entry` and others. | 109 ported (71 with an `id`, 38 relation tables), plus 42 sidecars. | Implemented and tested (`people-project-operations-s7.integration.ts`). |
| Tier 10 and above addons | `hr_holidays`, `hr_attendance`, `pos_hr`, `sale_timesheet`, `hr_recruitment_skills` own 17 tables and 252 report rows in total. | Deferred. | Migration directory names sort as text, and `t10_` sorts before `t1_`. Waiting for the tier-number decision (open since S2). Status: deferred, not rejected. Leave, attendance and timesheet-to-sale storage do not exist until then. |
| FK-dependent join table | `expense_tax` (`hr_expense`). | Not created. | Its foreign key would point at the blocked `account_tax`. The test asserts it is absent. No S7 table is itself tax-blocked and no S7 column points at a blocked table. |
| Tables not in the capture | `hr_employee_category_res_users_rel`, `res_partner_bank_res_users_rel` are listed by the report. | Not created. | The live capture (`c2-columns.csv`) has no such table. Unknown whether Odoo creates them; the capture is the ground truth used. |
| Existing tables | `res_company`, `res_partner`, `res_users`, `account_analytic_line`, `stock_picking_batch` and others receive columns from S7 addons. | No column added in place. Columns go to sidecars (ADR 0006). | Implemented. The 30 `res_users` columns declared by `hr` have no column in the capture (related fields) and are not ported. |
| Physical names | Odoo snake_case tables. | PascalCase tables from the Prisma model names (as in S1 to S6), snake_case columns. `odoo-name-map.json` maps both. | Implemented. |
| Selections | Closed selections of the S7 models. | 57 CHECKs on the closed ones. Selections extended with `selection_add` or built in code stay open. | Implemented. The `selection_add` values of later addons are not checked. |
| Constraints | `models.Constraint` rules on fleet, project, hr, work entry, skills, recruitment and lunch models. | 17 CHECKs and 17 unique keys copied. | Implemented and tested for fleet, project, gamification, hr and skills. Constraint names are not compared with a real Odoo catalog. |
| Indexes | Trigram indexes on project, task, job and applicant text columns; 3 plain or partial indexes. | The 3 plain or partial indexes ported; trigram not ported. | Prisma cannot enable `pg_trgm`. Search by name or email is unindexed. |
| Defaults | Column defaults and `required` flags set in Python. | No column defaults; nullability comes from the capture. | Same stance as earlier slices. Rows with `NOT NULL` columns (for example `ProjectProject.alias_id`, `HrEmployee.resource_id`) need a value on insert, so a service must write it. Unknown whether a service-less insert must work. |
| ORM-only constraints | `@api.constrains` on employee, job, project, task, applicant and lunch models. | Not ported. | Not implemented; invalid combinations can be stored. |
| Behavior | Payroll data, leave, recruitment pipeline, task recurrence, timesheet validation, challenge scoring, lunch ordering. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S8, website, marketing, events (migrations `t01_social_media__*`, `t05_link_tracker__*`, `t08_event__*`, `t08_mass_mailing__*`, `t08_survey__*`, `t08_website__*`, `t09_event_*__*`, `t09_marketing_card__*` and other `t9` sidecar migrations)

Covers the 98 S8 addons; 19 of them get a model folder and migration. 160 tables are reported missing for the slice. Storage map: `schema-website-marketing-events-map.md`. Tests: `website-marketing-events-s8.integration.ts`, `website-marketing-events-s8-upgrade.integration.ts`, `addon-tiers.test.ts`. Counts and open decisions: `s8/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | 160 reported missing: 20 `event`, 11 `mass_mailing`, 9 `survey`, 16 `website`, 3 `link_tracker`, 3 `event_booth`, 6 `event_crm`, 5 `marketing_card`, 2 `event_product` and 84 in tier 10 and above addons. | 76 ported (54 with an `id`, 22 relation tables), plus 44 sidecars. | Implemented and tested (`website-marketing-events-s8.integration.ts`). |
| Tier 10 and above addons | `website_sale`, `website_slides`, `website_forum`, `website_blog`, `website_event_track`, `event_sale`, `pos_self_order`, `website_crm_iap_reveal` and others own 84 tables and 656 report rows in total. | Deferred. | Migration directory names sort as text, and `t10_` sorts before `t1_`. Waiting for the tier-number decision (open since S2). Status: deferred, not rejected. No shop, e-learning, forum, blog, event track, exhibitor or ticket-sale storage exists until then. |
| Tax-blocked tables | None of the S8 tables is tax-blocked and no S8 table has a foreign key to a blocked table. | Nothing skipped for the tax rule. | The rule text was not found, so it is neither applied nor guessed. `website_sale` and `event_sale` columns on tax-bearing tables (`sale_order`, `account_move`) belong to deferred addons. |
| Existing tables | `res_company`, `res_partner`, `res_users`, `ir_attachment`, `ir_ui_view`, `ir_asset`, `crm_lead`, `mail_mail`, `utm_campaign` and others receive columns from S8 addons. | No column added in place. Columns go to sidecars (ADR 0006). | Implemented. Sidecar rows cannot be created for owners whose sidecar has `NOT NULL` columns without a value. |
| Audit owner | `create_uid` is redefined with a meaning on `survey_user_input` ("Created by") and `mailing_filter` ("Saved by"). | Not stored (`created_at` and `updated_at` only, as in earlier slices). | Implemented. Who owns a saved filter or a survey answer is lost on import; unknown whether that matters. See `s8/decisions.md`. |
| Physical names | Odoo snake_case tables. | PascalCase tables from the Prisma model names (as in S1 to S7), snake_case columns. `odoo-name-map.json` maps both. | Implemented. Two columns of `card_campaign` are stored as `content_sub_section_1` and `content_sub_section_2` (Odoo: `content_sub_section1`, `content_sub_section2`) because the scalar naming guard requires the snake_case of the field name (same cause as S3 and S7). |
| Selections | Closed selections of the S8 models. | 34 CHECKs on the closed ones. Selections extended with `selection_add` or built in code stay open. | Implemented. The `selection_add` values of later addons are not checked. |
| Constraints | `models.Constraint` rules on event, link tracker, mass mailing, survey, website, marketing card models. | 22 CHECKs and 12 unique keys copied, 60 `jsonb` object CHECKs on translated columns. | Implemented and tested for card, link tracker, survey and event models. Constraint names are not compared with a real Odoo catalog. `res_users (login, website_id)` is not ported (the `website_id` column is in a sidecar). |
| Indexes | Trigram index on `event_registration.name`. | Not ported. | Prisma cannot enable `pg_trgm`. Search by attendee name is unindexed. |
| Defaults | Column defaults and `required` flags set in Python. | No column defaults; nullability comes from the capture. | Same stance as earlier slices. Unknown whether a service-less insert must work. |
| ORM-only constraints | `@api.constrains` on event, ticket, survey, mailing and website models. | Not ported. | Not implemented; invalid combinations can be stored. |
| Behavior | Page rendering, visitor tracking, mailing sending and tracing, link redirects, survey scoring, event registration and reminders. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S9, payment and delivery integrations (migrations `t08_payment_*__sidecars` and `t09_account_qr_code_emv__sidecars`)

Covers the 29 S9 addons: 23 payment provider addons, `account_qr_code_emv`, `account_payment_custom`, `pos_adyen`, `pos_mollie` and `pos_stripe`. No table is reported missing for the slice; 129 report rows are columns on existing tables. Storage map: `schema-payment-delivery-integrations-map.md`. Tests: `payment-delivery-s9.integration.ts`, `payment-delivery-s9-upgrade.integration.ts`. Counts and open decisions: `s9/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| New tables | None reported for S9. | None. 32 sidecar tables. | Implemented and tested (`payment-delivery-s9.integration.ts`). |
| Columns on existing tables | 129 report rows on `payment_provider`, `payment_token`, `payment_transaction`, `res_partner_bank`, `pos_config`, `pos_payment_method`. | 97 columns in sidecars (ADR 0006). 23 `code` rows already stored in `PaymentProvider`. 9 deferred (tier 10). | Implemented. The report counts 129 rows; the slice summary counts 126. The difference was not traced. |
| `payment_provider.code` | Each provider addon extends the selection with `selection_add`. | Stays an open `text` column, no CHECK. | Implemented. A provider code that no installed addon declares can be stored. |
| Tier 10 addons | `pos_adyen`, `pos_mollie`, `pos_stripe` add 9 columns on POS tables; `account_payment_custom` adds none. | Deferred. | `t10_` sorts before `t1_` in migration names. Waiting for the tier-number decision (open since S2). Status: deferred, not rejected. |
| Delivery | The slice name mentions delivery, but no `delivery_*` addon is assigned to S9 in `05-addon-order.csv`. | Nothing added. | Unknown whether delivery addons were intended here; carriers belong to other slices. |
| Tax-blocked tables | None in S9, no foreign key to a blocked table. | Nothing skipped for the tax rule. | The rule text was not found, so it is neither applied nor guessed. |
| Secrets | Provider credentials (API keys, HMAC keys, access and refresh tokens) are `Char` fields, some with `groups=` access. | Plain `text`, no encryption, no column access control. | Same stance as S1 to S8. Not implemented. Credentials are stored readable by anyone with table access. |
| Selections | Closed selections `asiapay_brand`, `asiapay_secure_hash_function`, `demo_simulated_state`. | 3 CHECKs. | Implemented and tested for `asiapay_brand`. |
| Constraints and indexes | None in the S9 addons (no `_sql_constraints`, `models.Constraint` or `init`). | None. | Checked by reading the addon sources only. `@api.constrains` rules are not ported. |
| Defaults | Defaults set in Python. | No column defaults; nullability comes from the capture. | Same stance as earlier slices. |
| Behavior | Provider onboarding, redirect and webhook handling, tokenization, refunds, EMV QR generation. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Port stack: slice S10, localization (migrations `t01_l10n_fr__sidecars`, `t03_l10n_us__county` and 16 `t09_l10n_*`)

Covers the 237 S10 addons; 58 are at tier 9 and below, 18 of them get a model folder and migration. 179 addons at tier 10 and above are deferred. Storage map: `schema-localization-map.md`. Tests: `localization-s10.integration.ts`, `localization-s10-upgrade.integration.ts`. Counts and open decisions: `s10/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Localization layout | Country columns are added to `res.company`, `res.partner`, `account.move` and others by each `l10n_*` module. | Core stays clean. Each addon column on a core table is in the addon's sidecar (ADR 0006); each country is a model folder. | Implemented and tested (`localization-s10.integration.ts` checks that `Company` and `Partner` have no `l10n_*` column). |
| New tables | 9 reported for tiers 9 and below (`l10n_cn_balance_deduction`, `l10n_id_qris_transaction`, `l10n_ke_item_code`, `l10n_latam_check`, `l10n_tr_tax_office`, `l10n_us_res_county`, 2 join tables, `account_payment_withholding_line`). | 8 tables. | Implemented. `account_payment_withholding_line` is tax-blocked and skipped. |
| Columns on existing tables | 95 report rows at tier 9 and below, 55 of them on existing tables. | 39 columns in 26 sidecars. | Implemented. Skipped: 11 on `account_tax` (blocked table), 4 already stored, 1 not in the live capture (`res_partner_bank.account_type`). |
| Tax-blocked | `account_payment_withholding_line` and 11 `account_tax` columns at tier 9 and below, plus `l10n_ar_partner_tax` and `l10n_gr_edi_preferred_classification` in deferred addons. | Skipped. | The tax-configuration rule text was not found, so the rule is neither applied nor guessed. Status: blocked. |
| Tier 10 and above | 179 addons, 72 reported tables, 1,109 report rows, including `l10n_vn`, `l10n_vn_edi_viettel`, `l10n_in`, `l10n_br`, `l10n_ar`. | Deferred. | `t10_` sorts before `t1_` in migration names; waiting for the tier-number decision (open since S2). Status: deferred, not rejected. Vietnam has no stored data in this slice because both of its addons are tier 10 and above. |
| Priority countries | Vietnam, China, United Kingdom, United States. | China (`l10n_cn`) and United States (`l10n_us`, `l10n_us_account`) mapped. United Kingdom (`l10n_uk`) owns no stored column. Vietnam deferred (tier 10). | Implemented as stated; Vietnam is not covered yet. English-language support is language data, not part of this slice. |
| Charts of accounts, taxes, fiscal positions | XML data loaded per module. | Deployment data. Not stored by this slice. | Decision, not implemented. No loader exists. |
| Scalar names | Column names such as `l10n_au_trading_name`. | Prisma fields are named like the column (`l10n_au_trading_name`), because the repository naming guard turns `l10nAu...` into `l_10n_au_...`. | Implemented. S11 relaxes the guard for the physical `@map` value; the snake_case Prisma identifiers of these fields are unchanged (see S11). Columns keep their Odoo names. Differs from camelCase field naming elsewhere. |
| `l10n_latam_check` index | `UniqueIndex('(name, payment_method_line_id) WHERE outstanding_line_id IS NOT NULL')`. | Same partial unique index. | Implemented. Not covered by an insert test (needs payment rows). |
| Selections | Closed selections `issue_state`, `voucher_type`, `tax_rate`, `l10n_us_bank_account_type`, `withhold`, `l10n_cn_differential_taxation_method`. | 6 CHECKs, plus 1 jsonb object check on the translated `l10n_tr_tax_office.name`. | Implemented. Tested for `tax_rate` and `l10n_tr_tax_office.name`. |
| Property columns | `l10n_tr_default_sales_return_account_id` on `product.template` is company-dependent (`jsonb` in the capture). | `jsonb` without a foreign key. | Implemented as captured. Not verified against a reference database. |
| ORM-only constraints | `@api.constrains` on `l10n_latam_check`, `l10n_cn_balance_deduction`, `l10n_id_qris_transaction`. | Not ported. | Not implemented; invalid combinations can be stored. |
| Behavior | Tax computation, e-invoicing, QR payments, identifier validation, report layouts. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |

### Planned PostgreSQL 19 syntax

No migration uses these. They are recorded so a later slice can adopt them deliberately. Both execute on `postgres:19.0` (checked in the FEAT-005 report step); neither is exercised by a repository test. See `packages/pkg-db/docs/schema-rewrite-report.md`, section 3.

| Area | Odoo 20 | Rewrite | Status and evidence |
| ---- | ------- | ------- | ------------------- |
| `ALTER TABLE ... ALTER CONSTRAINT ... [NOT] ENFORCED` on CHECK constraints | CHECK constraints are always enforced; Odoo adds them at install with no staged enforcement. | Not used. A later migration could add a CHECK `NOT ENFORCED`, backfill, then `ENFORCED`. | Planned, not implemented. Executed once on `postgres:19.0` against a scratch table. Prisma 7.10.1 drift behavior for `NOT ENFORCED` constraints is unknown. The current `NOT VALID` plus `VALIDATE CONSTRAINT` pattern stays. |
| `INSERT ... ON CONFLICT (...) DO SELECT` | Odoo's ORM does get-or-create in Python (`search` then `create`) and uses `ON CONFLICT DO NOTHING` for some inserts. | Not used. Could return the existing row on conflict without a no-op `DO UPDATE`. | Planned, not implemented. Executed once on `postgres:19.0` against a scratch table. Prisma 7.10.1 cannot emit it, so it needs raw SQL. Odoo parity for the get-or-create paths is unknown. |

## Approved target differences

| Area               | Odoo 20                                                                                                       | Rewrite decision                                                                                                                                                                              | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database and IDs   | Odoo's standard record ID column is `int4`.                                                                   | Use a separate PostgreSQL 19 database and generated 64-bit IDs. Keep legacy model/ID mappings for the future import; do not promise the same public IDs without a separate contract decision. | Foundation models use `BigInt`; the tracer maps synthetic source identities, but no production importer or general legacy-ID mapping exists. Source: `odoo-old/odoo/orm/fields_misc.py:88`.                                                                                                                                                                                                                                                                                                                      |
| Imported passwords | Existing accounts have Odoo password credentials.                                                             | Preserve user identity. Preserve credentials only when secure compatibility is verified; otherwise propose a reset or re-login and obtain user approval before cutover.                       | Decision selected; implementation and status are `unknown`. No reset flow or credential conversion is implemented.                                                                                                                                                                                                                                                                                                                                                                                               |
| Addon schema       | Odoo loads addons and can add models and fields at runtime.                                                   | Use a build-time addon set and Prisma schema. Runtime addon installation, per-tenant addon activation, and runtime custom `x_` models or fields are outside the chosen static-first design.   | Decided; addon implementation is in future slices. Source: `odoo-old/odoo/addons/base/models/ir_model.py`.                                                                                                                                                                                                                                                                                                                                                                                                       |
| Analytic plans     | Odoo's own `analytic` addon creates plan-dependent `x_` fields at runtime.                                    | Preserve analytic plan behavior without runtime schema mutation. The `x_` prefix alone does not mean the business feature is a customer customization.                                        | Fixed relational representation selected in [ADR 0003](adr/0003-fixed-analytic-representation.md); synthetic tracers store roots and one child level with source-scoped mappings. A production importer, full hierarchy and analytic behavior, and equivalence remain unimplemented or unverified. Synthetic accounts require mapped root plans and explicitly-null companies; company mapping, translations, full account behavior, and parity stay unknown. See `packages/pkg-db/docs/odoo-reference-core.md`. |
| Access rules       | Odoo 20 evaluates `ir.access` domain expressions, including expressions using the current user and companies. | Preserve verified access behavior through a new TypeScript mechanism and convert legacy rules rather than executing their Python expressions unchanged. Unconverted rules must fail closed.   | Decided; the evaluator, conversion, and equivalence tests are not implemented. Source: `odoo-old/odoo/addons/base/models/ir_access.py`.                                                                                                                                                                                                                                                                                                                                                                          |
| API and views      | Odoo exposes its own RPC and metadata-driven view interfaces.                                                 | Typed REST and a Next.js BFF are selected. JSON-RPC/XML-RPC compatibility and OWL/QWeb view descriptors are deferred pending inventory and contract tests.                                    | Deferred; compatibility is not established. Existing contract inventory: issue #1.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Scheduled work     | Odoo uses `ir.cron` and related server actions.                                                               | The API is intended to schedule work against a database-owned job table; no worker package is planned for the initial slice.                                                                  | Decided; job implementation and behavioral parity are not established.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Test-only addons   | Some source addons exist solely to exercise Odoo.                                                             | Preserve their test purpose as tests instead of shipping each as a production addon. Classify every source addon, including non-installable ones; do not silently omit it.                    | Source manifests are classified in `packages/pkg-db/docs/community-schema-scope.md`; test-purpose ports and installed schemas are incomplete.                                                                                                                                                                                                                                                                                                                                                                    |


## Database design decisions

These decisions are approved and **none is implemented**. No schema or migration changes accompany them. Status values: Decided (approved, not built), Unknown (behavior or cost not verified). Evidence is the design exploration (local workflow notes, not committed) unless stated.

### Addon set as schema (ADR 0006)

| Area                                    | Odoo 20                                                                            | Rewrite                                                                                                                                                                                                                                                | Status and evidence                                                                                                                                                           |
| --------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Addon install                           | Installing an addon runs DDL at runtime and can add columns to any table.          | Community addons are compiled in at build time. Each addon has `packages/pkg-db/prisma/models/<addon>/` and migrations named `t<tier>_<addon>__<name>`; the integer tier is validated against addon dependencies. No runtime DDL, no schema per addon. | Decided; folders, tier validation and the migration ledger check are not built. Prisma 7.10.1 experiments E1 to E14. Timings are from synthetic models, not real addons.      |
| Columns on a core table                 | `_inherit` adds columns to the core table (897 target/addon pairs, 2,423 columns). | A sidecar table is the default for typed columns an addon adds to a core table. Third parties add only their own tables. Columns go on the core table only when they are core-semantic and need `NOT NULL` or a `CHECK` with it.                       | Decided; no sidecar exists yet. Read cost is a join (8.4 ms for 983 rows in one synthetic run). Conditional `NOT NULL` per addon and uninstall `ondelete` have no equivalent. |
| Sparse and user-defined data            | Properties fields and runtime `x_` fields.                                         | JSONB only for sparse or user-defined data, with `CHECK (jsonb_typeof(ext) = 'object')`, one index per queried key and a typed registry.                                                                                                               | Decided; not built. Odoo Properties behavior is not mapped (unknown). The drift gate does not see the CHECK or key indexes.                                                   |
| Uninstall                               | Removing an addon drops its columns and tables.                                    | An explicit drop migration is needed; removing the folder leaves the tables.                                                                                                                                                                           | Verified by experiment E14; no uninstall flow exists.                                                                                                                         |
| Addon-owned files outside `pkg-db` (B2) | Not applicable.                                                                    | Not adopted. Revisit when a real external addon exists; it needs a decision on a layering exception to `packages/README.md`.                                                                                                                           | Deferred.                                                                                                                                                                     |

### Tenancy (ADR 0007)

| Area             | Odoo 20                                                                                                                 | Rewrite                                                                                                                   | Status and evidence                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Tenant isolation | One database per customer is common practice; multi-company uses `company_id` rows. Practice not re-verified in source. | One database per tenant. Multi-company stays as `company_id` rows inside a tenant. No `tenant_id`, no row-level security. | Decided; migration loop and pools are not designed. A shared-cluster SaaS model would be a new decision. |

### Localization

| Area         | Odoo 20                                                                                                                      | Rewrite                                                                                                                                                                              | Status and evidence                                                                                                                                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Country data | 237 `l10n_*` addons; country fields are added to `res_company` and `res_partner` by `_inherit` (322 pairs are localization). | Core has no country columns on `res_company` or `res_partner`. Each country is an addon using the extension mechanism of ADR 0006. Charts of accounts are deployment data, not code. | Decided; blocked until the accounting slice exists and the tax tables are ported (the tax-configuration rule does not apply, ADR 0010). Priority countries: Vietnam, China, the United Kingdom and the United States (tax work, ADRs 0010 to 0013). |

### Prisma version

| Area        | Odoo 20   | Rewrite                                                                                          | Status and evidence                                                                                                                                                                                                                                                                                                                                            |
| ----------- | --------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ORM tooling | Odoo ORM. | Prisma stays at 7.10.1 and the schema stays portable (no Prisma-7-only constructs, small files). | Decided. A time-boxed one-day spike on Prisma 8 runs on a throwaway branch with the 131 models before the schema passes about 300 models: drift gate, generate time, CHECK, partial and expression indexes, views, partitions. The spike is scheduled, not done; Prisma 8 support for these is unknown. At last fetch (2026-11-26) `latest` was `8.0.0-rc.36`. |

### Consolidation

| Area        | Odoo 20                                                                           | Rewrite                                                                                                                                                                                                                                                                                                                      | Status and evidence                                                                                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table shape | 948 stored tables across 632 production addons; 818 are missing from the rewrite. | Light standardization everywhere (shared column conventions). Initially only the 24 merges that need no further decision (K02 tags, K03 stages, K12 template/instance). Pilot K02 tags before any decision-gated merge. Target 794 tables. A machine-readable mapping from Odoo table and column names to new names is kept. | Decided; nothing is merged yet. Merge counts come from a static scan assuming all addons installed. Behavior cost of each merge is unknown (S16). Import and name-mapping behavior are not implemented. |

### Schema generation (ADR 0008)

| Area          | Odoo 20                                            | Rewrite                                                                                                                                                                                                     | Status and evidence                                               |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Schema source | Python model declarations generate DDL at runtime. | Core Prisma is hand-written. A generator may produce only repeated shapes (mixin column groups, CHECK, indexes, join tables), and its output must pass the drift gate. Widening is decided after one slice. | Decided; generator not built or prototyped (feasibility unknown). |

### Live capture

| Area                    | Odoo 20         | Rewrite                                                                                                                                                                                                                                                                  | Status and evidence                                                                                   |
| ----------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Verifying static counts | Not applicable. | A disposable Odoo in Docker (empty database, no demo data) runs captures C1 (table set), C2 (column set), C3 (views) and C14 (raw DDL grep) from the design exploration. Results are counts and names only. Password hashes and secrets are never recorded or committed. | Run. 632 addons installed in an empty Odoo 20 database. Table set confirmed (2 of 948 scan tables do not exist, none missed). Stored columns 7,910 real vs 7,944 predicted. 116 of 7,181 "missing" columns do not exist. 24 views confirmed. Evidence: `packages/pkg-db/docs/evidence/odoo20-capture/README.md`. |

### Tax design (ADRs 0010 to 0013)

Only the `pkg-tax` computation (rows "Tax package tracer", "Tax package price inclusion", "Tax package groups and base propagation" and the #69 rows) is implemented; no tax schema, migration or loader exists. Status values: Decided (approved, not built), New behavior (intentional improvement over Odoo, not built), Unknown (behavior or cost not verified). Source for all Odoo statements is `odoo-old/addons/account/models/account_tax.py`, `account/models/partner.py` and `account_tax_python/` unless stated. Earlier rows that call tax tables or columns "blocked" by `rule:prisma:no-runtime-statutory-config` are historical; [ADR 0010](adr/0010-odoo-shaped-tax-storage.md) lifts that block. The tables stay unported until a schema ticket lands them.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Tax storage (ADR 0010) | `account_tax`, tax groups, repartition lines and fiscal positions are editable rows. | Same, ported with Odoo's shape: the 20 tables and 77 columns earlier slices skipped. The shared Prisma rule 12 does not apply to this repository. | Decided. Rule text lives outside this repository. Tables not created. Parity of behavior not tested. |
| Tax references | Document lines, products and reconcile models reference `account.tax` ids through relation tables. | Same: they reference `account_tax.id`. | Decided; not created. |
| Default tax data | Localization addons ship `account.tax`, group and fiscal position data as CSV and XML. | Vietnam, China, UK and US data from the `odoo-old/` `l10n_*` addons loads as deployment data. No legal-reference requirement. | Decided; loader not built. Whether every record of those addons loads without change is unknown. Other countries are not scheduled. |
| Date-versioned rates (ADR 0011) | A tax has one rate. A rate change means editing the tax or creating a new one. Effective dates do not exist. | Rate versions with `effective_from` and `effective_to`, non-overlap enforced in PostgreSQL. One open-ended version by default. The invoice date, or the taxable supply date when present, selects the version for invoices; other documents use their document date; undated drafts use today. Drafts recompute; posted entries never change. | New behavior; not built. Odoo behavior when a tax is edited under existing drafts is not verified. Temporal constraint needs PostgreSQL 18 or later and is not tested with this repository's Prisma drift gate. Localization versions ship only with provided dates and legal text, one `ready-for-human` ticket each. |
| Tax package | Python methods in `account_tax.py` (5,283 lines) and a hand-kept JavaScript copy in `account/static/src/helpers/account_tax.js`. | One `pkg-tax` package with a pure computation core (no I/O, no Prisma), usable by API and browser. Country entry files `vn.ts`, `cn.ts`, `uk.ts`, `us.ts` at the package root first; split into `addon-l10n-*` only when needed. | Decided; tracer, price inclusion, groups and base propagation built, with the round-globally core (next rows). The split trigger is not defined. |
| Tax package tracer (#66) | `compute_all` (`account_tax.py:4872-4989`) over `_get_tax_details` (`:1142-1340`): `raw_base = quantity * price_unit`, `float_round` per line, tax amount `raw_base * amount / 100.0` (`:1122`), totals rounded by `currency.round`. | `packages/pkg-tax` entry point `computeAll` with camelCase types (`totalExcluded`, `totalIncluded`, `taxesData[].taxId/baseAmount/taxAmount`). Scope: `percent` taxes, price excluded, no `include_base_amount`, `round_per_line`, one currency, `excludedTaxIds` like `filter_tax_function`. Anything else throws. All rounding goes through `@odoo/pkg-currency/float-round`; sums and products keep Odoo's operation order, IEEE doubles, no Decimal. | Built. Oracle: `test_taxes_filtering` ported (`tests/odoo-ported.test.ts`, Odoo field names kept). Deferred tests are listed in the row "Tax package groups and base propagation (#68, second slice)". 49 float vectors (0.1+0.2, 1.005, 2.675, 1e15 to 1e16 amounts, negative amounts, -0.0 inputs, tiny bases, 0.05, 1, 0.001 and 100 rounding steps, multi-tax order) were produced by running `odoo-old/odoo/tools/float_utils.py` `float_round` with the same operation order in Python (`tests/fixtures/generate-float-vectors.py`) and are compared bit for bit, sign of zero included (`Object.is`). No JS-vs-Python difference found in those vectors. Notable Odoo behavior kept: `float_round` of a small negative value returns `-0.0` inside `_get_tax_details`, but `compute_all` returns `+0.0` because `_add_accounting_data_to_base_line_tax_details` adds a `0.0` delta to each repartition amount (`account_tax.py:2490-2510`). `computeAll` therefore added `+ 0` to each returned `taxAmount` (replaced in the second slice of #68 by the port of that repartition step, which also adds the rounding delta; see the row "Tax package groups and base propagation"), and `raw_base + extra_base` keeps its own `+ 0` term. **Fixed in #67:** the #66 tracer returned `-0` for those tax amounts; the real-Odoo vectors tracer-070, 078, 100, 127 and 171 showed `0.0`. Code and the two affected float vectors are corrected. `no I/O` is asserted by `tests/no-io.test.ts` (no `@prisma/*`, `node:*`, `fetch`, `Date.now`), not by a lint rule. Equality with Odoo beyond the vectors is unverified. The differential harness against Docker Odoo is #67; #68 extends the scope (next row). |
| Rounding primitive | `float_round` on IEEE doubles. | `float_round` becomes a new entry point of `pkg-currency`; today it is private in `addon-uom`, which `pkg-*` cannot import. Numbers follow Odoo per [ADR 0001](adr/0001-odoo-money-compatibility.md). | Built: entry point `@odoo/pkg-currency/float-round`, code moved unchanged from addon-uom; the 28 float vectors and 4 `floatRound` error vectors from the addon-uom oracle fixture, plus 110 HALF-UP/HALF-DOWN/HALF-EVEN/UP/DOWN cases (`precision_digits` and `precision_rounding`) generated by running `odoo-old/odoo/tools/float_utils.py`, run against it (`packages/pkg-currency/tests/float-round.test.ts`, passing). Equality with Odoo beyond those vectors is unverified. |
| Tax package price inclusion (#68, first slice) | `_is_price_included` (`account_tax.py:905-925`), `_batch_for_taxes_computation` (`:927-979`), `_propagate_extra_taxes_base` (`:981-1085`), `_eval_tax_amount_*` (`:1089-1140`), `_get_tax_details` (`:1142-1340`), `compute_all` special modes (`force_price_include` context and `handle_price_include`, `:4934-4938`). | `computeAll` takes `percent`, `division` and `fixed` taxes with `priceIncludeOverride`, `companyPriceInclude` (default `tax_excluded`, as `account_price_include`), `isBaseAffected` (default true), `documentTaxMode` and `specialMode` (`false`, `total_excluded`, `total_included`). `isPriceIncluded` is exported. `taxesData[].priceInclude` is `_is_price_included(document_tax_mode)` without the special mode, as `compute_all` returns it. Batches, the three evaluation passes (fixed in reverse order, price included in reverse, price excluded forward), the `-1` propagation branches and the base loop keep Odoo's operation order (`((raw_base * factor) * amount) / 100.0`, batch sums in reverse sort order, `+ 0` terms). **Corrected in the second slice:** this slice summed left to right, but Python 3.12 `sum()` of floats is compensated (next row). Differences, all intentional: reverse-charge (`hasNegativeFactor`) throws a clear error (`round_globally` stopped throwing in #69, first slice); a negative-factor tax is only ever "not price included" in `isPriceIncluded`. | Built (first slice; groups and base propagation are the next row). Evidence: `tests/vectors/price-included.json`, 200 of 200 cases exact with `Object.is` (seed 20260168; generator `price-included-random-v1`; 31 pinned cases for 1.005, 2.675, 0.1 + 0.2, -0.0, division 100, a batch summing to -100, 1e8 to 1e11, negative price and quantity, special modes, document mode, company default, JPY and KWD; the rest random, percent/division/fixed, 1 to 3 taxes, shared sequences, special modes false, `total_excluded`, `total_included`). Unit tests: `tests/compute-all.test.ts`. Ported Odoo tests (`round_per_line` sub-cases, compared after `float_round` at 0.01 like `compare_taxes_computation_values`): `test_taxes_filtering`, `test_random_case_1` to `_7`, `_9`. Deferred: every `round_globally` sub-case and the special-mode symmetry checks that Odoo runs only for it (#69), `test_random_case_10_reverse_charge` (#70), `test_percent_taxes_for_l10n_in`, `test_division_taxes_for_l10n_br`, `test_fixed_taxes_for_l10n_be` (`round_globally`, #69), `test_adapt_price_unit_to_another_taxes` (product and fiscal position, #71), and the `_run_js_tests()` calls. Unknown: the JS mirror `account_tax.js` is not executed, so JS-versus-Python agreement is untested; `handle_price_include=False`, `product`, `product_uom`, `partner`, `is_refund`, discount, repartition factors and tags, currencies other than USD, JPY and KWD, the `taxes[].taxes` subsequent-tax lists. |
| Tax package groups and base propagation (#68, second slice) | `_flatten_taxes_and_sort_them` (`account_tax.py:877-903`), `_batch_for_taxes_computation` (`:927-979`, the `include_base_amount` and `is_base_affected` terms of `same_batch`), `_propagate_extra_taxes_base` (`:981-1085`, all four branches), the `_get_tax_details` base loop (`:1273-1300`) and totals (`:1313-1318`); of `_add_accounting_data_to_base_line_tax_details` (`:2470-2515`) the one 100% tax repartition line, with `_distribute_delta_amount_smoothly` (`:1873-1938`); since #70 the general repartition path replaces it (row "Tax package repartition lines and tags (#70)"). Odoo 20 requires Python 3.12 or later (`odoo/release.py:39`, `MIN_PY_VERSION = (3, 12)`), whose `sum()` of floats is compensated (Neumaier, `Python/bltinmodule.c` `builtin_sum_impl`). | `GroupTaxInput` (`amountType: 'group'`, `children`) in `computeAll`'s `taxes`; `taxesData[].groupTaxId`; `includeBaseAmount` and `isBaseAffected` take effect. Every Python `sum()` of the ported code goes through `pythonSum` (entry point `@odoo/pkg-tax/python-sum`), a bit-for-bit port of CPython 3.12 `sum()` of floats from the int start 0 (batch percentages, batch tax totals, the `total_included` sum). Each returned `taxAmount` is `currency.round(amount * 1.0 * 1.0)` plus the delta `amount - rounded` redistributed at the currency's decimal places, as Odoo does for one tax line of factor 1.0; `float_round` is not idempotent for large amounts, so this delta can be one unit (vector `groups-065`, KWD, `691903747016.6011`). Intentional differences: children are embedded objects, not ids; a group inside a group throws `Nested group of taxes are not allowed` at compute time (Odoo rejects it on write, `:566-581`); the group tax's own `includeBaseAmount`, `isBaseAffected` and price-include fields are ignored, as in Odoo. Same as Odoo, verified by vectors: a tax id appears once, at its first position after sorting (the recordset union `\|=`, `:898`, `:902`), so the same tax passed twice, a child also passed on its own and a child in two groups are computed once; a child in two groups reports the last group in sort order. The JS mirror `account_tax.js:40-62` does not dedupe; it is not executed here. Still throwing or not built at the time: reverse charge and repartition with several lines, factors other than 100%, or tags (built in #70, rows below); cash rounding, multi-currency conversion and tax totals (#69, later slices) have no input. | Built. Evidence: `tests/vectors/groups.json` (seed 20260169, generator `groups-random-v1`, 27 pinned cases: Odoo's docstring `[G, B([A, D, F]), E, C]` as `groups-000`, one child, an empty group alone and next to a leaf, equal group sequences, group sequence between its children's, a child also passed before and after its group, the same leaf and the same group passed twice, a child in two groups, price-included and mixed children, `include_base_amount` on the group, the two `test_taxes_ordering` shapes, the special modes, document mode, company default, JPY and KWD; the rest random) and `tests/vectors/base-propagation.json` (seed 20260170, generator `base-propagation-random-v1`, 99 pinned cases: the six scenarios in the comments of `_propagate_extra_taxes_base` with `is_base_affected` true and false under all three special modes, adjacent `include_base_amount` taxes, a division batch summing to 100%, a price-included batch summing to -100%, the shapes of `test_random_case_8` and `test_fixed_tax_price_included_affect_base_on_0` at 0.0 and -0.0, 1.005, 2.675, 0.1 + 0.2, 1e8 to 1e11, negative price, negative and zero quantity, JPY, KWD, two grouped cases; the rest random). 200 of 200 cases exact with `Object.is` in each file. Odoo raised no error on any pinned shape (duplicates, empty groups, a child in two groups, a child also passed on its own). `tracer.json` and `price-included.json` were recaptured with the extended harness and are byte-identical. `pythonSum` is compared with `Object.is` to 317 sums computed by Python 3.12.16 in the capture image (`tests/fixtures/generate-python-sum.py`, seed 20260171; 51 of them differ from a left-to-right sum; -0, inf and NaN included). Unit tests: `tests/compute-all.test.ts`, `tests/python-sum.test.ts`. Ported Odoo tests (`round_per_line` sub-cases): `test_taxes_ordering`, `test_random_case_8`, `test_fixed_tax_price_included_affect_base_on_0`, plus those of the first slice. Deferred: as in the first slice (every `round_globally` sub-case and the special-mode symmetry checks, #69; `test_random_case_10_reverse_charge`, #70; the three l10n tests, all `round_globally`, #69; `test_adapt_price_unit_to_another_taxes`, #71; `_run_js_tests()`). Not ported, outside the ticket: `test_account_tax.py`, `test_taxes_base_lines_tax_details.py` (Unknown). Unknown: `handle_price_include=False`, `product`, `partner`, `is_refund`, discount, repartition factors and tags, currencies other than USD, JPY and KWD, the `taxes[].taxes` subsequent-tax lists (`taxes` and `tax_ids` outputs are not compared), `filter_tax_function` through `compute_all` (only `excludedTaxIds` in ported tests). |
| Tax package round globally core (#69, first slice) | `_get_tax_details` with `rounding_method` (`account_tax.py:1142-1340`), `_add_tax_details_in_base_line` (`:1748-1822`), `_normalize_target_factors` and `_distribute_delta_amount_smoothly` (`:1836-1938`), `_round_tax_details_tax_amounts` (`:1941-2037`), `_round_tax_details_base_lines` (`:2039-2148`), `_round_base_lines_tax_details` (`:2229-2339`), `_aggregate_base_line_tax_details` and `_aggregate_base_lines_aggregated_values` (`:2566-2770`), and `compute_all` with the company default `round_globally` (`:4872-4989`, `company.py:132`). | `packages/pkg-tax` entry points `computeBaseLinesTaxDetails(baseLines, company)` (the pair `_add_tax_details_in_base_lines` + `_round_base_lines_tax_details`), `getTaxDetails` (`_get_tax_details`, unrounded totals), `aggregateBaseLineTaxDetails`, `distributeDeltaAmountSmoothly`, and `computeAll` with `roundingMethod: 'round_globally'`. Pure data, camelCase: the rounding method is an input (`company.taxCalculationRoundingMethod`; `computeAll` requires it since #70 (it used to default to `round_per_line`), while Odoo's `compute_all` follows the company); each base line carries its `rate` (no date lookup) and its currency; currencies carry `rounding` and `decimalPlaces`. Sums use `pythonSum` where Odoo calls `sum()` and `+=` where Odoo does; Python `round()` is half to even (`lib/py-round.ts`); the sorts are stable; rounding goes through `floatRound`. **Normalization:** `computeBaseLinesTaxDetails` follows the kwargs path of `_prepare_base_line_for_taxes_computation`, which loads each field with `extra_values[field] or fallback` (`:1583-1584`): a falsy `priceUnit`, `quantity` or `discount` (0 or -0) becomes +0.0 and `rate` 0 becomes 1.0. Odoo's record/dict path does not normalize; the pure-data API corresponds to the kwargs path. Evidence: cases `round-globally-056`, `-076` and `-152`, where Odoo returns `+0.0` raw totals for a -0.0 price and the first TS version returned -0. **Not ported (Deferred):** `_round_tax_details_tax_amounts_from_tax_lines` (`:2150`) needs journal items and tax repartition records, so `computeBaseLinesTaxDetails` has no `taxLines` input (a no-op in every ported test); `manual_total_excluded*`, `manual_tax_amounts` and `computation_key` come from global discount and down payment (deferred) and equal Odoo's `None`; `special_type` (`cash_rounding`, `non_deductible`, `early_payment`) is not an input; the modes `included` and `excluded` of the two `_round_tax_details_*` methods, which Odoo never passes, are not ported (only `mixed`). `getTaxDetails` throws for reverse charge (#70) and has no fiscal position (#71). `compute_all` rounds both totals and the repartition amount only; its `account` and tags fields are out of scope. **Ported Odoo tests** (`tests/base-lines-tax-details.test.ts`, Odoo's literals compared with `Object.is`, stricter than Odoo's `assertDictEqual`): `test_dispatch_delta_on_base_lines`, `test_dispatch_delta_on_net_zero_tax` (2 sub-tests), `test_include_base_amount_in_aggregate_base_line_tax_details`. Deferred: `test_global_discount_raw_gross_total_excluded` (global discount), `_run_js_tests()` (the JS mirror is not executed). The `round_globally` sub-cases of `test_taxes_computation.py` are ported in the multi-currency slice (next row). | Built. Evidence: `tests/vectors/round-globally.json` (version 3, `kind: document`, seed 20260171, generator `round-globally-random-v1`, 200 cases, 17 pinned including the cases above, 40 single-line cases also passed to `compute_all`, USD, JPY and KWD as document and company currency, both rounding methods), captured from a real Odoo 20 in Docker (same pinned image and commit as the other vectors); 200 of 200 exact with `Object.is`, every line total, delta, raw and rounded tax and base amount in both currency fields. The first run matched 193 of 200: the 3 `-0` cases above (resolved by the normalization) and 4 comparator-only differences in the derived `total_void` (resolved in the comparator, which now starts from the unrounded `raw_total_excluded_currency`; no tolerance). The four older vector files recaptured byte-identical. Unit cases of the delta distribution come from running Odoo's own method (`tests/distribute-delta.test.ts`). Multi-currency is the next row. Unknown: deltas that exceed the factor count (Odoo raises IndexError; TS throws, no vector reaches it). |
| Tax package multi-currency (#69, second slice) | The currency paths of `_add_tax_details_in_base_line` (`account_tax.py:1748-1822`: `x / rate if rate else 0.0` for the company amounts), `_round_base_lines_tax_details` (`:2229-2339`: `currency.round` for the document currency, `company.currency_id.round` for the company amounts, one delta per currency) and `res.currency.rate` (`res_currency.py:174-235`, `_get_rates`, `_compute_current_rate`: the effective rate is the document currency's rate over the company currency's rate, a missing row or a 0 rate reads as 1.0). `round_globally` sub-cases of `test_taxes_computation.py` deferred from #68. | No new entry point: `computeBaseLinesTaxDetails` already takes `rate` per base line and a `currency` per base line and company, each with `rounding` and `decimalPlaces`. The caller supplies the rate; there is no date lookup, no `res.currency.rate` rows and no currency conversion in the package. A rate of 0 is normalized to 1.0 (kwargs path, row above), so a 0 rate is not reachable from Odoo's rate rows either. **Ported Odoo tests** (`tests/odoo-ported-round-globally.test.ts`, 40 calls, each with the special-mode symmetry checks of `_assert_sub_test_taxes_computation`, compared after `float_round` at 0.000001 as Odoo does): the `round_globally` calls of `test_random_case_1` to `_9` (:66-:480, 14 calls) and of `test_percent_taxes_for_l10n_in` (:545), `test_division_taxes_for_l10n_br` (:783) and `test_fixed_taxes_for_l10n_be` (:831) (26 calls). The data comes from running Odoo's test methods against a recording stand-in for `assert_taxes_computation`, so the tax setups are Odoo's own. Deferred: `test_random_case_10_reverse_charge` (:496, #70), `test_adapt_price_unit_to_another_taxes` (:1092, #71), `_run_js_tests()` (the JS mirror is not executed). | Built. Evidence: `tests/vectors/multi-currency.json` (version 3, `kind: document`, seed 20260172, generator `multi-currency-random-v1`, 200 cases, 6 pinned), captured from a real Odoo 20 in Docker (same pinned image and commit). Each case creates its own `res.currency` records (rounding in 1, 0.1, 0.01, 0.05, 0.001, 0.0001) and `res.currency.rate` rows, sets `company.currency_id`, and records in every line's `rate` the value Odoo reads back as `currency.rate` (184 of 200 cases have a document currency other than the company currency, rates from 0.0002 to 7500; the company currency is the document currency, USD, JPY, KWD or a created currency). 200 of 200 exact with `Object.is` on the first run, every raw and rounded total, delta and tax and base amount in both currency fields. All five older vector files recaptured byte-identical. Every vector currency has `decimalPlaces = ceil(log10(1 / rounding))`. Unknown: a rate that Odoo cannot produce (negative, NaN) and a different rate per line of one document (every case uses one rate per document); `compute_all` with a foreign currency is not captured (it has no rate). |
| Tax package tax totals and cash rounding (#69, third slice) | `_get_tax_totals_summary` (`account_tax.py:2771-3060`): global totals, tax groups sorted by `(sequence, id)`, subtotals ordered by `preceding_subtotal` (default label `"Untaxed Amount"`), `involved_tax_ids`, the display base amounts (`False` for fixed-only groups, the division branch for price-included division groups), `same_tax_base` from `float_repr` (`odoo/tools/float_utils.py:313`), the cash rounding delta (`add_invoice_line` and `biggest_tax`, methods UP, DOWN and HALF-UP, the `special_type == 'cash_rounding'` lines winning over the argument) and the totals; its JavaScript mirror (`account_tax.js:~1167-1540`) is not executed. | `packages/pkg-tax` entry points `getTaxTotalsSummary(baseLines, currency, company, cashRounding?)` (call `computeBaseLinesTaxDetails` first) and `floatRepr`. Pure data, camelCase: `TaxGroupInput` (`id`, `name`, `sequence`, `precedingSubtotal`, `posReceiptLabel`, the only tax group fields Odoo reads) on `TaxInput.taxGroup` (a taxed line without one throws), `CashRoundingInput` (`rounding`, `strategy`, `roundingMethod`), `BaseLineInput.specialType` (`'cash_rounding'`), currencies with `rounding` and `decimalPlaces`; the caller supplies the rate. The result uses camelCase keys; `False` display amounts and POS labels are `null`; the `cashRounding*` and `hasBiggestTaxCashRounding` keys are absent unless Odoo sets them. Floating point: `+=` in Odoo's order from 0.0, `currency.round(base + tax)` before the cash rounding, `delta = expected - total` with its noise, `rate = abs(total_currency / total) if total else 0.0`, the first maximum for `biggest_tax` (strict `>` scan), `(base + tax) + cash_rounding_base` for the total, rounding only through `floatRound`. **`float_repr`:** Python formats the exact binary value and breaks ties to even (`"%.2f" % 0.125` is `0.12`) and keeps the sign of `-0.5` at 0 digits (`-0`); the JavaScript mirror uses `parseFloat(x.toFixed(d))` (`:1383`, `:1536`), which does not. Python is the oracle: `floatRepr` computes the digits from the double's exact value with BigInt (`toFixed` is forbidden in `lib/`). **Formatted strings:** `_get_tax_totals_summary` produces no currency-formatted strings (the only string work is `float_repr` as a set key), so nothing is deferred to the frontend (#89) for them; `name` is the English default label `"Untaxed Amount"` and its translation is left to the frontend. **Not ported:** the `non_deductible` block (`:3026-3052`, not in the JavaScript part; `specialType` has no such value and a runtime `non_deductible` throws, #70); reverse charge (#70) and fiscal position (#71) stay throwing or absent; `_exclude_tax_groups_from_tax_totals_summary` (`:3062`, a post-processing helper, Deferred). **Ported Odoo tests** (`tests/tax-totals-ported.test.ts`, 44 scenarios of `test_taxes_tax_totals_summary.py` extracted by running Odoo's own `_test_*` generators against a stand-in for `TestTaxCommon`, `tests/fixtures/extract-tax-totals-cases.py`; compared like `_assert_tax_totals_summary`, so every monetary value that `currency.is_zero` equals to the expected one is snapped first, an assertion detail of the Odoo test that the vectors do not use): `_test_taxes_l10n_in` (8), `_test_taxes_l10n_br` (8), `_test_taxes_l10n_be` (9), `_test_taxes_l10n_mx` (2), `_test_random_case_tax_included` (3), `_test_cash_rounding` (3), `_test_mixed_combined_standalone_taxes` (4), `_test_preceding_subtotal` (2), `_test_preceding_subtotal_with_tax_group` (1), `_test_preceding_subtotal_with_include_base_amount` (1), `_test_discount_with_round_globally` (2), `_test_price_included_taxes_with_0_price_excluded_tax` (1). Deferred: the four reverse-charge generators `_test_reverse_charge_taxes_1`, `_test_reverse_charge_taxes_2`, `_test_reverse_charge_percent_tax`, `_test_reverse_charge_division_tax` (6 scenarios, repartition lines, #70); every `test_*_invoices` method (`account.move`); `test_archived_tax_in_tax_totals` (`account.move`); `test_cash_rounding_with_excluded_tax_groups` (`_exclude_tax_groups_from_tax_totals_summary`); `_run_js_tests()` (the JavaScript mirror is not executed). | Built. Evidence: `tests/vectors/tax-totals.json` (seed 20260173, generator `tax-totals-random-v1`, 200 cases, 11 pinned) and `tests/vectors/cash-rounding.json` (seed 20260174, generator `cash-rounding-random-v1`, 200 cases, 7 pinned), version 3, `kind: document`, captured from a real Odoo 20 in Docker (same pinned image `2b553e25…` and commit), each recording the base-line tax details and the whole `_get_tax_totals_summary` result with Odoo's keys (the comparator maps them to camelCase). `tax-totals.json`: tax groups with sequence, `preceding_subtotal` and POS label, 98 foreign-currency documents (created currencies with rate rows), 78 with 2 or more groups, 44 with 2 or more subtotals, 35 with a fixed-only group, 45 with a price-included division tax. `cash-rounding.json`: both strategies (112 `add_invoice_line`, 88 `biggest_tax`), UP (50), DOWN (38) and HALF-UP (112), roundings 0.05, 0.1, 1, 0.5, 0.01, 0.25 and 5, 111 foreign-currency documents, 45 with a `cash_rounding` line, 86 with a cash rounding delta in the summary, 36 with `has_biggest_tax_cash_rounding`. 200 of 200 exact with `Object.is` in each file on the first run that compared numbers (key sets must match too, so a missing or extra key is a diff). The first capture recorded database ids for `currency_id` and `company_currency_id`; that was a capture-script error, fixed by recording the local ids, not a computation difference. The six older vector files recaptured byte-identical (the currency helpers moved to `capture-document-generators.py` without changing any `rng` call). Unknown: a document whose base lines use different currencies (the summary assumes one), a negative or NaN rate, `cash_rounding` records with conditions (`currency_ids`, partner categories, payment methods), which `_get_tax_totals_summary` does not read, and the JavaScript mirror's results (not executed). |
| Tax package required rounding method (#70) | `compute_all` reads `company.tax_calculation_rounding_method`, which always has a value (`account_tax.py:4872-4989`). | `ComputeAllInput.roundingMethod` is required, with no default. `getTaxDetails` and `computeAll` no longer fall back to `round_per_line`, so a caller that forgets the company setting fails to compile instead of rounding per line silently. | Built. Evidence: `bun check` type-checks every caller; `tests/compute-all.test.ts`, `tests/float-vectors.test.ts`, `tests/groups-propagation.test.ts` and `tests/round-globally.test.ts` pass `roundingMethod: 'round_per_line'` explicitly, and every vector file still matches exactly. |
| Tax package repartition lines and tags (#70) | `_add_accounting_data_to_base_line_tax_details` (`account_tax.py:2413-2565`) called by `compute_all` (`:4872-4989`) with `compute_all_use_raw_base_lines`: the `invoice_repartition_line_ids` or `refund_repartition_line_ids` of each tax, `currency.round(amount * factor * sign)` per tax line, the delta spread by `_distribute_delta_amount_smoothly` (`:1873-1938`) in both currencies; `tax_tag_ids` of the base line (`base_tags`), `tax_tags` of each line with the base tags of the later taxes when the tax includes its base amount; `get_tax_tags` (`:4866`); `total_void`. | `TaxInput.repartitionLines` (`id`, `factorPercent`, `repartitionType`, `documentType`, `accountId`, `tagIds`, `useInTaxClosing`, `sequence`); absent means Odoo's default base and tax lines of 100% with no account or tag (`taxRepartitionLineId: null`). Account and tag ids are opaque values of the caller (`OpaqueId`); pkg-tax never looks them up. `computeAll` takes `isRefund` and `productTagIds` and returns one `taxesData` entry per tax line (`accountId`, `taxRepartitionLineId`, `useInTaxClosing`, `isReverseCharge`, `tagIds`, `taxIds`), `baseTags` and `totalVoid`. A refund selects its lines and tags and never negates amounts. A tax with no tax line of the needed sign has no entry (the case of `test_distribute_delta_amount_smoothly_empty_target_factors`, `test_account_tax.py:622`). Cash-basis taxes and the grouping keys are in the rows below. | Built. Evidence: `tests/vectors/repartition.json` and `tags.json` (version 4, `kind: accounting`, seeds 20260175 and 20260177, generators `repartition-random-v1` and `tags-random-v1`, 200 cases each, USD company with USD, JPY and KWD lines, both rounding methods, invoice and refund, product tags, splits such as 33.33/66.67 that need the delta), captured from a real Odoo 20 in Docker and 200 of 200 exact with `Object.is` on every number and in order on every id list; `tests/accounting-coverage.test.ts`; ported `test_repartition_line_in` (`test_tax.py:78`) in `tests/repartition.test.ts`. The first capture read the repartition lines straight after `create`, in command order; the capture now flushes and reads the taxes back, so the lines come in `_order` as in production (the TS port sorts by `(sequence, id)`). |
| Tax package reverse charge (#70) | `has_negative_factor` is computed from the invoice tax lines (`account_tax.py:476-479`); such a tax is never price included (`:905-925`). `_get_tax_details` (`:1190-1340`) adds a reverse-charge entry after the tax: a copy of its data made before any amount, with the negated amount and the same base and subsequent taxes; the base loop adds the batch's reverse amounts to `total_tax_amount`; `total_included` sums every entry. The reverse entry takes the lines with `factor < 0.0` and the sign -1.0. | `hasNegativeFactor` is derived from `repartitionLines` (no input flag). `getTaxDetails` emits the reverse-charge entries (`isReverseCharge: true`) in Odoo's order and sums them as Odoo does (`pythonSum`); `computeAll` returns their repartition lines. `computeBaseLinesTaxDetails` computes them too (the PR-A guard that threw is removed); `getTaxTotalsSummary` sums every tax data, reverse entries included, as Odoo does. | Built. Evidence: `tests/vectors/reverse-charge.json` (version 4, seed 20260176, generator `reverse-charge-random-v1`, 200 cases: +100/-100 and split negative lines, mixed with plain taxes, groups, `include_base_amount`, price-include overrides, special modes, -0 and negative prices), 200 of 200 exact with `Object.is`; ported `test_random_case_10_reverse_charge` (`test_taxes_computation.py:496`, both sub-calls) in `tests/repartition.test.ts`; the document case in the same file; `tests/vectors/aggregate.json` (row below), 85 of whose 200 documents have a reverse-charge tax, 200 of 200 exact. |
| Tax package company currency of `computeAll` (#70) | `compute_all` rounds the company-currency amount of each repartition line with `company.currency_id`; those amounts only break ties in the sort of the delta distribution and are not returned. | `ComputeAllInput.companyPrecisionRounding`, defaulting to the line currency's `precisionRounding`. | Built. Evidence: every case of the four accounting vector files (with `cash-basis.json`) runs with a USD company and USD, JPY or KWD lines, with `companyPrecisionRounding` from the case; 800 of 800 exact. |
| Tax package accounting grouping keys and document accounting data (#70) | `_prepare_base_line_grouping_key` (`account_tax.py:2341`: partner, currency, analytic distribution, account, taxes), `_prepare_base_line_tax_repartition_grouping_key` (`:2359`: repartition line, group, the analytic distribution only `if tax.analytic or not tax_rep.use_in_tax_closing`, `tax_rep_data['account'].id or` the base line's account, subsequent taxes, tags, `__keep_zero_line: False`), `_add_accounting_data_in_base_lines_tax_details` (`:2548-2559`) on the rounded document amounts, and `_aggregate_base_line_tax_details` / `_aggregate_base_lines_aggregated_values` (`:2566-2770`) with those keys. | `BaseLineInput` takes `partnerId`, `accountId`, `analyticDistribution` and `productTagIds`; `TaxInput.analytic`. `addAccountingDataInBaseLinesTaxDetails(lines, company, { includeCabaTags })` returns copies with `taxTagIds` on each line and `taxRepsData` (amounts, account, taxes, tags, `groupingKey`) on each tax data; `aggregateBaseLines` is exported to aggregate a document by any key. A grouping key is an object with Odoo's fields plus a `key` string (the analytic distribution with its entries sorted, as dicts compare by value). An id of `0` or `''` is falsy as in Python, so the account falls through to the base line's. | Built. Evidence: `tests/vectors/aggregate.json` (version 5, `kind: document`, seed 20260179, generator `aggregate-random-v1`, 200 documents of 1 to 3 lines with partners, accounts, analytic distributions, products, refunds, reverse-charge and cash-basis taxes, both rounding methods, USD, JPY and KWD), with every line's tax details, tags and repartition data and the aggregates by the key of the first and of the last repartition line of each tax data, 200 of 200 exact with `Object.is`; `tests/aggregate-coverage.test.ts`; `tests/hooks.test.ts`. |
| Tax package cash-basis flag and transition account (#70) | `tax_exigibility` and `cash_basis_transition_account_id` (`account_tax.py:150-160`); `_get_aml_target_tax_account` (`:5274-5283`) returns the transition account of an `on_payment` tax unless `force_caba_exigibility` (`include_caba_tags`) or the `caba_no_transition_account` context; the base tags, the line tags and the subsequent tags only count `if include_caba_tags or tax.tax_exigibility == 'on_invoice'` (`:2456`, `:2528`, `:2545`); `compute_all` returns `tax_exigibility` per line. | `TaxInput.taxExigibility` (default `on_invoice`) and `cashBasisTransitionAccountId`; `includeCabaTags` on `computeAll` and `addAccountingDataInBaseLinesTaxDetails`; `TaxData.taxExigibility`; `TaxData.accountId` is the target account. `caba_no_transition_account` is not an input (always unset). No cash-basis entry is created. | Built. Evidence: `tests/vectors/cash-basis.json` (version 4, seed 20260178, generator `cash-basis-random-v1`, 200 cases: `on_payment` taxes with and without a transition account, mixed with `on_invoice` taxes, `include_caba_tags` true and false, reverse charge, refunds and product tags), 200 of 200 exact, and the cash-basis documents of `aggregate.json`; `tests/accounting-coverage.test.ts`. `caba_no_transition_account`: Unknown (not captured). |
| Tax package hook seams (#70) | Modules override `_prepare_base_line_for_taxes_computation`, `_prepare_base_line_grouping_key`, `_prepare_base_line_tax_repartition_grouping_key`, the `mode` of `_round_tax_details_tax_amounts` / `_round_tax_details_base_lines` (`'mixed'` by default) and pass a `filter_tax_function`. | `lib/hooks.ts` types those seams (`TaxComputationHooks`) with Odoo's defaults and the document functions take them internally; they are not exported from `index.ts` (option tickets #83-#88 will). Only the `'mixed'` rounding mode is ported. | Built (internal). Evidence: every document vector runs through the default hooks; `tests/hooks.test.ts` checks the defaults through the entry points. |
| Tax package repartition factor checks (#70) | `_validate_repartition_lines` (`account_tax.py:529-566`) rejects on write a tax whose positive tax factors do not add up to 100%, whose negative ones are not -100%, or whose invoice and refund lines differ. | Not ported: pkg-tax computes with whatever lines it gets and adds no rule. A tax with no positive tax line yields no entry, as in Odoo. | Unknown for invalid lines (no vector can be captured, Odoo refuses them). `test_account_tax.py::test_negative_factor_percent` is deferred. |
| Tax package Odoo test cases of #70 | `test_taxes_computation.py`, `test_tax.py`, `test_account_tax.py`, `test_taxes_base_lines_tax_details.py`, `test_account_move_line_tax_details.py`. | Ported (PR-A): `test_random_case_10_reverse_charge` (`test_taxes_computation.py:496`), `test_repartition_line_in` (`test_tax.py:78`), `test_distribute_delta_amount_smoothly_empty_target_factors` (`test_account_tax.py:622`, the helper in `tests/distribute-delta.test.ts`, the no-positive-line tax in `tests/repartition.test.ts`); re-run unchanged: `test_dispatch_delta_on_base_lines`, `test_dispatch_delta_on_net_zero_tax`, `test_include_base_amount_in_aggregate_base_line_tax_details`. Ported (PR-B): `test_include_base_amount_in_aggregate_base_line_tax_details` (`test_taxes_base_lines_tax_details.py:208`) grouped by the default accounting grouping key of the repartition lines, same amounts, in `tests/base-lines-tax-details.test.ts`. Deferred: `test_global_discount_raw_gross_total_excluded` (global discount); the 24 tests of `test_account_move_line_tax_details.py` (journal items and the `_get_tax_details` SQL, including `test_different_accounts`, `test_tax_on_payment`, `test_amounts_sign`); `test_negative_factor_percent` (write constraint). | Built (ported cases pass); Deferred cases listed. |
| v1 computation scope | `compute_all`, price-included, groups, `include_base_amount`, `is_base_affected`, repartition lines and tags, per-line and global rounding, multi-currency, tax totals, fiscal position matching and mapping. | Same scope as v1. | Decided; tracer, price inclusion, groups, base propagation, round globally, multi-currency, tax totals and cash rounding built (rows above); the rest not built. |
| Deferred tax features | Journal-item sync, cash-basis entries, the tax report engine, EDI payloads (Viettel, UBL), global discount and down-payment dispatching. | Separate later tickets, not in v1. | Deferred; no behavior claimed. |
| Tax formulas (ADR 0013) | `account_tax_python` evaluates a restricted expression subset in Python and in JavaScript (`tools/formula_utils.py`). | One TypeScript evaluator for the same subset, used on server and browser. Save-time validation uses the ported rules plus a length limit. Evaluation has a time limit. No arbitrary code runs. | Decided; not built. The Odoo JavaScript evaluation path was not read. The new length and time limits are additions, with values undecided. |
| Company tax options (ADR 0012) | Addons override computation methods (withholding filter, US zero lines, PT rounding, base-line preparation, ten or more addons). | A typed catalog of options in `pkg-tax`, enabled per company. Loading a localization enables its options by default. Conflicts are rejected on save. Application order is fixed by the catalog. With no option, results equal core `account`. | Decided; not built. The per-hook inventory is not complete. Interactions outside declared exclusions are untested. Option interface deferred to the frontend phase. |
| Tax differential vectors (#67) | `account.tax.compute_all(price_unit, currency, quantity)` on real `account.tax` records in a disposable Odoo 20. | `packages/pkg-tax/scripts/capture.sh` (shell wrapper) and `capture.py` (runs in `odoo-bin shell`) capture the inputs and every number Odoo returns into `packages/pkg-tax/tests/vectors/tracer.json` (versioned JSON). `tests/differential.test.ts` compares each number with `Object.is` (`-0` differs from `0`) and prints one line per difference. Not run in CI and no bun task starts it. Recapture: `ODOO_OLD=<odoo-old checkout> packages/pkg-tax/scripts/capture.sh [tracer|price-included|groups|base-propagation|round-globally|multi-currency|tax-totals|cash-rounding|all]` then `bun fmt` (set `REBUILD=1` to rebuild the image). | Built. Oracle: Odoo 20 commit `67611077d3ee`, module `account` only, empty database, no demo data, Python base image and `postgres:19` pinned by digest; apt pinned by dated snapshot and package versions, pip by `pip-constraints.txt` (the header records `imageInputsSha256`, the digest of those build inputs, and the local image ID for information only). The image is reproducible in its inputs, not bit for bit: no pip hashes, the build needs `snapshot.debian.org` and PyPI, and four transitive apt packages differ from the image of the first capture (see `packages/pkg-tax/scripts/README.md`). The script refuses to run on any other commit. Coverage: 200 random cases (seed 20260101), percent taxes, price excluded, `round_per_line`, one currency (USD, rounding 0.01), 0 to 3 taxes with shared sequences, negative and zero prices and quantities, -0.0 prices, decimal ties and large values. All 200 match exactly after the `-0` fix above. `total_void` is not returned by `pkg-tax`; the test derives it from the returned amounts (valid only while repartition lines have no account, as in the empty database). Scope `price-included` (#68) adds `tests/vectors/price-included.json` (version 2, row above); scopes `groups` and `base-propagation` (#68) add `tests/vectors/groups.json` and `tests/vectors/base-propagation.json` (version 2, group entries carry their `children`). Unknown (no vectors yet): `round_globally`, other currencies and rounding steps, `is_refund`, product and partner arguments, repartition factors other than one 100% line, tags. The 49 float vectors from #66 stay in `tests/fixtures` for the named pitfall tests; they come from Odoo's `float_utils.py` run in Python, not from a real Odoo. Evidence: `packages/pkg-tax/tests/vectors/tracer.json`. |
| Tax test oracle | Odoo's tests (`account/tests/test_taxes_*.py`, `account_tax_python/tests`). | Port those tests first, then rewrite them as our own. A differential harness runs identical inputs on a disposable Odoo 20 in Docker and on `pkg-tax`, comparing every number. Results are stored as fixed vector files so CI does not run Odoo. Vectors are recaptured on major changes. | Decided; harness built for the tracer, price-inclusion, groups and base-propagation scopes (rows above). Parity result: 200 of 200 cases exact in each of `tracer.json`, `price-included.json`, `groups.json` and `base-propagation.json`; everything else unknown. Ported and deferred Odoo tests are listed in the row "Tax package groups and base propagation (#68, second slice)". |

### Open points

- **Third priority country ("Anh").** The user listed Vietnamese, Chinese and "Anh". It is unclear whether this means the UK, the US, or English-language support. For tax work the user has since named the UK and the US as priority countries alongside Vietnam and China. Outside tax work it is not decided; do not assume.
- Per-tenant migration runner, connection pooling and tenant provisioning are not designed (ADR 0007).
- Whether addon CHECKs must carry catalog tests, and whether the experimental Prisma `tables.external` option is acceptable, are not decided.
- Which of the decision-gated merges (71 more tables) to adopt after the K02 pilot is not decided.
- Whether one union schema serves all deployments or each deployment profile gets its own build is not decided; ADR 0006 assumes one schema per build.
- The accounting slice remains unresolved. The tax-configuration rule no longer blocks it ([ADR 0010](adr/0010-odoo-shaped-tax-storage.md)); see Tax design above.

## Scope and open decisions

- V1 targets all discoverable Community addons, including country localizations, in verified slices. The approximately 670 discovered addons are a scope inventory, **not** a claim that they are implemented or can all be installed together.
- Enterprise capabilities are planned for v2 as an independent implementation. Their full inventory and requirements are not verified from the Community checkout. Migration must inventory Enterprise dependencies and block the affected cutover when support is absent; the v2 scope is not silently changed.
- Migration covers the entire source system: historical records, files, users and access, configuration, integrations, and custom addons. Where automation cannot prove equivalence, record a manual rewrite or design, write and test an explicit script within approved scope; a documentation-only, no-op, or blocked slice needs no new script. No capability is silently discarded.
- Typed REST and a Next.js BFF remain selected. RPC and OWL/QWeb stay deferred, not dropped. Live integration dependencies must be inventoried and the affected cutover blocked until an adapter or tested client migration exists.
- The NestJS `forRootAsync` `providers: []` rule needs a proposed correction and human approval through the rules workflow. The `rules:write` scope was unavailable, so no patch exists and no team rule was changed.
- Mandatory team `github-actions` rule #1 requires `bun-version-file: package.json` in Bun-native CI. For this task the user chose the floating `setup-bun` canary channel instead, overriding that guidance only for this change; see [Canary CI runtime switch](#canary-ci-runtime-switch-30-nov-2026). No rule patch, approval, or team rule change is claimed.
- Editable company tax configuration is required to preserve Odoo behavior. The team rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository ([ADR 0010](adr/0010-odoo-shaped-tax-storage.md)). The tax tables are not yet ported.
- Existing Odoo deployments may contain custom addons, fields, data, and PostgreSQL objects not represented by the base snapshot. Their compatibility is unknown until inventoried.

## Compatibility decisions to verify

These are preservation goals, not confirmed differences:

- Preserve Odoo monetary results and rounding when observable behavior is compared. Use Odoo's exchange-rate fallback, including its earliest-available and missing-rate behavior. See `docs/adr/0001-odoo-money-compatibility.md`.
- Preserve one canonical identity for each migrated Odoo partner, including contact and address uses. Odoo address selection and synchronization require behavioral oracle tests.
- Preserve a shared accounting-move and accounting-line identity for invoices, refunds, receipts, and journal entries, including drafts. Splitting data into facets must not create a second accounting identity or line set.
- The first foundation schema is mapped in `packages/pkg-db/docs/schema-foundation-map.md`. Its deferred fields and unenforced invariants remain open; schema validation is not behavioral equivalence.
- A schema and successful migration alone do not prove authorization, import, accounting, or addon behavior. Record oracle results and any approved differences as those services are implemented.

### Port stack: slice S11, tier padding and exact Odoo physical names (migrations `t00_` to `t09_` renamed, 6 new `*__odoo_column_names`)

Resolves the two open decisions raised in S1 to S10 that the user answered: zero-pad migration tiers, and keep Odoo names for physical columns and tables. Tests: `addon-tiers.test.ts`, `prisma-mapping.test.ts`, `odoo-column-names-upgrade.integration.ts`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Migration directory names | One DDL pass per installed addon, no tier. | `t<NN>_<addon>__<name>` with a two-digit tier. The 156 existing per-addon directories were renamed (`t1_` to `t01_`); migration SQL is unchanged. | Implemented. `addon-tiers.test.ts` requires two digits and the declared tier; the pinned list in `tests/migration-history.ts` has the new names. Directories are undeployed, so no applied-migration history changed. Tier 10 and above addons can now be added; they are not ported by this slice. Status of the earlier "Tier 10 and above" deferrals: unblocked, still deferred. |
| Applied migration names | Not applicable (Odoo has no Prisma migration ledger). | A database that applied the S1 to S10 migrations under the single-digit names (`t0_` to `t9_`) still lists those names in `_prisma_migrations`. `packages/pkg-db/scripts/rename-padded-migrations.sql` renames those rows to the `t<NN>_` names before `prisma migrate deploy`. Reason for the rename: Prisma applies directories in lexicographic order, so `t10_` would sort before `t2_`. | Implemented, upgrade step required for databases that applied the old names. Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f packages/pkg-db/scripts/rename-padded-migrations.sql` once, then `prisma migrate deploy`. The script is idempotent and leaves `checksum` unchanged because every renamed `migration.sql` is byte-identical (verified per directory by blob id). Verified on a disposable postgres:19 database that applied the 198 old names: after the script, `migrate deploy` applied only the 6 new `*__odoo_column_names` migrations, `migrate status` reported the schema up to date, and a second script run updated 0 rows. Main's pinned S1 names, `EXPECTED_MIGRATIONS` and `HISTORY_CHECKSUM` changed with this slice; `LEGACY_COUNT` and `LEGACY_CHECKSUM` did not (the 38 legacy directories are not renamed). |
| Physical column names | Odoo field names such as `private_street2`. | Physical `@map` names equal the Odoo field name even where the digit is not preceded by an underscore. Prisma field names are unchanged. | Implemented. `prisma-mapping.test.ts` accepts a `@map` that equals the snake_case of the Prisma identifier except for the underscore between a letter and a digit (`isAcceptedColumn`); any other difference still fails. Identifier rules are not relaxed. |
| Physical table names | Odoo table names. | `@@map` was not constrained by the guard. No existing table name was changed by it. | No table names needed restoring. Tables still use PascalCase model names (ADR 0003 and slice S8 note). Status: unchanged. |
| Restored columns | `res_partner.street_number2`, `barcode_nomenclature.gs1_separator_fnc1`, `fleet_vehicle_model.default_co2`, `hr_version.private_street2`, `account_report.filter_hide_0_lines`, `card_campaign.content_sub_section1` and `content_sub_section2`. | 7 columns renamed back by forward migrations `t02_base_address_extended__odoo_column_names`, `t03_barcodes_gs1_nomenclature__odoo_column_names`, `t05_fleet__odoo_column_names`, `t08_hr__odoo_column_names`, `t08_account__odoo_column_names`, `t09_marketing_card__odoo_column_names`. Two CHECK constraints on `CardCampaign` and one on `AccountReport` were renamed to match. | Implemented. `odoo-column-names-upgrade.integration.ts` replays the history, checks old and new names, and checks constraint names and definitions. Existing migrations were not edited. `docs/odoo-name-map.json` updated. |
| Columns already exact | `tip_percentage_1` to `_3`, `topping_label_1` to `_3`, `topping_quantity_1` to `_3`, `can_image_1024_be_zoomed`, `can_image_variant_1024_be_zoomed`. | Unchanged. | Verified in `odoo-old` source: Odoo itself uses the underscore here. |
| `l10n_*` columns | `l10n_au_trading_name` and about 30 more. | Physical names were already exact. Their Prisma fields stay snake_case (`l10n_au_trading_name`), not camelCase. | Not changed. Converting the identifiers to `l10nAuTradingName` with `@map` is now possible but was not done in this slice. Status: open, cosmetic. |
| Identifier collisions | Not applicable. | None found: no Prisma identifier changed, so no model or field collides or becomes ambiguous. | Verified by `prisma generate` and `prisma migrate diff` in the gate. |

### Port stack: Q4 pg_trgm and trigram indexes (migrations `t00_base__pg_trgm` and nine `*__trigram_indexes`)

Closes the S2 decision 6 skip: no migration enabled `pg_trgm`, so S2 to S8 did not port Odoo's trigram indexes. This entry supersedes every "trigram not ported" row and note in the S2 to S8 sections and in the stock sections above (lot and package names). Tests: `pg-trgm.integration.ts` (27 indexes, extension, planner use on a plain and a translated column), the two stock trigram tests in `stock.integration.ts` and `package-quant.integration.ts`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Extension | `has_trigram` is true only when `pg_trgm` exists; Odoo never creates it (`odoo/modules/db.py:372` has a TODO for `--extension=trigram,unaccent`). The 43-addon capture has only `plpgsql`; the 67-addon capture has `pg_trgm` 1.6. | `t00_base__pg_trgm` runs `CREATE EXTENSION IF NOT EXISTS pg_trgm`. It is trusted since PostgreSQL 13, so the database owner can run it. | Implemented. Gate on `postgres:19`. Different: the rewrite always has trigram indexes, Odoo only on databases where an administrator installed the extension. |
| Plain text indexes | `index='trigram'` creates `<table>_<column>_index` as `GIN (column gin_trgm_ops)` (`odoo/orm/registry.py`, around line 950). | 21 indexes with the same names and the same definition: `stock_picking` name and origin, `stock_package.name`, `stock_lot.name`, `mail_blacklist.email`, `mail_canned_response.source`, `account_move` name, ref, payment_reference, `account_move_line.ref`, `account_bank_statement_line.payment_ref`, `crm_lead` name, contact_name, partner_name, email_from, email_normalized, `event_registration.name`, `project_task.name`, `hr_applicant` email_from and email_normalized, `purchase_order.name`. Declared in Prisma as `@@index(..., type: Gin)` with `ops: raw("gin_trgm_ops")`. | Implemented and tested (definitions read from `pg_indexes`). Drift gate passes. `stock_lot.name` and `stock_package.name` are `String` here; Odoo has them indexed only on profiles with the extension. |
| Translated columns | A translated field is `jsonb`; the index is `GIN ((jsonb_path_query_array(col, '$.*')::text) gin_trgm_ops)`. | 6 indexes with that expression: `product_category.name`, `product_template.name`, `account_analytic_account.name`, `account_account.name`, `hr_job.name`, `project_project.name`. These are raw SQL; Prisma cannot declare an expression index. | Implemented and tested (planner uses `product_template_name_index` for a matching `ILIKE` with sequential scans disabled). `prisma migrate diff` ignores expression indexes, so the drift gate neither reports nor protects them; the test is the only guard. |
| `unaccent` | When `unaccent` is installed and immutable the index expression is wrapped in `unaccent(...)`. | Not wrapped. No `unaccent` extension is installed or required. | Different. Odoo queries that call `unaccent` on a column will not use these indexes. Not measured; no query-plan comparison against a real Odoo database. |
| Not ported | `sale_order.name`, `website_sale` product `Html` columns, `repair.name`, `l10n_ar`, `l10n_hu_edi`, `l10n_my_edi` trigram columns. | None. The tables or columns do not exist in the rewrite (`sale`, `repair` and `website_sale` are not ported; the l10n columns belong to addons without a sidecar for them). | Open: add the indexes when those tables arrive. |
| `account_move` `regexp_replace` index | `account_move_sanitize_payment_ref_idx` on `regexp_replace(COALESCE(payment_reference, ref, ''), '[^a-zA-Z0-9]', '', 'g')`. | Still not ported. It is a btree expression index, not a trigram one, and was outside Q4 scope. | Open. Same raw SQL route as above would work. |
| Other expression indexes | `mrp_workcenter_capacity (workcenter_id, COALESCE(product_id, 0), uom_id)` unique. | Still not ported (S5 decision 6). | Open. Not a trigram index. |
| Test schemas | Not applicable. | Upgrade tests replay migrations in a temporary schema with `search_path` set to `"<schema>", public` so the extension installed in `public` resolves `gin_trgm_ops`. | Test-only change. Migrations call `CREATE EXTENSION` without a schema, so a deployment must install the extension where the application's `search_path` finds the operator class. |

### Port stack: Q2 secrets encrypted at the application layer (migrations `*__z_secret_ciphertext`, ADR 0009)

Closes the open secret-storage decision (port-stack report section 6 item 2). Supersedes the "Secrets" rows of the S1, S2 and S9 sections above. Tests: `secret-ciphertext.integration.ts`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Storage of credentials | `smtp_pass`, `ldap_password`, OAuth and refresh tokens, provider keys, certificate passwords, IAP `account_token` are plain columns. | 66 columns hold only `enc:v1:<key id>:<base64url>` AES-256-GCM ciphertext. A CHECK `<column>_ciphertext_check` rejects anything else. | Schema and CHECK implemented, 37 migrations. The encrypt and decrypt code is not written (planned `packages/pkg-secrets`, ADR 0009), so no application path writes a valid value yet. Tested with direct SQL on `IapAccount` (text) and `MailServer` (bytea), plus a count of 66 constraints. |
| Key management | Not applicable (no encryption). | Keys from environment or vault, one key set per tenant database, key id inside each value, rotation by background re-encryption. | Decided only. Not implemented or tested. |
| `iap_account.account_token` | `varchar(43)`. | `text`. | Implemented. An envelope is longer than 43 characters. |
| Different behavior | SQL can filter and compare these columns; `groups=` hides some fields in the UI only. | SQL cannot read them. Odoo code that searches a secret column needs a rewrite. Importing plaintext from Odoo needs an encrypt step first. | Different by design. |
| Lookup tokens | `access_token` (portal links, `mail_guest`, calendar attendees, survey, POS, website visitor) and `invite_token` are plain and matched by equality. | Left plain. | Open. Randomized encryption cannot be searched; a verify-only HMAC digest or a blind index needs its own decision. |
| Hash-only keys | API-key and TOTP `key` hold a hash. | Unchanged. | Unchanged from Odoo. |
| Existing plaintext | Not applicable. | CHECK is not `NOT VALID`; a database with plaintext in these columns fails the migration. | Intended. No deployed database exists in the stack. |
| Other credentials not found | Not applicable. | Columns were found by name pattern over the ported schema, not by a catalog capture. | Unknown: secrets in columns whose names do not match, and in `ir_config_parameter` values (not ported as secrets). |


### Port stack: slice S14, purchase-mrp-stock-accounting (migrations `t10_` to `t14_`, 16 addons)

First family of the stack part 2. It ports the 16 addons that S4 to S7 deferred at tier 10 and above: `account_payment_interco`, `account_peppol`, `mrp_account`, `mrp_subcontracting`, `project_mrp`, `project_purchase`, `project_stock_account`, `purchase_alternative`, `purchase_requisition`, `purchase_stock` (tier 10), `purchase_mrp`, `purchase_requisition_stock`, `stock_landed_costs` (11), `mrp_landed_costs`, `mrp_subcontracting_purchase` (12) and `mrp_subcontracting_dropshipping` (14). Storage map: `schema-purchase-mrp-stock-accounting-map.md`. Tests: `purchase-mrp-stock-accounting-s14.integration.ts`, `purchase-mrp-stock-accounting-s14-upgrade.integration.ts`. Counts and decisions: `s14/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 22 deferred tables and 138 report columns for the 16 addons. | 22 tables (8 with an `id`, 14 relation tables) and 39 sidecars with 69 columns. 128 of the 138 report columns are stored (69 in sidecars, 59 in new tables); 9 are already stored by an existing model and 1 is not in the live capture. | Implemented and tested (`purchase-mrp-stock-accounting-s14.integration.ts` counts and compares every table with the name map). |
| Tier 10 and above migrations | Not applicable. | 17 per-addon migrations `t10_` to `t14_`. | Implemented. S11 zero-padded the tiers, so text order equals tier order; the upgrade test replays them after all tier 0 to 9 migrations on an existing database and checks that existing rows do not change. Supersedes the "deferred" rows for these addons in the S4 to S7 sections above. |
| Physical table names | Odoo snake_case table names. | The 22 new tables use the exact Odoo name through `@@map` (for example `stock_landed_cost`). Prisma identifiers do not change (`StockLandedCost`). Sidecars keep the model name as the table name (`CompanyStockLandedCosts`), because they have no Odoo table. Existing tables keep their PascalCase names. | Implemented (Q5) and tested (the PascalCase names are absent). Different from earlier slices, which store PascalCase tables; the name map has a new `table` key for these entries. Mixed naming is accepted until a decision renames the older tables; unknown whether any Odoo SQL consumer needs it. |
| Tax-linked items (Q6) | Purchase and stock accounting tables carry tax columns on other addons' tables. | No new item skipped: none of the 22 tables or the 69 sidecar columns points at `account_tax`, `account_tax_group`, `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns are untouched; `account_tax_purchase_order_line_rel` and `purchase_order.fiscal_position_id` stay skipped. | Tested: no foreign key from an S14 table to a tax or fiscal table. Statutory tax rules are still not implemented. |
| Addon columns on core tables | Columns added to `res_company`, `res_partner`, `purchase_order`, `purchase_order_line`, `stock_move`, `stock_warehouse`, `mrp_*`, `account_*` by the addons. | 39 sidecars (ADR 0006). Core tables gain no column. | Implemented. `purchase_requisition_line.analytic_distribution` is a mixin column of `analytic` stored inline in the new table (S2 decision 3). |
| Selections | Closed selections of the S14 models. | 10 CHECKs: 9 closed selections and the `SPLIT_METHOD` list of `stock_landed_cost_lines.split_method`, which the drafter cannot read from a module constant and which is copied by hand. `stock_landed_cost.target_model`, `account_peppol_response.response_code` and `product_template.split_method_landed_cost` stay open because other addons extend them or build them in code. `res_partner.peppol_verification_state` is company-dependent (`jsonb`) and has no CHECK. | Implemented and tested for requisition, landed cost state and split method. Values added by `selection_add` of addons outside the family are not checked. |
| Deferred columns of another family | `account_peppol_response` has 7 `pdp_*` columns declared by `l10n_fr_pdp`. | Not ported here. | Deferred to the l10n-europe family (tier 11). Status: open, not rejected. |
| Foreign keys | `ondelete` per field. | Taken from the field (`cascade`, `set null`, `restrict`), default `set null` for optional and `restrict` for required columns. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (requisition dates, line type) and compute methods. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid date ranges and line types can be stored. |
| Secret columns | Credential columns of the 16 addons: `res_company.account_peppol_migration_key` (`fields.Char`, `groups="base.group_system"`; read with `sudo()` and sent to the Peppol proxy in `account_edi_proxy_user.py`, cleared after use; evidence `odoo-old/addons/account_peppol/models/res_company.py:30`, `account_edi_proxy_user.py:801-807`). | `account_peppol_migration_key` holds only `enc:v1:` ciphertext, with CHECK `account_peppol_migration_key_ciphertext_check` (migration `t10_account_peppol__z_secret_ciphertext`, ADR 0009 list now 67 columns in 38 addons). The other 68 sidecar columns and the 22 tables were reviewed by name and by Odoo source: no other credential. `purchase_order.access_token` is a lookup token and stays plain (ADR 0009 rule 7). `res_config_settings.account_peppol_migration_key` is a related field, not stored. | Implemented for the one column; tested by `secret-ciphertext.integration.ts` (67). Unknown: the review used names and Odoo source, not a catalog capture of values. |
| Behavior | Landed cost allocation, requisitions and blanket orders, purchase alternatives, subcontracting, WIP and analytic postings, Peppol messaging. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `inventory-mrp-s5` and `accounting-analytic-s4` no longer assert that the 22 tables are absent. The older upgrade tests replay only tier 0 to 9 migrations (`/^t0\d_/`). `migration-history.ts` takes the tier 10 and above names from `migration-history-tier10.ts` (line limit). | Test-only changes. |

### Port stack: slice S15, sales (migrations `t10_` to `t14_`, 20 addons)

Second family of the stack part 2. It ports the 20 addons that S6 to S8 deferred at tier 10 and above: `sale` (tier 10), `mass_mailing_sale`, `partnership`, `sale_crm`, `sale_edi_ubl`, `sale_loyalty`, `sale_management`, `sale_product_matrix`, `sale_purchase`, `sale_stock` (11), `mass_mailing_sale_sms`, `sale_expense`, `sale_margin`, `sale_mrp`, `sale_pdf_quote_builder`, `sale_service` (12), `sale_expense_margin`, `sale_project` (13), `crm_sale_project` and `project_sale_expense` (14). Storage map: `schema-sales-map.md`. Tests: `sales-s15.integration.ts`, `sales-s15-upgrade.integration.ts`. Counts and decisions: `s15/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 29 deferred tables and 237 report columns for the 20 addons. | 27 tables (10 with an `id`, 17 relation tables) and 50 sidecars with 94 columns. 228 of the 237 report columns are stored (134 in new tables, 94 in sidecars); 9 are not (4 already stored by an existing model, 2 not in the live capture, 1 audit column, 1 non-stored field, 1 tax-blocked). | Implemented and tested (`sales-s15.integration.ts` counts and compares every table with the name map). |
| Tier 10 and above migrations | Not applicable. | 20 per-addon migrations `t10_` to `t14_`, including `t10_sale__trigram_indexes`. They sort between the S14 migrations by tier; `migration-history-tier10.ts` is now one sorted list with a slice tag per name. | Implemented. The upgrade test replays them after tier 0 to 9 and S14 on an existing database and checks that existing rows do not change. Supersedes the "deferred" rows for these addons in the S6 to S8 sections above. |
| Physical table names | Odoo snake_case table names. | The 27 new tables use the exact Odoo name through `@@map` (for example `sale_order`). Prisma identifiers do not change (`SaleOrder`). Sidecars keep the model name as the table name (`CompanySale`). Long link-table foreign keys get an explicit constraint name (see next row). | Implemented (Q5), tested (the PascalCase names are absent). Mixed naming with the older PascalCase tables remains, as in S14. |
| Foreign key names on long link tables | Odoo names a foreign key `<table>_<column>_fkey`, cut at 63 characters by PostgreSQL. | `product_template_attribute_value_sale_order_template_line_rel` has two columns whose default names collide after Prisma cuts them. Link-table foreign keys longer than 63 characters get an explicit `map:` name (first 53 characters plus a 9-character hash). | Implemented (drafting tool). The physical constraint names of those foreign keys differ from Odoo's; unknown whether any consumer depends on them. |
| Tax-linked items (Q6) | `sale_order.fiscal_position_id`, `sale_order_line.tax_id` (`account_tax_sale_order_line_rel`) and `sale_order_template_line.tax_ids` (`account_tax_sale_order_template_line_rel`). | Skipped and listed: the two link tables (already among the 12 FK-dependent tables of the 20 blocked) and `sale_order.fiscal_position_id`. No other S15 column points at `account_tax`, `account_tax_group`, `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S15 table to a tax or fiscal table, and the two link tables and the column are absent. Statutory tax rules are still not implemented. |
| Addon columns on core tables | Columns added to `res_company`, `res_partner`, `product_template`, `product_product`, `account_move`, `account_analytic_line`, `project_*`, `stock_*` by the addons. | 50 sidecars (ADR 0006). Core tables gain no column. | Implemented. `sale_order.access_token` (`portal`) and `sale_order.utm_reference` (`utm`) are mixin columns of addons ported earlier and are stored inline in the new `sale_order` table (S2 decision 3, as `analytic_distribution` in S14). |
| Columns of other families | `sale_order` and `sale_order_line` columns declared by `delivery`, `website_sale`, `event_sale`, `event_booth_sale`, `repair`, `sale_timesheet` and `l10n_*` addons; `res_partner_grade` columns of `website` and `website_crm_partner_assign`. | Not ported here (41 columns). | Deferred to the later families that own those addons. Status: open, not rejected. |
| Selections | Closed selections of the S15 models. | 30 CHECKs in total. Closed selections: delivery status, document tax mode, line display type and invoice status, template type and display type, PDF document types and others. `sale_order.state`, `sale_order.invoice_status` and `sale_order_line.state` copy the `SALE_ORDER_STATE` and `INVOICE_STATUS` module constants, which the drafter reads as open, so they are written in `overrides.py`. `qty_delivered_method`, `product_template.invoice_policy` and `service_type`, and `product_document.attached_on_sale` stay open because other addons extend them or build them in code. | Implemented and tested for order state, invoice status, delivery status, display type and the PDF form field type. Values added by `selection_add` of addons outside the family are not checked. |
| SQL constraints | `sale_order._date_order_conditional_required`; `sale_order_line` accountable, non-accountable and section field rules; `sale_order_template_line` accountable, non-accountable and section field rules; unique rows on `customer_product_reference`, `sale_order_coupon_points` and `sale_pdf_form_field`. | Copied as CHECK and unique constraints, with the Odoo constraint name prefixed by the table (`sale_order_line__accountable_required_fields`). `sale_order.date_order` is NOT NULL in the capture, so the conditional check cannot fire first. | Implemented and tested for the line and template rules, the three unique rows and the order state. The names are not compared with a real Odoo catalog. |
| Indexes | `sale_order._date_order_id_idx`; `sale_service._name_search_services_index` on `sale_order_line (order_id DESC, sequence, id WHERE is_service IS TRUE)`. | The first is ported as `sale_order__date_order_id_idx`. The second is not: `is_service` is a sidecar column in another table, so a single index cannot cover it. | Open: the sidecar could carry an index on its own columns, which would not filter by order. Not decided. |
| Trigram index (Q4) | `sale_order.name` has `index='trigram'`, created only when `pg_trgm` is installed. | `sale_order_name_index` (GIN, `gin_trgm_ops`) in `t10_sale__trigram_indexes`; `pg-trgm.integration.ts` now expects 28 indexes. | Implemented and tested. Same rule as the nine earlier `*__trigram_indexes` migrations (no `unaccent` wrapper). |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. `sale_order_line.order_id` cascades. `utm` mixin columns (`campaign_id`, `medium_id`, `source_id`) and `so_line` of `account_analytic_line` are linked through `M2O_TARGET` in `overrides.py`. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (company consistency, prepayment percent, PDF validity, form field names and paths, combo items) and compute methods. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid values those rules reject can be stored. |
| Secret columns | Credential-like columns of the 20 addons. | None proposed by the name rule (`secrets.md`) and none found by review of the 77 new tables and sidecars. `sale_order.access_token` is a portal lookup token and stays plain (ADR 0009 rule 7). | Not implemented, nothing to implement. Unknown: review used names and Odoo source, not a catalog capture. |
| Behavior | Pricing, margins, invoicing status, quotation templates, loyalty rewards, delivery quantities, expense re-invoicing, PDF form filling, partner grades. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `pg-trgm.integration.ts` counts 28 indexes. Other older tests are unchanged unless listed in the commit message. | Test-only changes. |

### Port stack: slice S16, delivery-repair (migrations `t11_` and `t12_`, 5 addons)

Third family of the stack part 2. It ports the 5 addons that S6 deferred at tier 11 and above: `delivery` (tier 11), `repair`, `sale_gelato`, `sale_loyalty_delivery` and `stock_delivery` (12). Storage map: `schema-delivery-repair-map.md`. Tests: `delivery-repair-s16.integration.ts`, `delivery-repair-s16-upgrade.integration.ts`. Counts and decisions: `s16/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 14 deferred tables and 110 report columns for the 5 addons. | 14 tables (6 with an `id`, 8 relation tables) and 22 sidecars with 40 columns. 109 of the 110 report columns are stored (69 in new tables, 40 in sidecars); 1 is already stored by an existing model (`loyalty_reward.reward_type`, `sale_loyalty_delivery` only adds a selection value). `sale_loyalty_delivery` owns no table or column and is not registered. | Implemented and tested (`delivery-repair-s16.integration.ts` counts and compares every table with the name map). |
| Tier 11 and above migrations | Not applicable. | 6 per-addon migrations: `t11_delivery__carriers`, `t12_repair__repair_orders`, `t12_repair__trigram_indexes`, `t12_sale_gelato__gelato_sidecars`, `t12_sale_gelato__z_secret_ciphertext`, `t12_stock_delivery__shipping_routes`. | Implemented. The upgrade test replays them after tier 0 to 9, S14 and S15 on an existing database and checks that existing rows do not change. `sales-s15-upgrade.integration.ts` now skips the S16 names because they sort among the S15 ones but depend on S15 tables. Supersedes the "deferred" rows for these addons in the S6 section above. |
| Physical table names | Odoo snake_case table names. | The 14 new tables use the exact Odoo name through `@@map` (for example `delivery_carrier`). Prisma identifiers do not change; the link table `delivery_zip_prefix_rel` is `DeliveryCarrierZipPrefix` because `DeliveryZipPrefix` is the model of `delivery.zip.prefix`. Sidecars keep the model name as the table name (`SaleOrderDelivery`). | Implemented (Q5), tested (the PascalCase names are absent). Mixed naming with the older PascalCase tables remains. |
| Tax-linked items (Q6) | None found: no S16 field points at `account.tax`, `account.tax.group`, `account.fiscal.position*` or `account.tax.repartition.line`. | No item skipped. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S16 table to a tax or fiscal table and no `fiscal`/`tax_id` column. Statutory tax and delivery tax rules are not implemented. |
| Addon columns on core tables | Columns added to `res_company`, `res_partner`, `sale_order`, `sale_order_line`, `stock_*`, `product_*`, `account_move*`, `payment_provider` by the addons. | 22 sidecars (ADR 0006). Core tables gain no column. | Implemented. |
| Columns of other families | `delivery_carrier` columns declared by `website_sale` (`website_id`, `is_published`, `publish_on`, `published_date`, `enable_delivery_estimate`, `delivery_estimate_lead_days`, `delivery_estimate_range_days`, `delivery_calendar_id`) and `l10n_ro_edi_stock` (`l10n_ro_edi_stock_partner_id`). | Not ported here (9 columns). | Deferred to the later families that own those addons. Status: open, not rejected. |
| Selections | Closed selections of the S16 models. | CHECKs for `delivery_carrier.integration_level`, `delivery_price_rule.operator`, `repair_order.state` and `priority`, `stock_move.repair_line_type` and `delivery_carrier.gelato_shipping_service_type`, plus the translated-name object checks. `delivery_type` and `invoice_policy` (extended by `sale_gelato`, `website_sale_collect`, `stock_delivery`), `variable`, `variable_factor` (built in code) and `package_carrier_type` (only `none` in this addon, carrier addons extend it) stay open. | Implemented and tested for the closed ones and for `delivery_type`. Values added by addons outside the family are not checked. |
| SQL constraints | `delivery_carrier._margin_not_under_100_percent` (`margin >= -1`), `_shipping_insurance_is_percentage` (0 to 100), `_name_uniq` on `delivery_zip_prefix` and on `repair_tags`. | Copied as CHECK and unique constraints, named `<table>__<constraint>`. | Implemented and tested. The names are not compared with a real Odoo catalog. |
| Trigram index (Q4) | `repair_order.name` has `index='trigram'`, created only when `pg_trgm` is installed. | `repair_order_name_index` (GIN, `gin_trgm_ops`) in `t12_repair__trigram_indexes`; `pg-trgm.integration.ts` now expects 29 indexes. | Implemented and tested. Same rule as the earlier `*__trigram_indexes` migrations (no `unaccent` wrapper). |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. `delivery_price_rule.carrier_id` and `repair_service_line.repair_id` cascade. Company-dependent `res_partner.property_delivery_carrier_id` is `jsonb` per company with no foreign key (S4 decision 4). | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (carrier tags and warehouses, company consistency) and compute methods. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid values those rules reject can be stored. |
| Secret columns | `res_company.gelato_api_key` (`fields.Char`, `groups="base.group_system"`, read with `sudo()` and sent to the Gelato API) and `gelato_webhook_secret` (compared with the webhook signature); evidence `odoo-old/addons/sale_gelato/models/res_company.py:9-10`, `models/sale_order.py:120`, `controllers/main.py:111`. | Both hold only `enc:v1:` ciphertext in sidecar `CompanySaleGelato`, with CHECKs `gelato_api_key_ciphertext_check` and `gelato_webhook_secret_ciphertext_check` (migration `t12_sale_gelato__z_secret_ciphertext`). ADR 0009 now lists 69 columns in 39 addons. No other credential found in the 14 tables and 40 sidecar columns by name and Odoo source review. | Implemented and tested (`secret-ciphertext.integration.ts` counts 69; the new test rejects plaintext). Unknown: the review used names and Odoo source, not a catalog capture of values. |
| Behavior | Carrier rate computation, price rules, shipping labels, repair order workflow and parts, Gelato print orders, free-shipping loyalty rewards. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `sales-crm-pos-s6` no longer lists the 14 tables as absent (deferred plus blocked list: 24). `pg-trgm` counts 29 indexes. `sales-s15-upgrade` skips the S16 migration names. | Test-only changes. |

### Port stack: slice S17, hr-time-skills (migrations `t10_`, `t11_` and `t14_`, 10 addons)

Fourth family of the stack part 2. It ports the 10 addons that S7 and S9 deferred at tier 10 and above: `hr_attendance`, `hr_holidays`, `hr_recruitment_skills`, `hr_recruitment_survey`, `hr_skills_event`, `hr_skills_survey` (tier 10), `hr_holidays_attendance`, `hr_presence`, `project_timesheet_holidays` (11) and `sale_timesheet` (14). Storage map: `schema-hr-time-skills-map.md`. Tests: `hr-time-skills-s17.integration.ts`, `hr-time-skills-s17-upgrade.integration.ts`. Counts and decisions: `s17/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 12 deferred tables and 225 report columns for the 10 addons. | 12 tables (9 with an `id`, 3 relation tables) and 25 sidecars with 80 columns. 210 of the 225 report rows are stored (130 in new tables, 80 in sidecars); 12 are already stored by an existing model and 3 are not in the live capture. | Implemented and tested (`hr-time-skills-s17.integration.ts` counts and compares every table with the name map). |
| Migrations | Not applicable. | 10 per-addon migrations: `t10_hr_attendance__attendance`, `t10_hr_holidays__time_off`, `t10_hr_recruitment_skills__applicant_skills`, `t10_hr_recruitment_survey__survey_sidecars`, `t10_hr_skills_event__event_sidecars`, `t10_hr_skills_survey__survey_sidecars`, `t11_hr_holidays_attendance__attendance_sidecars`, `t11_hr_presence__presence_sidecars`, `t11_project_timesheet_holidays__timesheet_sidecars`, `t14_sale_timesheet__timesheet_billing`. | Implemented. The upgrade test replays them after tier 0 to 9, S14, S15 and S16 on an existing database and checks that existing rows do not change. `sales-s15-upgrade.integration.ts` skips the S17 names because `sale_timesheet` and the HR sidecars sort among the S15 ones but depend on S15 tables. Supersedes the "deferred" rows for these addons in the S7 and S9 sections above. |
| Physical table names | Odoo snake_case table names. | The 12 new tables use the exact Odoo name through `@@map` (for example `hr_leave`). Prisma identifiers do not change. Sidecars keep the model name as the table name (`CompanyHrAttendance`). | Implemented (Q5), tested (the PascalCase names are absent). Mixed naming with the older PascalCase tables remains. |
| Tax-linked items (Q6) | None found: no S17 field points at `account.tax`, `account.tax.group`, `account.fiscal.position*` or `account.tax.repartition.line`. | No item skipped. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S17 table to a tax or fiscal table and no `fiscal`/`tax_id` column. Timesheet invoicing taxes are not implemented. |
| Addon columns on core tables | Columns added to `hr_employee`, `hr_version`, `hr_work_entry_type`, `hr_time_rule`, `res_company`, `res_users_log`, `resource_calendar*`, `account_analytic_line`, `project_*`, `product_template`, `sale_order_line`, `survey_*` and `hr_resume_line` by the addons. | 25 sidecars (ADR 0006). Core tables gain no column. | Implemented. |
| Mixin columns | `hr_applicant_skill` takes `skill_id`, `skill_level_id`, `skill_type_id`, `valid_from`, `valid_to` and `display_warning_message` from `hr.individual.skill.mixin` (`hr_skills`); `hr_leave` takes `message_main_attachment_id` from `mail.thread`. | Stored inline in the new table (S2 decision 3), with foreign keys to `hr_skill`, `hr_skill_level`, `hr_skill_type` and `ir_attachment`. | Implemented. The live capture has all of these columns. |
| Redeclared columns | `sale_timesheet` redeclares `account_analytic_line.so_line` and `project_task.sale_order_id`; `project_timesheet_holidays` redeclares `account_analytic_line.task_id`, all with another domain only. | Not stored twice: earlier sidecars (`sale`, `sale_project`, `hr_timesheet`) already hold them. | Implemented. Domain restrictions are not ported. |
| Columns of other families | `hr_leave.l10n_fr_date_to_changed` (`l10n_fr_hr_holidays`) and `l10n_in_contains_sandwich_leaves` (`l10n_in_hr_holidays`). | Not ported here (2 columns). | Deferred to the localization families that own those addons. Status: open, not rejected. |
| Selections | Closed selections of the S17 models. | 35 CHECKs for attendance (`in_mode`, `out_mode`, `state`, `day_of_date`), leave and allocation state, period and duration, accrual plan and level selections, work entry type validation and unit selections, company kiosk and validation selections, `expiration_status` and `billing_type`. Accrual level `frequency` (`hr_holidays_attendance` adds `worked_hours`) and the day selections (`first_day`, `second_day`, `yearly_day`, `carryover_day`, built in code) stay open. | Implemented and tested for the closed ones and for `frequency`. Values added by addons outside the family are not checked. |
| SQL constraints | `hr_leave` `_date_check2`, `_date_check3`, `_duration_check`; `hr_leave_mandatory_day._date_from_after_day_to`; five accrual level checks; `hr_work_entry_type._check_negative`; `res_company._check_auto_check_out_specific_time_range`; `project_sale_line_employee_map._uniqueness_employee`. | Copied as CHECK and unique constraints, named `<table>__<constraint>`. The two on `hr_work_entry_type` and `res_company` sit on sidecar columns and keep the Odoo table name in the constraint name. | Implemented and tested. The names are not compared with a real Odoo catalog. |
| Indexes | `hr_leave._date_to_date_from_index` (`date_to, date_from`); `account_analytic_line._timeoff_timesheet_idx` and `_is_timeoff_task_idx` (partial, `project_timesheet_holidays`). | `hr_leave__date_to_date_from_index` is created. The two partial indexes are not: they mix columns of the core table with sidecar columns and `task_id` of another sidecar, which a single-table index cannot cover. | Partly implemented. The analytic line lookups may be slower than in Odoo; unknown until measured. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Accrual levels, applicant skills and relation tables cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (accrual day rules, leave overlaps, attendance overlaps) and compute methods. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid values those rules reject can be stored. |
| Secret columns | None found by the ADR 0009 name rule, and none after reading the 10 addons' fields. | No new secret column. ADR 0009 stays at 69 columns in 39 addons. | Verified by `propose_secrets.py` (0 candidates) and by review of the field list. |
| Behavior | Leave requests, allocations and accrual, attendance kiosk, presence, skill expiry, timesheet-to-sale-order-line billing. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `people-project-operations-s7` no longer lists the 12 tables as absent (deferred plus FK-dependent plus absent list: 8). `sales-s15-upgrade` skips the S17 migration names. | Test-only changes. |

### Port stack: slice S18, pos (migrations `t10_`, `t11_` and `t12_`, 29 addons)

Fifth family of the stack part 2. It ports the 29 `pos_*` addons that S6 to S9 deferred at tier 10 and above: 25 at tier 10 (`pos_adyen`, `pos_bancontact_pay`, `pos_cashdro`, `pos_cashmatic`, `pos_discount`, `pos_dpopay`, `pos_event`, `pos_glory_cash`, `pos_hr`, `pos_imin`, `pos_loyalty`, `pos_mercado_pago`, `pos_mollie`, `pos_online_payment`, `pos_pine_labs`, `pos_qfpay`, `pos_razorpay`, `pos_restaurant`, `pos_safaricom`, `pos_sms`, `pos_stock`, `pos_stripe`, `pos_sumup`, `pos_viva_com`, `pos_worldline`), `pos_self_order` (11), and `pos_online_payment_self_order`, `pos_sale`, `pos_self_order_sms` (12). Storage map: `schema-pos-map.md`. Tests: `pos-s18.integration.ts`, `pos-s18-upgrade.integration.ts`. Counts and decisions: `s18/counts.md` (local workflow notes, not committed) and `decisions.md`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 20 deferred tables and 215 report columns for the 29 addons. | 20 tables (7 with an `id`, 13 relation tables) and 65 sidecars with 177 columns. 209 of the 215 report rows are stored (32 in new tables, 177 in sidecars); 6 are already stored by an existing model (selection values only). | Implemented and tested (`pos-s18.integration.ts` counts and compares every table with the name map). |
| Migrations | Not applicable. | 28 per-addon migrations (`t10_pos_adyen__sidecars`, `t10_pos_bancontact_pay__sidecars`, `t10_pos_cashdro__sidecars`, `t10_pos_cashmatic__sidecars`, `t10_pos_discount__sidecars`, `t10_pos_dpopay__sidecars`, `t10_pos_event__sidecars`, `t10_pos_glory_cash__sidecars`, `t10_pos_hr__employees`, `t10_pos_loyalty__loyalty_config`, `t10_pos_mercado_pago__sidecars`, `t10_pos_mollie__sidecars`, `t10_pos_online_payment__online_payment`, `t10_pos_pine_labs__sidecars`, `t10_pos_qfpay__sidecars`, `t10_pos_razorpay__sidecars`, `t10_pos_restaurant__restaurant`, `t10_pos_safaricom__mpesa`, `t10_pos_sms__sidecars`, `t10_pos_stock__stock`, `t10_pos_stripe__sidecars`, `t10_pos_sumup__sidecars`, `t10_pos_viva_com__sidecars`, `t10_pos_worldline__sidecars`, `t11_pos_self_order__self_order`, `t12_pos_online_payment_self_order__sidecars`, `t12_pos_sale__sidecars`, `t12_pos_self_order_sms__sidecars`) and 14 ciphertext migrations (`t10_pos_adyen__z_secret_ciphertext`, `t10_pos_bancontact_pay__z_secret_ciphertext`, `t10_pos_cashdro__z_secret_ciphertext`, `t10_pos_cashmatic__z_secret_ciphertext`, `t10_pos_dpopay__z_secret_ciphertext`, `t10_pos_glory_cash__z_secret_ciphertext`, `t10_pos_mercado_pago__z_secret_ciphertext`, `t10_pos_pine_labs__z_secret_ciphertext`, `t10_pos_qfpay__z_secret_ciphertext`, `t10_pos_razorpay__z_secret_ciphertext`, `t10_pos_safaricom__z_secret_ciphertext`, `t10_pos_sumup__z_secret_ciphertext`, `t10_pos_viva_com__z_secret_ciphertext`, `t10_pos_worldline__z_secret_ciphertext`). | Implemented. The upgrade test replays the 28 table migrations after tier 0 to 9 and S14 to S17 on an existing database and checks that existing rows do not change. Supersedes the "deferred" rows for these tables in the S6, S7, S8 and S9 sections above. |
| Physical table names | Odoo snake_case table names. | The 20 new tables use the exact Odoo name through `@@map` (for example `restaurant_table`). Prisma identifiers do not change. Sidecars keep the model name as the table name (`PosPaymentMethodPosSumup`). | Implemented (Q5), tested (the PascalCase names are absent). Mixed naming with the older PascalCase tables remains. |
| Tax-linked items (Q6) | None found: no S18 field points at `account.tax`, `account.tax.group`, `account.fiscal.position*` or `account.tax.repartition.line`. The fiscal position columns of `pos_config`, `pos_order` and `pos_preset` and `account_tax_pos_order_line_rel` are not in the S18 report rows. | No item skipped. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S18 table to a tax or fiscal table and no `fiscal`/`tax_id` column. The POS tax and fiscal position rules are not implemented. |
| Addon columns on core tables | Columns added to `pos_config`, `pos_order`, `pos_order_line`, `pos_payment`, `pos_payment_method`, `pos_preset`, `pos_session`, `pos_category`, `product_template`, `res_company`, `stock_picking`, `stock_warehouse`, `loyalty_*`, `account_payment`, `account_bank_statement_line`, `payment_transaction` and `event_registration*` by the addons. | 65 sidecars (ADR 0006). Core tables gain no column. | Implemented. |
| S9 deferred columns | `pos_adyen` 6, `pos_mollie` 2 and `pos_stripe` 1 columns on `pos_config` and `pos_payment_method`. | Stored in sidecars (`PosConfigPosAdyen`, `PosPaymentMethodPosAdyen`, `PosPaymentMethodPosMollie`, `PosPaymentMethodPosStripe`). `payment-delivery-s9.integration.ts` still checks that the base models do not have them. | Implemented. The count (9) matches the S9 report. |
| Selections | Closed selections of the S18 models. | 16 CHECKs (`restaurant_table.parent_side`, `pos_self_order_custom_link.style`, self-order mode, service mode, preset distance unit and service location, restaurant default screen, payment terminal modes and usage), plus one `jsonb` object check on the translated `pos_self_order_custom_link.name`. `pos_config.self_ordering_pay_after` stays open (`selection_add`). | Implemented and tested for sample closed selections. Values added by addons outside the family are not checked. |
| SQL constraints | `pos_course._name_unique`. No other `_sql_constraints` or `models.Constraint` in the family. | Unique index `pos_course__name_unique`. | Implemented and tested. The name is not compared with a real Odoo catalog. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Sidecars and relation tables cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (terminal credentials, bancontact currency and sticker, online payment methods, self-order kiosks, stripe serial number, imin printer) and compute methods. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid values those rules reject can be stored. |
| Secret columns | 19 credentials the server reads back and sends to terminal or payment APIs (`adyen_api_key`, `bancontact_api_key`, `cashdro_password`, `cashmatic_password`, `dpopay_bearer_token`, `dpopay_client_secret`, `glory_password`, `mp_bearer_token`, `mp_webhook_secret_key`, `pine_labs_security_token`, `qfpay_notification_key`, `qfpay_pos_key`, `razorpay_api_key`, `consumer_secret`, `sumup_api_key`, `viva_com_api_key`, `viva_com_bearer_token`, `viva_com_client_secret`, `worldline_api_key`); evidence `odoo-old/addons/pos_*/models/pos_payment_method.py` (for example `pos_pine_labs/models/pine_labs_pos_request.py:58`, `pos_qfpay/models/pos_payment_method.py:53`, `pos_qfpay/controllers/main.py:33-37`, `pos_safaricom/models/pos_payment_method.py:90-97`). | Hold only `enc:v1:` ciphertext, with CHECKs `<column>_ciphertext_check` in the 14 `z_secret_ciphertext` migrations. ADR 0009 now lists 88 columns in 53 migrations. `consumer_key` (Safaricom, used as the HTTP basic user name), the `*_username` columns and `viva_com_webhook_verification_key` (webhook lookup token, compared with `consteq`) stay plain. | Implemented and tested (`secret-ciphertext.integration.ts`, `pos-s18.integration.ts` for one column). Whether Odoo itself treats the three plain columns as non-secret is unknown; the choice follows ADR 0009 decision 7. |
| Behavior | Payment terminal protocols, restaurant floors and courses, loyalty and discounts, self-order, POS stock moves, M-Pesa transactions. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `sales-crm-pos-s6` (deferred plus blocked list: 14), `people-project-operations-s7` (list: 3) and `website-marketing-events-s8` (deferred list: 79) no longer list the 20 tables as absent. `secret-ciphertext` counts 88 columns and 53 migrations. | Test-only changes. |

### Port stack: slice S19, website-commerce (migrations `t10_` to `t14_`, 15 addons)

Sixth family of the stack part 2. It ports the 15 addons that S6 to S8 deferred at tier 10 and above: `crm_iap_enrich`, `crm_iap_mine`, `mass_mailing_crm_sms`, `website_hr_recruitment`, `website_payment`, `website_profile` (10), `website_crm_iap_reveal` (11), `website_sale` (12), `website_crm_partner_assign`, `website_sale_loyalty`, `website_sale_mass_mailing`, `website_sale_project`, `website_sale_stock` (13), `website_customer` and `website_sale_collect` (14). Storage map: `schema-website-commerce-map.md`. Tests: `website-commerce-s19.integration.ts`, `website-commerce-s19-upgrade.integration.ts`. Source: `odoo-old` (Odoo 20) read with the Python AST and the live capture `c2-columns.csv`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 42 deferred tables and 231 report columns for the 15 addons. | 42 tables (20 with an `id`, 22 relation tables) and 32 sidecars with 120 columns. 227 of the 231 report rows are stored: 107 in new tables (including the audit column `crm_reveal_view.create_date`), 120 in sidecars. The other 4: 2 already stored by an existing model (`hr_job.description`, `delivery_carrier.delivery_type`, selection values only) and 2 not in the live capture (`hr_department.display_name`, `hr_job.website_published`; not ported). | Implemented and tested (`website-commerce-s19.integration.ts` counts and compares every table with the name map). Counts: `s19/counts.md` (local workflow notes, not committed). |
| Migrations | Not applicable. | 16 migrations: 15 per-addon (`t10_crm_iap_enrich__sidecars`, `t10_crm_iap_mine__lead_mining`, `t10_mass_mailing_crm_sms__sidecars`, `t10_website_hr_recruitment__sidecars`, `t10_website_payment__sidecars`, `t10_website_profile__sidecars`, `t11_website_crm_iap_reveal__reveal`, `t12_website_sale__commerce`, `t13_website_crm_partner_assign__partner_assign`, `t13_website_sale_loyalty__sidecars`, `t13_website_sale_mass_mailing__sidecars`, `t13_website_sale_project__sidecars`, `t13_website_sale_stock__sidecars`, `t14_website_customer__partner_tags`, `t14_website_sale_collect__sidecars`) and `t12_website_sale__trigram_indexes`. | Implemented. Replayed on the pinned history by `website-commerce-s19-upgrade.integration.ts`; existing rows stay unchanged and the new tables start empty. |
| Physical table names | Odoo snake_case table names. | The 42 new tables use the exact Odoo name through `@@map` (for example `product_public_category`). Prisma identifiers do not change. Sidecars keep the model name as the table name (`ProductTemplateWebsiteSale`). | Implemented (Q5), tested (the PascalCase names are absent). Mixed naming with the older PascalCase tables remains. |
| Tax-linked items (Q6) | None found: no S19 table or report column points at `account.tax`, `account.tax.group`, `account.fiscal.position*` or `account.tax.repartition.line` (the drafter listed no blocked table or column). | No item skipped. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S19 table to a tax or fiscal table and no `fiscal`/`tax_id` column. Website tax display and fiscal position rules are not implemented. |
| Addon columns on core tables | Columns added to `crm_lead`, `website`, `res_partner`, `res_company`, `product_template`, `product_product`, `product_attribute`, `product_pricelist`, `product_document`, `sale_order`, `account_move`, `payment_provider`, `delivery_carrier`, `digest_digest`, `utm_campaign`, `hr_department`, `hr_job`, `stock_picking`, `stock_warehouse`, `loyalty_program`, `loyalty_rule`, `res_partner_grade`, `website_snippet_filter` and `website_track` by the addons. | 32 sidecars (ADR 0006). Core tables gain no column. | Implemented. |
| Mixin columns without a report row | `product_public_category`, `website_checkout_step` and `res_partner_tag` inherit `website_id`, SEO metadata (`website_meta_*`, `seo_name`, `is_seo_optimized`) and publishing columns (`is_published`, `publish_on`, `published_date`) from website mixins. | Not ported: 16 columns the drafter skipped because no S19 report row names them. | Not implemented. The report does not list them; whether the live Odoo tables carry them was not checked. Add them when a later slice needs shop categories per website. |
| Loyalty rule website | `website_sale_loyalty` adds `loyalty_rule.website_id` (Many2one `website`). | Sidecar column with a foreign key to `website` (override `M2O_TARGET`, the drafter could not resolve the target). | Implemented. Not compared with a real Odoo catalog. |
| Selections | Closed selections of the S19 models. | 30 closed-selection CHECKs and 23 `jsonb` object checks on translated columns (for example `product_ribbon.position`, `crm_reveal_rule.lead_type`, `crm_reveal_view.reveal_state`). Selections built in code are left open. | Implemented and tested for sample closed selections. Values added by addons outside the family are not checked. |
| SQL constraints | `_name_uniq` on `crm_iap_lead_industry`, `crm_iap_lead_industry_division`, `crm_iap_lead_role`, `crm_iap_lead_seniority`; `crm_reveal_rule._limit_extra_contacts`; `crm_reveal_view` unique `(reveal_rule_id, reveal_ip)` and index `(reveal_state, create_date)`; `product_stock_notification_rel` unique `(product_id, website_id, partner_id)`; `product_wishlist` unique `(product_id, partner_id)`; `product_template._minimum_quantity_non_negative`. | The same keys as 7 unique indexes, 1 plain index and 2 CHECKs (`extra_contacts` between 1 and 5, `minimum_quantity >= 0` on the `ProductTemplateWebsiteSale` sidecar). Names follow `<table>__<constraint>`; the stock notification unique is named `product_stock_notification_rel__stock_notification_unique` to stay within 63 bytes. | Implemented and tested for samples. Names are not compared with a real Odoo catalog. |
| Partial index of `website_crm_partner_assign` | `res_partner (country_id, grade_id) WHERE is_published IS TRUE AND grade_id IS NOT NULL AND country_id IS NOT NULL`. | Not ported. | Not implemented. It spans a sidecar column and core columns of other tables, which Prisma cannot declare. Partner lookups by grade and country are unindexed. |
| Trigram indexes (Q4) | `website_sale` declares `index="trigram"` on `product.template` `website_description`, `description_ecommerce`, `variants_default_code`, `description` and `description_sale`. | 5 GIN indexes in `t12_website_sale__trigram_indexes` with Odoo names (`product_template_<column>_index`); the translated columns use the `jsonb_path_query_array` expression, `variants_default_code` the plain column. Three live in the `ProductTemplateWebsiteSale` sidecar and two on `ProductTemplate`. `pg-trgm.integration.ts` expects 34 indexes. | Implemented and tested (planner uses the `variants_default_code` index with sequential scans disabled). Supersedes the "website_sale product Html columns" row of "Port stack: Q4". The drift gate does not see expression indexes. |
| Fuzzy-search GIST indexes | `website_sale` adds `GIST` trigram indexes on translated `name`, `description`, `description_sale`, `description_ecommerce` and on `default_code` (`models.Index`, only with `pg_trgm`). | Not ported. | Unknown. It is not known whether the reference database has them; the S19 reference profile was not built. Fuzzy shop search is unindexed. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Sidecars and relation tables cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` and compute methods (lead mining request, reveal rule, checkout steps, wishlist, partner activation). | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid values those rules reject can be stored. |
| Secret columns | None. `product_feed.access_token` is the lookup token of the public feed URL, not a credential read back. | Plain text column; no ADR 0009 CHECK. Secret columns stay 88 in 53 migrations. | Open question: Odoo compares the token with the one in the URL, as for other lookup tokens (ADR 0009 decision 7); not verified against a deployment. |
| Behavior | IAP lead mining and reveal, partner assignment, shop catalog, cart recovery, wishlist, stock notifications, click and collect. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `sales-crm-pos-s6` (deferred list: 0, total 4) and `website-marketing-events-s8` (deferred list: 47) no longer list the 42 tables as absent; `pg-trgm` counts 34 indexes. | Test-only changes. |

### Port stack: slice S20, website-community-events (migrations `t10_` to `t15_`, 17 addons)

Seventh family of the stack part 2. It ports the 17 addons that S6 to S8 deferred at tier 10 and above: `website_blog`, `website_event` (10), `website_event_booth`, `website_event_exhibitor`, `website_event_track`, `website_forum`, `website_slides` (11), `event_sale`, `hr_skills_slides`, `website_event_booth_exhibitor`, `website_event_track_live`, `website_event_track_quiz`, `website_slides_forum`, `website_slides_survey` (12), `event_booth_sale`, `website_sale_slides` (13) and `website_event_booth_sale_exhibitor` (15). Storage map: `schema-website-community-events-map.md`. Tests: `website-community-events-s20.integration.ts`, `website-community-events-s20-upgrade.integration.ts`. Source: `odoo-old` (Odoo 20) read with the Python AST and the live capture `c2-columns.csv`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 47 deferred tables and 396 report columns for the 17 addons. | 47 tables (34 with an `id`, 13 relation tables) and 38 sidecars with 67 columns. The 396 report rows: 310 stored in new tables, 67 in sidecars, 8 already stored by an existing model (`event_registration.state` and the three `utm_*_id` columns, `gamification_challenge.challenge_category` twice as selection values only, `hr_resume_line.course_type` and `duration`), 2 not in the live capture (`event_event.website_published`, `slide_slide.website_published`, related fields, not ported) and 9 that redeclare the audit columns of `blog_post`, `forum_post` and `forum_post_vote`. | Implemented and tested (`website-community-events-s20.integration.ts` counts and compares every table with the name map). Counts: `s20/counts.md` (local workflow notes, not committed). |
| Migrations | Not applicable. | 18 migrations, one per addon plus one Q2 secret migration: `t10_website_blog__blog`, `t10_website_event__events`, `t11_website_event_booth__sidecars`, `t11_website_event_exhibitor__sponsors`, `t11_website_event_track__tracks`, `t11_website_forum__forum`, `t11_website_slides__slides`, `t11_website_slides__z_secret_ciphertext`, `t12_event_sale__sidecars`, `t12_hr_skills_slides__sidecars`, `t12_website_event_booth_exhibitor__sidecars`, `t12_website_event_track_live__sidecars`, `t12_website_event_track_quiz__quizzes`, `t12_website_slides_forum__sidecars`, `t12_website_slides_survey__surveys`, `t13_event_booth_sale__booth_sales`, `t13_website_sale_slides__sidecars`, `t15_website_event_booth_sale_exhibitor__sidecars`. | Implemented. Replayed on the pinned history by `website-community-events-s20-upgrade.integration.ts`; existing rows stay unchanged and the new tables start empty. |
| Physical table names | Odoo snake_case table names. | The 47 new tables use the exact Odoo name through `@@map` (for example `slide_channel`). Prisma identifiers do not change. Two relation tables are named `ForumPostTag` (`forum_tag_rel`) and `SlideChannelTagLink` (`slide_channel_tag_rel`) because the usual name (table without `_rel`) is already the model `ForumTag` or `SlideChannelTag`. Sidecars keep the model name as the table name. | Implemented (Q5), tested (the PascalCase names are absent). Mixed naming with the older PascalCase tables remains. |
| Tax-linked items (Q6) | None found: no S20 table or report column points at `account.tax`, `account.tax.group`, `account.fiscal.position*` or `account.tax.repartition.line` (the drafter listed no blocked table or column). | No item skipped. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S20 table to a tax or fiscal table and no `fiscal`/`tax_id` column. `website_sale_slides` adds `slide_channel.product_id` (a product, not a tax). |
| Addon columns on other tables | Columns added to `digest_digest`, `event_booth`, `event_booth_category`, `event_booth_registration`, `event_event`, `event_registration`, `event_track`, `event_track_visitor`, `event_type`, `event_type_booth`, `forum_forum`, `hr_resume_line`, `mail_activity`, `sale_order_line`, `slide_channel`, `slide_channel_partner`, `slide_slide`, `slide_slide_partner`, `survey_user_input`, `website` and `website_track` by the addons. | 38 sidecars (ADR 0006). Core tables gain no column. | Implemented. |
| Mixin columns without a report row | `slide_channel`, `slide_channel_tag_group`, `slide_slide`, `website_event_menu`, `event_track`, `event_sponsor`, `blog_blog`, `blog_post`, `blog_tag`, `forum_forum`, `forum_post` and `forum_tag` inherit `website_id`, SEO metadata (`website_meta_*`, `seo_name`, `is_seo_optimized`), publishing (`is_published`, `publish_on`, `published_date`), cover and rating columns from website and rating mixins. | Ported inline in the new tables (87 columns, override `INLINE`), because the live capture shows the tables carry them. This differs from S19, which left the same mixin columns of 3 tables out. `blog_post.website_id` points at `website`. | Implemented. Not compared with a real Odoo catalog. The S19 gap (16 mixin columns on `product_public_category`, `website_checkout_step`, `res_partner_tag`) is still open. |
| Booth sale order link | `event_booth_sale` adds `event_booth.sale_order_id` (Many2one `sale.order`). | Sidecar column with a foreign key to `sale_order` (override `M2O_TARGET`, the drafter could not resolve the target). | Implemented. Not compared with a real Odoo catalog. |
| Selections | Closed selections of the S20 models. | 18 closed-selection CHECKs and 83 `jsonb` object checks on translated columns (for example `slide_channel.visibility`, `slide_channel_partner.member_status`, `forum_post_vote.vote`). Selections built in code (`slide_channel.enroll`, `slide_slide.slide_category`) are left open. | Implemented and tested for samples. Values added by addons outside the family are not checked. |
| SQL constraints | `_forum_uniq`, `_check_enroll` on `slide_channel`; `_channel_partner_uniq` and `_check_completion` on `slide_channel_partner`; `_exclusion_html_content_and_url` on `slide_slide`; `_slide_partner_uniq` and `_check_vote` on `slide_slide_partner`; `_check_url` and `_check_file_type` on `slide_slide_resource`; `_slide_tag_unique`; `_name_uniq` on `event_track_tag`, `blog_tag`, `blog_tag_category` and `forum_tag` (with `forum_id`); `_vote_uniq` on `forum_post_vote`; `_unique_registration` on `event_booth_registration`; index `(forum_id, posts_count desc)` on `forum_tag`. | The same keys as 10 unique indexes, 1 composite index and 6 CHECKs. Names follow `<table>__<constraint>`. The `slide_channel.forum_id` unique key sits on the `website_slides_forum` sidecar and replaces the plain index of that column. | Implemented and tested for samples. Names are not compared with a real Odoo catalog. The unique keys on translated `name` columns (`slide_tag`, `blog_tag`, `blog_tag_category`) are on the `jsonb` value, as Odoo does. |
| Cross-table CHECKs | `slide_channel._product_id_check` (`enroll != 'payment' OR product_id IS NOT NULL`), `slide_slide._check_survey_id` and `_check_certification_preview`. | Not ported. The column `product_id` or `survey_id` is in a sidecar and the other column in the owner table, so one CHECK cannot span them. | Not implemented. A paid course without a product, a certification slide without a survey and a previewable certification slide can be stored. A trigger or a merge of the sidecar column into the owner table would fix it; both need a decision. No ticket is opened; earlier slices record such gaps only in this table. |
| Trigram indexes (Q4) | None of the family's fields declares `index="trigram"`. | None added. `pg-trgm.integration.ts` is unchanged. | Checked in the `odoo-old` addon sources. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Sidecars and relation tables cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` and compute methods (karma, slide completion, track stages, quiz scoring, booth availability). | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Invalid values those rules reject can be stored. |
| Secret columns | `website.website_slide_google_app_key` (`fields.Char('Google Doc Key', groups='base.group_system')`, sent as the `key` parameter of server-side Google API requests; evidence `odoo-old/addons/website_slides/models/website.py:10`, `models/slide_slide.py:1037-1046`, `1129`). `slide_channel.access_token` is the lookup token of the course share link, not a credential read back. | `website_slide_google_app_key` holds only `enc:v1:` ciphertext, with CHECK `website_slide_google_app_key_ciphertext_check` (migration `t11_website_slides__z_secret_ciphertext`), the same stance as `google_maps_api_key` in ADR 0009. ADR 0009 now lists 89 columns in 54 migrations. `access_token` stays plain text (ADR 0009 decision 7). The `propose_secrets.py` name rule missed `app_key`; it still reports 0 candidates. | Implemented and tested (`secret-ciphertext.integration.ts` counts 89). Odoo's `website_slides/data/website_data.xml:11` ships a default key as plaintext; a data loader must encrypt it before insert. Unknown whether Odoo treats the key as secret; the choice follows ADR 0009. |
| Behavior | Blog publishing, event pages, track and quiz handling, booth sales, forum karma, e-learning progress, certifications. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `website-marketing-events-s8` (deferred list: 0) no longer lists the 47 tables as absent. | Test-only change. |

### Port stack: slice S21, l10n-vietnam (migrations `t10_` to `t12_`, 4 addons)

Eighth family of the stack part 2. It ports the 4 Vietnam addons that S10 deferred at tier 10 and above: `l10n_vn` (10), `l10n_vn_edi_viettel` (11), `l10n_vn_edi_viettel_pos` and `l10n_vn_edi_viettel_stock` (12). Storage map: `schema-l10n-vietnam-map.md`. Tests: `l10n-vietnam-s21.integration.ts`, `l10n-vietnam-s21-upgrade.integration.ts`. Source: `odoo-old` (Odoo 20) read with the Python AST and the live column capture `c2-columns.csv`; no reference database was built.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 4 addons (`l10n_vn` 10, `l10n_vn_edi_viettel` 11, `l10n_vn_edi_viettel_pos` and `l10n_vn_edi_viettel_stock` 12), 1 deferred table and 40 report rows. | 1 table (`l10n_vn_edi_viettel_sinvoice_symbol`, with an `id`) and 11 sidecars with 34 columns. The 40 report rows: 4 stored in the new table, 34 in sidecars, 1 already stored by an existing model (`res_partner_bank.proxy_type`, selection values only) and 1 not in the live capture (`res_partner.invoice_edi_format`, a computed field; the stored backing column `invoice_edi_format_store` already exists). | Implemented and tested (`l10n-vietnam-s21.integration.ts`). Supersedes the S10 rows "Tier 10 and above" and "Priority countries" for Vietnam: the stored data of both Vietnam addons is now ported. Not compared with a real Odoo catalog. |
| Migrations | Not applicable. | 5 migrations: `t10_l10n_vn__sidecars`, `t11_l10n_vn_edi_viettel__sinvoice`, `t11_l10n_vn_edi_viettel__z_secret_ciphertext`, `t12_l10n_vn_edi_viettel_pos__sidecars`, `t12_l10n_vn_edi_viettel_stock__sidecars`. | Implemented. Replayed on the pinned history by `l10n-vietnam-s21-upgrade.integration.ts`; existing rows stay unchanged and the new tables start empty. |
| Physical table names | Odoo snake_case table name `l10n_vn_edi_viettel_sinvoice_symbol`. | The new table uses the exact Odoo name through `@@map`; the Prisma identifier is `L10nVnEdiViettelSinvoiceSymbol`. Sidecars keep the model name as the table name. Scalar field names of the l10n sidecars keep the snake_case Odoo column name (as in S10). | Implemented (Q5), tested. Mixed naming with the older PascalCase tables remains. |
| Addon columns on other tables | Columns added to `account_move`, `account_journal`, `res_company`, `pos_config`, `pos_order`, `stock_move`, `stock_picking` and `stock_warehouse` by the four addons. | 11 sidecars (ADR 0006): `AccountMoveL10nVn`, `AccountMoveL10nVnEdiViettel`, `AccountJournalL10nVnEdiViettel`, `CompanyL10nVnEdiViettel`, `CompanyL10nVnEdiViettelPos`, `CompanyL10nVnEdiViettelStock`, `PosConfigL10nVnEdiViettelPos`, `PosOrderL10nVnEdiViettelPos`, `StockMoveL10nVnEdiViettelStock`, `StockPickingL10nVnEdiViettelStock`, `StockWarehouseL10nVnEdiViettelStock`. Core tables gain no column. | Implemented; the test asserts no `l10n_vn*` column on `Company`, `Partner`, `AccountMove`, `AccountJournal`, `PosConfig`, `PosOrder`, `StockMove`, `StockPicking` and `StockWarehouse`. |
| Partner bank proxy type | `l10n_vn` extends the selection `res_partner_bank.proxy_type` with `merchant_id`, `payment_service`, `atm_card` and `bank_acc`, and `@api.constrains('proxy_type')` limits Vietnamese accounts to those values. | The column is already stored by `PartnerBankAccountAccountQrCodeEmv` (S10, open selection, no CHECK), so no column is added. The Vietnam constraint is not ported. | Not implemented for the constraint: a Vietnamese bank account can store another proxy type. Evidence: `odoo-old/addons/l10n_vn/models/res_bank.py:9-20`. |
| Partner e-invoice format | `l10n_vn_edi_viettel` adds the value `vn_sinvoice` to the computed selection `res_partner.invoice_edi_format`. | Nothing added. The stored backing column `invoice_edi_format_store` (`account` sidecar, S4) holds the value as text in a jsonb company-dependent column; the new value needs no schema change. | Not verified: whether the S4 column accepts `vn_sinvoice` as stored by the application is unknown until the compute and inverse logic exist. Evidence: `odoo-old/addons/account/models/partner.py:635-642`. |
| Tax-linked items (Q6) | None found: no table or report row of the four addons points at `account.tax`, `account.tax.group`, `account.fiscal.position*` or `account.tax.repartition.line` (the drafter listed no blocked table or column). | No item skipped. The 20 blocked tables and 77 columns are untouched. | Tested: no foreign key from an S21 table to a tax or fiscal table. Charts of accounts and taxes are deployment data, not tables. |
| Selections | `l10n_vn_edi_adjustment_type` (`1`, `2`) and `l10n_vn_edi_invoice_state` (`ready_to_send`, `sent`, `payment_state_to_update`, `adjusted`, `replaced`) on `account_move`. | 2 closed-selection CHECKs on the `AccountMoveL10nVnEdiViettel` sidecar. `proxy_type` stays open. | Implemented and tested with accepted and rejected values. |
| SQL constraints | `l10n_vn_edi_viettel.sinvoice.symbol._name_template_uniq`: `unique (name, invoice_template_code, company_id)`. | Unique index `l10n_vn_edi_viettel_sinvoice_symbol__name_template_uniq` on the same three columns. | Implemented and tested (second insert gives 23505, other company or template is accepted). |
| Foreign keys | `ondelete` per field (`company_id` required, symbol links optional). | `company_id` restrict, optional symbol links set null, sidecars cascade with their owner. `AccountMoveL10nVnEdiViettel.l10n_vn_edi_replacement_origin_id` points at `AccountMove` and the three file ids of the picking sidecar point at `Attachment`, all set null. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Secret columns | `res_company.l10n_vn_edi_password` (`groups='base.group_system'`, sent to the Viettel SInvoice login API) and `l10n_vn_edi_token` (access token stored for 5 minutes and sent as the `access_token` cookie); evidence `odoo-old/addons/l10n_vn_edi_viettel/models/res_company.py:16-70`, `models/sinvoice_service.py:31-41`. `l10n_vn_edi_username` is an account identifier. | Password and token hold only `enc:v1:` ciphertext in `CompanyL10nVnEdiViettel`, with CHECKs `l10n_vn_edi_password_ciphertext_check` and `l10n_vn_edi_token_ciphertext_check` (migration `t11_l10n_vn_edi_viettel__z_secret_ciphertext`). ADR 0009 now lists 91 columns in 55 migrations. `l10n_vn_edi_username` stays plain. | Implemented and tested (`secret-ciphertext.integration.ts` counts 91; `l10n-vietnam-s21.integration.ts` rejects plaintext). Whether Odoo treats the token as secret is unknown; the choice follows ADR 0009 decision 7. The `res_config_settings` related fields are not stored. |
| Trigram indexes (Q4) | None of the four addons declares `index="trigram"`. | None added. | Checked in the `odoo-old` addon sources. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (a symbol cannot change after invoices used it), compute methods for the invoice state and the SInvoice API calls. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Values those rules reject can be stored. Storage only: no e-invoice is issued, cancelled or synchronized, and no VietQR code is generated. |
| Older tests | Not applicable. | `migration-history-tier10.ts` lists the 5 new migrations; `secret-ciphertext.integration.ts` counts 91 columns and 55 migrations. | Test-only changes. |

### Port stack: slice S22, l10n-europe (migrations `t10_` to `t13_`, 51 addons)

Ninth family of the stack part 2. It ports the deferred tier 10 to 13 schema of 51 European localization addons: tier 10 `l10n_be`, `l10n_bg_ledger`, `l10n_ch`, `l10n_cz`, `l10n_de`, `l10n_dk`, `l10n_ee`, `l10n_es`, `l10n_fi`, `l10n_fr_account`, `l10n_hr_edi`, `l10n_hu_edi`, `l10n_it`, `l10n_lt`, `l10n_nl`, `l10n_no`, `l10n_pl`, `l10n_pt`, `l10n_ro`, `l10n_rs_edi`, `l10n_se`, `l10n_si`; tier 11 to 13 the Danish FIK, Spanish (`l10n_es_edi_*`, `l10n_es_pos`, `l10n_es_stock`, `l10n_es_website_sale`), French (`l10n_fr_*`), Greek, Italian, Polish and Romanian e-invoice addons. Storage map: `schema-l10n-europe-map.md`. Tests: `l10n-europe-s22.integration.ts`, `l10n-europe-s22-upgrade.integration.ts`. Source: `odoo-old` (Odoo 20) read with the Python AST and the live column capture `c2-columns.csv`; no reference database was built.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 51 addons, 28 deferred tables and 520 report rows. | 27 tables (23 with an `id`, 4 relation tables) and 97 sidecars with 321 columns, in 45 addons; 6 addons (`l10n_be`, `l10n_fi`, `l10n_it`, `l10n_lt`, `l10n_no`, `l10n_si`) own no stored column outside the tax tables or already stored columns. The 520 report rows: 148 stored in new tables, 321 in sidecars, 16 already stored by an existing model, 20 tax-linked and skipped, 8 not in the live capture, 7 in the skipped Greek table. | Implemented and tested (`l10n-europe-s22.integration.ts` counts 27, 23, 97, 321 and compares every table with the name map). Supersedes the S10 rows "Tier 10 and above" for these countries. Not compared with a real Odoo catalog. |
| Migrations | Not applicable. | 53 migrations `t10_` to `t13_`: 46 table, sidecar and trigram migrations and 7 `__z_secret_ciphertext` migrations (`l10n_gr_edi`, `l10n_gr_edi_e_invoo_bridge`, `l10n_hr_edi`, `l10n_hu_edi`, `l10n_pl_edi`, `l10n_ro_edi`, `l10n_rs_edi`). | Implemented. Replayed on the pinned history by `l10n-europe-s22-upgrade.integration.ts`; existing rows stay unchanged and the new tables start empty. |
| Physical table names | Odoo snake_case table names such as `l10n_es_edi_sii_document`, `nemhandel_response` and `account_sale_closing`. | The 27 new tables use the exact Odoo name through `@@map`; Prisma identifiers are PascalCase (`L10nEsEdiSiiDocument`). Sidecars keep the model name as the table name. Scalar names of l10n sidecar columns keep the snake_case Odoo column name (as in S10). | Implemented (Q5), tested. Mixed naming with the older PascalCase tables remains. |
| Addon columns on other tables | Columns added to `res_company` (25 sidecar models), `account_move` (21), `res_partner` (11), `account_journal` (5), `product_template` (5), `pos_order` (4), `stock_picking` (3), and 17 other tables. | 97 sidecars (ADR 0006), for example `CompanyL10nHuEdi`, `AccountMoveL10nItEdi`, `PartnerL10nItEdi`. Core tables gain no column. | Implemented; the test asserts no `l10n_*` column on 13 core tables. |
| Tax-linked items (Q6) | 18 columns that 12 addons add to `account_tax` (`tax_scope`, `l10n_de_datev_code`, `l10n_ee_kmd_inf_code`, `l10n_es_applicability`, `l10n_es_bien_inversion`, `l10n_es_exempt_reason`, `l10n_es_regime_code`, `l10n_es_type`, `l10n_es_edi_facturae_tax_type`, `l10n_gr_edi_default_tax_exemption_category`, `l10n_hr_tax_category_id`, `l10n_hu_tax_type`, `l10n_it_exempt_reason`, `l10n_it_pension_fund_type`, `l10n_it_withholding_reason`, `l10n_it_withholding_type`, `l10n_lt_tax_code`, `l10n_no_standard_code`), and `res_company.l10n_it_edi_doi_tax_id` and `l10n_it_edi_doi_fiscal_position_id`. | Skipped and listed (20 columns). The rule text is not known, so only columns on a blocked table or pointing at one are skipped. The 20 blocked tables and 77 columns of earlier slices are untouched. | Tested: no foreign key from an S22 table to a tax or fiscal table and none of the 20 columns exists. The tax data these columns hold (exemption reasons, regime codes, withholding types) has no home until the tax package exists. |
| FK-dependent table | `l10n_gr_edi_preferred_classification` has the required `fiscal_position_id` (`account.fiscal.position`) next to `product_template_id`, `priority` and four classification columns. | Not created (7 report rows). | Not implemented. Greek invoice classification defaults per fiscal position cannot be stored. Tested: the table is absent. Revisit with the tax package. |
| Related tax-type tables | `l10n_hr_tax_category`, `l10n_hr_kpd_category` (Croatia) and `l10n_it_document_type` (Italy) are lookup tables that tax records reference. | Ported (they hold no foreign key to a tax table). The columns on `account_tax` that point at them are skipped. | Implemented. The reference direction is unported until the tax package exists. |
| Selections | Closed selections of the S22 models, for example `l10n_hu_edi_state`, `l10n_hu_edi_server_mode`, document `state` fields of the SII, TicketBAI, Veri*factu, myDATA, KSeF and ANAF documents. | 62 closed-selection CHECKs and 4 `jsonb` object checks on translated columns. Selections that other addons extend (`account_journal.invoice_reference_model`, `account_edi_proxy_client_user.proxy_type`, `certificate_certificate.scope`, `account_peppol_response.response_code`) stay open, and selections built in code are left open. | Implemented and tested for samples (`l10n_hu_edi_server_mode`). Values added by addons outside the family are not checked. |
| SQL constraints | `_workplace_code_unique` (`l10n_cz_tax_office`), `_unique_issuer_per_obligado`, `_period_start_unique`, `_protocol_number_unique`, `_threshold_positive` (`l10n_it_edi_doi`), unique index `_verification_index`, `_code_company_uniq` (`l10n_pl_l10n_pl_tax_office`), `_code_uniq` (`l10n_ro_cpv_code`), index `_latest_doc_idx` (`l10n_es_edi_sii_document`), and on `res_partner` the CHECKs `_l10n_it_codice_fiscale` and `_l10n_it_pa_index`. | 7 unique indexes, 1 composite index (`move_id, created_at DESC, id DESC`) and 3 CHECKs. Names follow `<table>__<constraint>`; the two `res_partner` CHECKs sit on the `PartnerL10nItEdi` sidecar. | Implemented and tested for samples (duplicate gives 23505, bad value gives 23514). Names are not compared with a real Odoo catalog. Odoo's `l10n_pl_l10n_pl_tax_office` unique key is named `_code_company_uniq` but covers only `code`; copied as is. |
| Cross-table keys | `account_move` unique `(l10n_pl_edi_number, company_id, move_type)` (`l10n_pl_edi`); on `account_edi_proxy_client_user` the partial unique indexes of `l10n_it_edi` and `l10n_gr_edi_e_invoo` and the exclusion constraint of `l10n_fr_pdp` (`company_id`, `edi_mode`, active, `proxy_type IN ('peppol','pdp')`). | Not ported. One column sits in a sidecar and the others in the owner table, so one index cannot span them. | Not implemented. Duplicate KSeF numbers, duplicate EDI identifications and a company with both a Peppol and a PDP connection can be stored. A trigger or a merge of the sidecar column into the owner table would fix it; both need a decision. Same gap as S20 "Cross-table CHECKs". |
| Duplicate declaration | `l10n_ro_edi_stock` redeclares `l10n_ro_edi.document.invoice_id` without a comodel and `required=False`. | One column pointing at `account_move`; nullability comes from the live capture. | Implemented (override `M2O_TARGET`). Not verified: whether the capture's nullability reflects the stock addon being installed. |
| Trigram indexes (Q4) | `account_move.l10n_hu_edi_transaction_code` has `index='trigram'` (`l10n_hu_edi`). | `account_move_l10n_hu_edi_transaction_code_index` (GIN, `gin_trgm_ops`) on the `AccountMoveL10nHuEdi` sidecar in `t10_l10n_hu_edi__trigram_indexes`; `pg-trgm.integration.ts` now expects 35 indexes. | Implemented and tested. Same rule as the earlier `*__trigram_indexes` migrations (no `unaccent` wrapper). |
| Secret columns | Credentials the server reads back: Greek AADE subscription key and myDATA e-invoo API token, Croatian MER password, Hungarian NAV password, signature key and replacement key, KSeF access and refresh tokens, Romanian ANAF access token, refresh token and client secret, Serbian SEF API key (all `groups='base.group_system'` or `base.group_user`, sent to the authority API; evidence in `odoo-old/addons/l10n_gr_edi/models/res_company.py:19-48`, `l10n_hu_edi/models/res_company.py:49-96`, `l10n_pl_edi/models/res_company.py:11-13`). | 12 columns hold only `enc:v1:` ciphertext with `<column>_ciphertext_check` CHECKs in 7 migrations. ADR 0009 now lists 103 columns in 62 migrations. `propose_secrets.py` proposed 10; `l10n_gr_edi_aade_key` and `l10n_hu_edi_replacement_key` were added by reading. `pdp_authentication_uuid`, `l10n_hu_edi_username`, `l10n_gr_edi_aade_id` stay plain (identifiers, decision 7). | Implemented and tested (`secret-ciphertext.integration.ts` counts 103; `l10n-europe-s22.integration.ts` rejects plaintext in all 12). Whether Odoo treats each as secret is unknown; the choice follows ADR 0009 decision 7. KSeF `l10n_pl_edi_session_key` and `_iv` (Binary) are in neither the report rows nor the live capture, so no bytea secret column is added. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Sidecars and relation tables cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Partner e-invoice format | 8 addons add values to the computed selection `res_partner.invoice_edi_format`. | Nothing added. The stored backing column `invoice_edi_format_store` (`account` sidecar, S4) holds the value as text. | Not verified: whether the S4 column accepts the new values is unknown until the compute and inverse logic exist. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (tax number, VAT, OCR length, journal, process type, DOI links), compute methods and the authority API clients. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Values those rules reject can be stored. |
| Behavior | SII, TicketBAI, Veri*factu, myDATA, KSeF, e-Fatture, MER, NAV, SEF and ANAF submissions, French PDP and Peppol flows, chart of accounts. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `migration-history-tier10.ts` lists the 53 new migrations; `secret-ciphertext.integration.ts` counts 103 columns and 62 migrations; `pg-trgm.integration.ts` expects 35 indexes. | Test-only changes. |

### Port stack: slice S23, l10n-americas (migrations `t10_` to `t13_`, 14 addons)

Tenth family of the stack part 2. It ports the deferred tier 10 to 13 schema of 14 Latin American localization addons: tier 10 `l10n_co`, `l10n_latam_invoice_document`; tier 11 `l10n_ar`, `l10n_br`, `l10n_cl`, `l10n_do`, `l10n_ec`, `l10n_pa`, `l10n_pe`, `l10n_uy`; tier 12 `l10n_ar_stock`, `l10n_ar_withholding`, `l10n_ec_sale`; tier 13 `l10n_ar_website_sale`. Storage map: `schema-l10n-americas-map.md`. Branch `slice/s23-l10n-americas` on `slice/s22-l10n-europe`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 14 addons, 11 deferred tables and 131 report rows. | 9 tables with an `id` and 35 sidecars with 69 columns, in 13 addons; `l10n_uy` owns no stored column outside the tax tables. The 131 report rows: 33 stored in new tables, 69 in sidecars, 22 tax-linked columns skipped, 6 columns of a skipped table, 1 not in the live capture. | Implemented. Counts from `s23/counts.md` (local workflow notes, not committed), checked by `l10n-americas-s23.integration.ts`. |
| Migrations | Not applicable. | 14 migrations `t10_` to `t13_`: 13 table or sidecar migrations and `t11_l10n_ar__trigram_indexes`. No `__z_secret_ciphertext` migration. | Implemented. Replayed on the pinned history by `l10n-americas-s23-upgrade.integration.ts`; existing rows stay unchanged and the new tables start empty. |
| Physical table names | Odoo snake_case table names such as `l10n_latam_document_type` and `l10n_pa_res_city_corregimiento`. | The 9 new tables use the exact Odoo name through `@@map`; Prisma identifiers are PascalCase (`L10nLatamDocumentType`). Sidecars keep the model name as the table name. Scalar names of l10n sidecar columns keep the snake_case Odoo column name (as in S10). | Implemented (Q5). Checked against the name map by the integration test. |
| Addon columns on other tables | Columns added to `res_partner` (6 sidecars), `account_journal` (4), `account_move` (4), `l10n_latam_document_type` (3, by `l10n_ar`, `l10n_cl`, `l10n_ec`), and `res_city`, `res_company`, `res_country`, `res_currency`, `uom_uom` (2 each) and 8 other tables. | 35 sidecars (ADR 0006), for example `PartnerL10nAr`, `AccountMoveL10nLatamInvoiceDocument`, `CityL10nPa`. Core tables gain no column. | Implemented; the test asserts no `l10n_*` column on 14 core tables. |
| Tax-linked items (Q6) | 22 columns that `l10n_ar`, `l10n_ar_withholding`, `l10n_br`, `l10n_cl`, `l10n_do`, `l10n_ec`, `l10n_pe` and `l10n_uy` add to `account_tax` (18), `account_tax_group` (3) and `account_fiscal_position` (1: `l10n_br_fp_type`). | Not created. Listed in `schema-l10n-americas-map.md`. | Not implemented. Tax codes of the Argentine, Brazilian, Chilean, Dominican, Ecuadorian, Peruvian and Uruguayan localizations cannot be stored until the tax package exists. Tested: no `l10n_*` column on the blocked tax tables. |
| Tax-dependent tables | `l10n_ar_partner_tax` (`l10n_ar_withholding`) has the required `tax_id` to `account.tax`. `l10n_ar_afip_reponsibility_type_fiscal_pos_rel` (`l10n_ar`) links `account.fiscal.position` to the AFIP responsibility type. | Neither is created (6 report rows for the first; the relation table has no report row). | Not implemented. Per-partner withholding rates and the fiscal position to responsibility mapping cannot be stored. Tested: both tables are absent. Revisit with the tax package. |
| Selections | Closed selections of the S23 models: `l10n_ar_gross_income_type`, `purchase_aliquots`, `l10n_do_payment_type`, `l10n_do_purchase_type`, `l10n_cl_sii_taxpayer_type`. | 5 closed-selection CHECKs and 7 `jsonb` object checks on translated columns. Selections that other addons extend or that are built in code stay open: `l10n_latam_document_type.internal_type` (`selection_add` by `l10n_cl`, `l10n_ec`), `l10n_ar_letter`, `l10n_ar_afip_concept`, `l10n_ar_afip_pos_system`, `res_partner_bank.proxy_type` (`l10n_br`). | Implemented for the closed ones. Open selections can hold values Odoo would reject. Not verified: whether the Python values lists can be closed. |
| SQL constraints | `l10n_ar_afip_responsibility_type` unique `name` and `code`; `l10n_ar_arca_activity` unique `code` and `CHECK(LENGTH(code) <= 6)`; `l10n_br_zip_range` unique `start` and `"end"`; `l10n_pa_res_city_corregimiento` unique `(city_id, name)` and `l10n_pa_code`; `res_city` unique `l10n_pa_code` (`l10n_pa`). | 8 unique keys and 1 CHECK with the same columns; the `res_city` key sits on the `CityL10nPa` sidecar as `res_city__l10n_pa_code_uniq`. Names are descriptive, not the Odoo names. | Implemented and tested. Not compared with a real Odoo catalog: constraint names are unknown there. |
| Cross-table keys | `account_move` partial unique indexes `_unique_name` and `_unique_name_latam` (`l10n_latam_invoice_document`): `name`, `journal_id` or `commercial_partner_id`, `l10n_latam_document_type_id`, `company_id`, `state`, `move_type`. | Not ported. One column sits in a sidecar and the others in the owner table (same gap as S20 and S22). | Not implemented. Duplicate posted document numbers per journal or partner are not rejected by the database. Options for a later decision: a trigger, or the column in the owner table (ADR 0006 forbids it by default). |
| Related field | `account_move_line.l10n_latam_document_type_id` is a stored related field of `move_id.l10n_latam_document_type_id`. | A nullable column in `AccountMoveLineL10nLatamInvoiceDocument` with a foreign key to `l10n_latam_document_type` (override `M2O_TARGET`: the drafter cannot read the comodel of a related field). | Implemented. Nothing keeps it equal to the move's value; no compute exists. |
| Trigram indexes (Q4) | `l10n_ar_afip_responsibility_type.name` has `index='trigram'` (`l10n_ar`). | `l10n_ar_afip_responsibility_type_name_index` (GIN, `gin_trgm_ops`) in `t11_l10n_ar__trigram_indexes`; `pg-trgm.integration.ts` now expects 36 indexes. | Implemented and tested. Closes the Q4 open item for `l10n_ar`. |
| Secret columns | No credential column the server reads back in these addons (`propose_secrets.py` found 0 candidates; there is no `l10n_ar_edi` addon in `odoo-old`). | None. | Checked by name rule and by reading the addon fields. Unknown for addons outside the family. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Sidecars cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (VAT, document number, zip range overlap), compute methods and the AFIP, SRI, SII and SUNAT clients. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Values those rules reject can be stored. |
| Behavior | Fiscal document numbering, AFIP/ARCA, SRI, SII and DGI flows, chart of accounts, withholding. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `migration-history-tier10.ts` lists the 14 new migrations; `pg-trgm.integration.ts` expects 36 indexes; `secret-ciphertext.integration.ts` is unchanged (103 columns, 62 migrations). | Test-only changes. |

### Port stack: slice S24, l10n-asia-middle-east-africa (migrations `t10_` to `t13_`, 45 addons)

Eleventh and last family of the stack part 2. It ports the deferred tier 10 to 13 schema of 45 Asia, Middle East and Africa localization addons (India, Malaysia, Saudi Arabia, Egypt, Pakistan, Philippines, Taiwan, Thailand, Jordan, Singapore, UAE, Indonesia, Hong Kong and others). Storage map: `schema-l10n-asia-middle-east-africa-map.md`. Branch `slice/s24-l10n-asia-middle-east-africa` on `slice/s23-l10n-americas`.

| Area | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Scope | 45 addons, 32 deferred tables and 418 report rows. | 29 tables (22 with an `id`, 7 relation tables; the discount privilege table and its category link were added later, see below) and 90 sidecars with 266 columns, in 38 addons; 7 addons own no stored column outside the tax tables or the live capture (`l10n_anz_ubl_pint`, `l10n_eg`, `l10n_jp_ubl_pint`, `l10n_ph_invoice`, `l10n_ph_sale`, `l10n_pk`, `l10n_sg_ubl_pint`). The 418 rows: 119 stored in new tables, 266 in sidecars, 17 tax-linked columns skipped, 7 columns of a skipped table, 6 not in the live capture, 3 already stored. | Implemented. Counts from `s24/counts.md` (local workflow notes, not committed), checked by `l10n-asia-middle-east-africa-s24.integration.ts`. |
| Migrations | Not applicable. | 49 migrations `t10_` to `t13_`: 39 table or sidecar migrations, 9 `__z_secret_ciphertext` migrations and `t11_l10n_my_edi__trigram_indexes`. | Implemented. Replayed on the pinned history by `l10n-asia-middle-east-africa-s24-upgrade.integration.ts`; existing rows stay unchanged and the new tables start empty. |
| Physical table names | Odoo snake_case table names such as `l10n_in_pan_entity`, `myinvois_document` and `l10n_sa_edi_document`. | The 29 new tables use the exact Odoo name through `@@map`; Prisma identifiers are PascalCase. Sidecars keep the model name as the table name. Scalar names of l10n sidecar columns keep the snake_case Odoo column name. The mixed-case column `l10n_tw_edi_ecpay_hashIV` keeps its exact physical name through `@map`; its identifier is `l10n_tw_edi_ecpay_hash_iv` because the naming guard rejects an identifier with an uppercase letter. | Implemented (Q5). Checked against the name map by the integration test. |
| Addon columns on other tables | Columns added to `res_company` (13 sidecars), `res_partner` (13), `account_move` (12), `product_template` (7), `pos_order` (6) and 18 other tables. | 90 sidecars (ADR 0006), for example `CompanyL10nInEdi`, `PartnerL10nSaEdi`, `AccountMoveL10nIn`. Core tables gain no column. | Implemented; the test asserts no `l10n_*` column on 21 core tables. |
| Tax-linked items (Q6) | 16 columns that `l10n_ae_ubl_pint`, `l10n_eg`, `l10n_in`, `l10n_my_edi`, `l10n_ph`, `l10n_pk`, `l10n_sa_edi`, `l10n_sg`, `l10n_th` and `l10n_tw_edi_ecpay` add to `account_tax` (the two UBL CII code columns give 4 report rows from 3 addons), and `l10n_in_ewaybill.fiscal_position_id` (`l10n_in_ewaybill_stock`). | Not created. Listed in `schema-l10n-asia-middle-east-africa-map.md`. | Not implemented. GST, ETA, SST, ATC, TDS and ECPay tax codes cannot be stored until the tax package exists. Tested: no `fiscal_position_id` column on `l10n_in_ewaybill`. |
| Tax-dependent tables | `account_tax_stock_move_rel` (`l10n_in_ewaybill_stock`), `account_move_line_l10n_ph_original_tax_rel` (`l10n_ph_invoice`) and `sale_order_line_l10n_ph_original_tax_rel` (`l10n_ph_sale`) link a document line to `account_tax`. `l10n_ph_discount_privilege` (`l10n_ph_invoice`) has an optional `fiscal_position_id` to `account_fiscal_position`; its category link table `l10n_ph_discount_privilege_product_category_rel` goes with it. | The 3 link tables to `account_tax` are not created. `l10n_ph_discount_privilege` and its category link are ported without `fiscal_position_id` (see the row "Philippines discount privilege (non-tax columns)" below). | Not implemented. Philippine SC/PWD discounts, the original taxes of a line and e-waybill taxes cannot be stored. Tested: the 3 link tables are absent. Revisit with the tax package. |
| Philippines discount privilege (non-tax columns) | `l10n_ph.discount.privilege` (`l10n_ph_invoice`): `name`, `discount_type` (`pwd`, `sc`, `special`), `discount_amount`, `account_id`, `company_id`, `active`, optional `fiscal_position_id`, unique `(name, company_id)`, `@api.constrains` on `0 < discount_amount <= 1.0`, Many2many `applied_to_category_ids`. | Tables `l10n_ph_discount_privilege` (9 columns) and `l10n_ph_discount_privilege_product_category_rel` in migration `t10_l10n_ph__discount_privilege`, map `schema-l10n-ph-discount-privilege-map.md`. `discount_type` has a CHECK; `(name, company_id)` is unique; `account_id` and `company_id` restrict deletes, the link cascades. | Partly implemented. Not implemented: `fiscal_position_id` (waits for the tax schema ticket, so the privilege cannot yet switch invoice taxes), the amount range rule (the database accepts any amount; a CHECK `0 < discount_amount <= 1` was deliberately left out because the Odoo catalog has no such constraint, only a Python one, and this port keeps catalog parity) and the line and wizard columns that point at the privilege. Tested in `l10n-asia-middle-east-africa-s24.integration.ts`. Not compared with a real Odoo catalog. |
| Selections | Closed selections of the S24 models (GST treatment, MSME type, TDS deduction, ZATCA API mode, document types, transaction codes and others). | 65 closed-selection CHECKs and 6 `jsonb` object checks on translated columns. Selections that other addons extend or that are built in code stay open: states of `l10n_in_ewaybill`, `l10n_eg_edi_eta_submission` and `l10n_sa_edi_*`, `l10n_ae_credit_note_reason`, `l10n_ae_goods_service_type`, `l10n_id_kode_transaksi`, `l10n_in_edi_cancel_reason`, `l10n_kr_issuance_type`, `l10n_my_edi_classification_code`, `l10n_pk_edi_sale_type`, `l10n_sa_reason`, `res_partner_bank.proxy_type`. | Implemented for the closed ones. Open selections can hold values Odoo would reject. Not verified: whether the Python values lists can be closed. |
| SQL constraints | Unique `code` (`l10n_ae_transaction_type`, `l10n_in_port_code`), unique `name` (`l10n_in_pan_entity`), unique `(user_id, company_id)` (`l10n_eg_edi_thumb_drive`), unique `(res_model, res_id)` (`l10n_sa_edi_document`), unique `upi_identifier` on `pos_payment_method` (`l10n_in_pos`), two `res_partner` CHECKs on Saudi building and plot numbers (`l10n_sa_edi`). | 6 unique keys and 2 CHECKs with the same columns; the `upi_identifier` key and the two CHECKs sit on the `PosPaymentMethodL10nInPos` and `PartnerL10nSaEdi` sidecars. Names are descriptive (`<table>__<odoo name>`), not the Odoo names. | Implemented and tested. Not compared with a real Odoo catalog: constraint names are unknown there. |
| Partial indexes | `myinvois_document__is_debit_note_index` (`init()` of `l10n_my_edi`, `WHERE is_debit_note IS TRUE`). `_unique_identification_l10n_my_edi` on `account_edi_proxy_client_user (edi_identification, proxy_type, edi_mode) WHERE active AND proxy_type = 'l10n_my_edi'`. | The first is ported. The second is not: all its columns belong to the owner table and the drafter creates no index on an existing table. | Partly implemented. Tested: the first index and its predicate. Not implemented: duplicate active Malaysian proxy identifications are not rejected by the database. |
| Trigram indexes (Q4) | `myinvois_document.name` has `index='trigram'` (`l10n_my_edi`). | `myinvois_document_name_index` (GIN, `gin_trgm_ops`) in `t11_l10n_my_edi__trigram_indexes`; `pg-trgm.integration.ts` now expects 37 indexes. | Implemented and tested. Closes the Q4 open item for `l10n_my_edi`. |
| Secret columns (ADR 0009) | 15 credentials the server reads back: ETA client secret, thumb drive pin and access token, ETA POS access token and client secret, IRP password and token, e-waybill password, JoFotara secret key, FBR authentication tokens (company and POS), ZATCA CSID JSON (compliance and production) and ECPay hash key and IV. All are plain `varchar` in Odoo. | `text` columns with `<column>_ciphertext_check` (accepts only `enc:v1:` envelopes) in 9 `__z_secret_ciphertext` migrations. `secret-ciphertext.integration.ts` counts 118 columns in 71 migrations. | Implemented and tested. Judgment calls (ADR 0009 decision 7): the thumb drive `access_token` is a credential the server sends to the signing agent, not a lookup token; the ZATCA CSID JSON holds the CSID secret. Plain on purpose: user names, client identifiers, token validity, `l10n_sa_private_key_id` (a foreign key to `certificate_key`). Unknown for credentials outside the family. |
| Cross-table reads | `res_company.l10n_in_pan_entity_id` and `res_partner.l10n_in_pan_entity_id` (`l10n_in`) point at `l10n_in_pan_entity`. | Foreign keys from `CompanyL10nIn` (set null) and `PartnerL10nIn` (restrict, as Odoo `ondelete`). The company target needed the override `M2O_TARGET` because the AST cannot resolve the comodel string. | Implemented and tested for the partner key. |
| Mixin columns | `myinvois_document.sequence_number` and `sequence_prefix` (sequence mixin), `message_main_attachment_id` (mail thread) and `access_token` of `l10n_in_ewaybill` (portal) exist in the live capture. | Not ported: they are not report rows of the family. | Not implemented. Numbering and attachment pointers of those two models are not stored until the mixins are ported. |
| Foreign keys | `ondelete` per field. | Taken from the field, default `set null` for optional and `restrict` for required columns. Sidecars cascade. | Implemented. Not compared with a real Odoo catalog; unknown whether every default matches. |
| Defaults and ORM rules | Python defaults, `required`, `@api.constrains` (PAN name format, SRO names, optional holiday dates, MyInvois move types), compute methods and the GST, ETA, ZATCA, MyInvois, FBR, JoFotara and ECPay clients. | No column defaults; nullability comes from the live capture; `@api.constrains` not ported. | Not implemented. Values those rules reject can be stored. |
| Behavior | E-invoice and e-waybill submission, signing with the thumb drive, QR codes, tax reports, chart of accounts. | Storage only. | Not implemented. Schema and a passing migration do not prove any of it. |
| Older tests | Not applicable. | `migration-history-tier10.ts` lists the 49 new migrations; `pg-trgm.integration.ts` expects 37 indexes; `secret-ciphertext.integration.ts` counts 118 columns and 71 migrations. | Test-only changes. |
