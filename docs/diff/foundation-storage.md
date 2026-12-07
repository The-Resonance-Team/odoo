# Foundation storage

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

## Company default accounts and taxes

Odoo chart templates set defaults on `res.company` (for example
`account_sale_tax_id` in `l10n_vn/models/template_vn.py:30-31`). Thirteen such
columns declared by the `account`, `purchase`, `sale` and `mrp_account` addons
are now stored on their owner sidecars (`CompanyAccount`, `CompanyPurchase`,
`CompanySale` and the new `CompanyMrpAccount`) by
`t08_account__company_default_accounts`,
`t15_website_event_booth_sale_exhibitor__account_tax_company_defaults`,
`t09_purchase__purchasing_company_accrual_accounts`,
`t10_sale__sales_orders_company_accrual_accounts` and
`t10_mrp_account__company_production_cost`; all are nullable references with
`ON DELETE SET NULL`, following the existing sidecar conventions. Storage only:
the Vietnam loader in `packages/addon-l10n-vn` reads these columns, the other
localizations have no loader yet, and `deferred_expense_account_id` /
`deferred_revenue_account_id` have no columns because no field definition for
either name exists anywhere in the pinned Odoo tree (only template-set keys).
Evidence: `odoo-old/addons/account/models/company.py:129-130,303-330,337-342,352-357`,
`purchase/models/res_company.py:13-25`, `sale/models/res_company.py:16-28`,
`mrp_account/models/res_company.py:8-12`, and
`packages/pkg-db/tests/company-default-accounts.integration.ts`.

## Scheduled-action storage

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
[`schema-actions-map.md` (scheduled actions)](../../packages/pkg-db/docs/schema-actions-map.md#scheduled-action-schema-coverage). Import and behavioral parity are not established.

## Base action storage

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

## UI, report-paper-format, filter, and export storage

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

## Embedded-action and default-value storage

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

## Mail foundation storage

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

## Notification, activity, and mail role storage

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

## Sales-team storage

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

## UTM storage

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

## Stock location and lot storage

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
future comparison target, not an implemented rewrite behavior. No balance,
reservation, valuation, transfer execution, hierarchy maintenance,
authorization, import, or addon installation is implemented. Evidence:
`odoo-old/addons/stock/models/{stock_picking_type,stock_picking,stock_move,
stock_move_line}.py` and one combined PG17 capture `packages/pkg-db/docs/evidence/move-ref-pg17.txt` (43
installed addons, not stock-only); see `packages/pkg-db/docs/schema-stock-map.md`. This is
partial storage, not addon parity.

## Base sequences and product extensions

Odoo stores sequence and date-range configuration and a company-scoped partner
pricelist assignment. The rewrite stores those canonical relationships and
selected fields, but does not allocate numbers, create runtime PostgreSQL
sequences, compute partner/country pricelists, create company defaults, or
implement other product extension hooks. Evidence:
`odoo-old/odoo/addons/base/models/ir_sequence.py` and
`odoo-old/addons/product/models/res_partner.py`; see
`packages/pkg-db/docs/schema-sequences-product-extensions-map.md`. Import and behavioral
parity are not established.

## Attachment and product-document storage

Odoo stores attachment metadata, file or URL content references, and product
document facets that delegate to attachments. The rewrite stores those values
and canonical attachment identity, but does not implement filestore/R2 storage,
file serving, content hashing/indexing, migration, copy/unlink behavior, or
access authorization. Evidence: `odoo-old/odoo/addons/base/models/ir_attachment.py`
and `odoo-old/addons/product/models/product_document.py`; see
`packages/pkg-db/docs/schema-attachment-map.md`. Import and behavioral parity are not established.

## Technical metadata storage

Odoo stores model, field, selection, inheritance, external-ID, and system
parameter metadata in its registry. The rewrite has additive storage for these
values and access-rule metadata, and selected source SQL checks, but does not
execute Python compute or domain expressions, install addons, create runtime
custom fields, resolve legacy IDs, or grant permissions. Evidence:
`odoo-old/odoo/addons/base/models/ir_model.py`,
`ir_config_parameter.py`, `ir_access.py`, and
`schema/snapshots/prisma/schema.prisma`; see
`packages/pkg-db/docs/schema-technical-metadata-map.md`. Registry reflection, migration,
access, and behavioral parity are not implemented.

## Product catalog storage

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
