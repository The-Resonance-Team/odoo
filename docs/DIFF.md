# Differences from Odoo 20

This is the living ledger of known and intended differences between the rewrite and Odoo Server 20. Record new differences when they are found or approved. For each entry, state the Odoo behavior, the rewrite behavior, its status, and the evidence. Do not describe a planned behavior as implemented or an untested behavior as equivalent.

The physical schema and behavior inventory is **not yet complete**. The source manifest classification and remaining base tables are in `packages/pkg-db/docs/community-schema-scope.md`. The original snapshot covers a base installation; the separate profile in `packages/pkg-db/docs/odoo-reference-core.md` covers selected accounting, sales, and stock addons. Neither covers all Community addons or customer customizations. `packages/pkg-db/docs/SCHEMA-INVENTORY.md` describes the original snapshot at capture time; its notes about the rewrite's setup and CI may be stale. The source checkout referred to below is `odoo-old/`, a sibling of this repository.

The historical snapshot artifacts contain sensitive data and are not included
in the public PR. Claims based on them cannot be independently reproduced from
the PR alone. The [contract map](CONTRACT-MAP.md) lists external boundaries and
their current disposition; it does not establish behavioral parity.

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
`salesteam-ref-pg17.txt` and `utm-ref-pg17.txt`, migrations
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
`odoo-old/addons/utm/models/`, isolated PG17 `utm-ref-pg17.txt` (30 installed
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
installed addons each (not stock-only), `stock-ref-pg17.txt`,
`wh-ref-pg17.txt`, `quant-ref-pg17.txt`, migrations `20261128350000_base_stock`,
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
fresh isolated PG17 capture (`direction-synthetic-results.txt`) confirmed row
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
(`oracle-synthetic.py`, `oracle-synthetic-results.txt`) observed a 5-unit
receipt creating a 5.0 quant and a 2-unit delivery leaving 3.0; this is a
future comparison target, not an implemented rewrite behavior. No balance,
reservation, valuation, transfer execution, hierarchy maintenance,
authorization, import, or addon installation is implemented. Evidence:
`odoo-old/addons/stock/models/{stock_picking_type,stock_picking,stock_move,
stock_move_line}.py` and one combined PG17 capture `move-ref-pg17.txt` (43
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
`schema/snapshots/prisma/schema.prisma`; see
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

- **Implemented naming difference:** Odoo uses tables such as `res_partner` and columns such as `create_date`, `write_date`, `vat`, `zip`, and `company_id` on `res_users`. The rewrite keeps its existing quoted PascalCase table names and maps camelCase Prisma scalar fields to snake_case SQL columns, for example `created_at`, `updated_at`, `tax_identifier`, `postal_code`, and `default_company_id`. Other renamed concepts follow the rewrite field name, not necessarily the Odoo column name. Relation fields are not SQL columns. Evidence: `schema/snapshots/prisma/schema.prisma` and `packages/pkg-db/prisma/models/`; the snake_case and corrective migrations rename or relax columns in place without changing the public Prisma field names.
- **Implemented database check, validated by migration `20261128390000_modern_base_core`:** Odoo's `res_country.py` declares `CHECK (length(code) = 2 and upper(code) = code)`. The rewrite added the same expression to `Country.code` as `NOT VALID` in `20261128130000_snake_case`. The base-core migration fails loudly if any row violates it, then runs `VALIDATE CONSTRAINT`, so the check now covers all rows. The expression does not restrict codes to alphabetic characters. Odoo's ORM also uppercases country codes on create and write; the rewrite does not implement that normalization, so lowercase Prisma writes fail instead. `NOT ENFORCED` was evaluated and not adopted: it would stop checking new rows, while the check must keep rejecting them. Prisma migration drift checks do not verify PostgreSQL CHECK expressions. Evidence: `packages/pkg-db/tests/base-core-modern.integration.ts` and `base-core-modern-upgrade.integration.ts`. Status: implemented and tested.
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

| Area                            | Odoo 20                                                                                                                                     | Rewrite                                                                                                                                                                                                                                                                                                                                                                                            | Status and evidence                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity feasibility pilot      | `id` is an `int4` serial column.                                                                                                            | A scratch migration converted `Currency.id` to `GENERATED ALWAYS AS IDENTITY`; `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma --exit-code` on PostgreSQL 19.0 with Prisma 7.10.1 reported no difference. The scratch migration was deleted.                                                                                                                           | Passed, so identity is adopted for slices 1-6. See the next row.                                                                                                                                                                                                                                                                                                          |
| Generated ids                   | Serial column with an owned sequence.                                                                                                       | Every `id` column in this slice is `GENERATED ALWAYS AS IDENTITY`. The migration drops the default and the owned sequence and restarts the identity after the larger of `max(id)+1` and the old sequence position, so ids that were handed out and later deleted are not reused. The Prisma schema keeps `BigInt @default(autoincrement())`. An explicit `id` now needs `OVERRIDING SYSTEM VALUE`. | Implemented and tested (identity flag, rejection with SQLSTATE `428C9`, counter ahead of seeded data). Tests that created rows with explicit ids through Prisma now insert those rows with raw SQL. Existing deployments importing legacy ids must use `OVERRIDING SYSTEM VALUE`.                                                                                         |
| Timestamps                      | Naive UTC `timestamp` columns.                                                                                                              | All `created_at` and `updated_at` columns in the slice are `timestamptz(6)`. Existing values are read as UTC (`AT TIME ZONE 'UTC'`), so each instant is preserved.                                                                                                                                                                                                                                 | Implemented and tested (column types, round trip under a non-UTC session zone, upgrade preserves instants).                                                                                                                                                                                                                                                               |
| Closed selections               | Python selection, stored as `varchar`, checked by the ORM only.                                                                             | `CHECK (col IN (...))`, added `NOT VALID` and validated in the same migration after a preflight. NULL stays allowed. Columns: `Country.name_position`, `Country.postal_requirement`, `Currency.position`, `Language.direction`, `Language.time_format`, `Language.week_start`, `Language.grouping`, `RecordSequence.implementation`.                                                               | Implemented and tested. Closed means no `selection_add` for that field in `odoo-old/addons` (scanner output `scripts/scan-odoo-addons.py --all`). Odoo does not enforce these in SQL, so data written by custom code can now be rejected. The test helper `ui-test-helpers.ts` used `'HH:mm:ss'` and `'3'` for a language; it now uses Odoo's `'%H:%M:%S'` and `'[3,0]'`. |
| Open selections left as strings | `Partner.type` is extended by `l10n_es_edi_facturae`; `ir.access` `operation` has no static value list; `Language.date_format` is computed. | No CHECK on `Partner.type`, `AccessRule.operation`, `Language.date_format`.                                                                                                                                                                                                                                                                                                                        | Evaluated, not adopted: addons extend or compute the values. Evidence: scanner output.                                                                                                                                                                                                                                                                                    |
| `Country.code`                  | `CHECK (length(code) = 2 and upper(code) = code)`                                                                                           | The `NOT VALID` check is validated after a preflight.                                                                                                                                                                                                                                                                                                                                              | Implemented and tested. See "SQL naming and country-code check". `NOT ENFORCED` evaluated, not adopted.                                                                                                                                                                                                                                                                   |
| Sequence date ranges            | `UNIQUE(sequence_id, date_from, date_to)` only. `ir_sequence.py` has no overlap or order check.                                             | `EXCLUDE USING gist (sequence_id WITH =, daterange(date_from, date_to, '[]') WITH &&)` (needs `btree_gist`) and `CHECK (date_from <= date_to)`. The migration aborts if existing ranges overlap or are reversed.                                                                                                                                                                                   | Intentional stricter rule, implemented and tested; `prisma migrate diff` stays clean with the exclusion constraint. PostgreSQL 18 `WITHOUT OVERLAPS` needs one range column, so it does not apply to two date columns. Odoo behavior for overlapping ranges: unknown (it picks the first match with `limit=1`).                                                           |
| `CurrencyRate`                  | `_unique_name_per_day` is `UNIQUE (currency_id, company_id, name) NULLS NOT DISTINCT` (`res_currency.py:433`).                              | `CurrencyRate_scope_date_key` already is `UNIQUE (currency_id, company_id, effective_date) NULLS NOT DISTINCT` (since `20261128070000_foundation`) and is unchanged. The table stores one `effective_date`, not a range, so `WITHOUT OVERLAPS` does not apply.                                                                                                                                     | Evaluated, no change needed. Odoo's second index (`name DESC`) is a physical duplicate and is not mirrored.                                                                                                                                                                                                                                                               |
| Foreign-key indexes added       | Not compared index by index.                                                                                                                | Added: `User.sale_team_id`, `Country.currency_id`, `CurrencyRate.company_id`, `ClearingLabel.country_id`, `PartnerBankAccount.region_id`, `PartnerBankAccount.clearing_label_id`, `Company.currency_id`, `Partner.industry_id`.                                                                                                                                                                    | Implemented; these columns are used by `ON DELETE` actions and joins. `prisma migrate diff` and an index-name test cover them. No query-plan measurement was made.                                                                                                                                                                                                        |
| Redundant indexes               | n/a                                                                                                                                         | None found in this slice.                                                                                                                                                                                                                                                                                                                                                                          | Reviewed.                                                                                                                                                                                                                                                                                                                                                                 |
| `NOT NULL` and invariant checks | Many columns are nullable in Odoo, including `active`, `create_date`, `write_date`.                                                         | Unchanged.                                                                                                                                                                                                                                                                                                                                                                                         | Considered, not applied: the Prisma schema, the reference profile (`odoo-reference-core.md`) and existing tests keep these nullable, and none proves a safe `NOT NULL`.                                                                                                                                                                                                   |
| `NOT ENFORCED` constraints      | n/a                                                                                                                                         | Not used.                                                                                                                                                                                                                                                                                                                                                                                          | Evaluated, not adopted: no rule in this slice must be documented without enforcement.                                                                                                                                                                                                                                                                                     |
| Test-only changes               | n/a                                                                                                                                         | Tests that created `ProductVariant` rows with explicit ids through Prisma (a table converted by the next migration) now insert them with raw SQL and `OVERRIDING SYSTEM VALUE`.                                                                                                                                                                                                                    | `stock.integration.ts`, `package-quant.integration.ts`, `stock-movement.integration.ts`.                                                                                                                                                                                                                                                                                  |

### Modern schema rewrite: technical metadata and products (migration `20261128400000_modern_technical_product`)

Covers the models in `technical_metadata`, `attachments`, `units`, `products` and
`product_pricing` (25 models with an `id`). Storage maps:
`schema-technical-metadata-map.md`, `schema-attachment-map.md`, `schema-uom-map.md`,
`schema-product-map.md`. Tests: `technical-product-modern.integration.ts` and
`technical-product-modern-upgrade.integration.ts` (replayed to
`20261128390000_modern_base_core`, then upgraded). Same preflight and non-destructive
rules as the base-core migration.

| Area                            | Odoo 20                                                                                                                                                                                                                                                                   | Rewrite                                                                                                                                                                                                                                                                                                                                   | Status and evidence                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generated ids                   | Serial column.                                                                                                                                                                                                                                                            | `GENERATED ALWAYS AS IDENTITY` for every `id` column in the slice, with the same restart rule as the base-core migration.                                                                                                                                                                                                                 | Implemented and tested. Identity pilot result is recorded in the base-core section.                                                                                  |
| Timestamps                      | Naive UTC.                                                                                                                                                                                                                                                                | `created_at`, `updated_at` and `ProductPricelistItem.start_date`/`end_date` are `timestamptz(6)`; values are read as UTC. `ProductSupplierInfo` `start_date`/`end_date` stay `date`.                                                                                                                                                      | Implemented and tested.                                                                                                                                              |
| Closed selections               | ORM-only check.                                                                                                                                                                                                                                                           | CHECK added for `ModelMetadata.state`, `ModelFieldMetadata.state`, `ModelFieldMetadata.translate`, `ModelFieldMetadata.on_delete`, `ProductTemplate.type`, `ProductAttribute.create_variant`, `ProductAttribute.display_type`, `ProductPricelistItem.applied_on`, `ProductPricelistItem.base`, `ProductPricelistItem.compute_price`.      | Implemented and tested. Each has no `selection_add` in `odoo-old/addons` (scanner output).                                                                           |
| Open selections left as strings | `ProductTemplate.service_tracking` is extended by `sale_project`, `event_product`, `repair` and others; `Attachment.attachment_type` by `cloud_storage`; `ModelFieldMetadata.field_type` (`ttype`) by `base_sparse_field`; `ModelFieldMetadata.index` has no static list. | No CHECK.                                                                                                                                                                                                                                                                                                                                 | Evaluated, not adopted. Evidence: scanner output; `technical-product-modern.integration.ts` inserts an extended value into `service_tracking` and `attachment_type`. |
| `ProductPricelistItem` dates    | `date_start`/`date_end` are datetimes.                                                                                                                                                                                                                                    | The rewrite columns are timestamps and become `timestamptz(6)`. The rewrite adds no range constraint. Odoo's `_check_date_range` rejects `date_start >= date_end` in the ORM (`product_pricelist_item.py:382`); that rule is not added.                                                                                                   | Considered, not applied: not proven safe for existing data.                                                                                                          |
| Redundant indexes dropped       | n/a                                                                                                                                                                                                                                                                       | Dropped `ModelFieldMetadata_technical_model_name_idx` (prefix of the unique key `technical_model_name, name`), `ModelFieldSelection_field_id_idx` (prefix of `field_id, value`), `ProductTemplateAttributeValue_line_id_idx` (prefix of `line_id, value_id`), and `ProductUnit_barcode_idx` (partial copy of the unique `barcode` index). | Implemented; reads covered by the unique indexes keep their plan. No query-plan measurement was made.                                                                |
| Foreign-key indexes added       | n/a                                                                                                                                                                                                                                                                       | Added `ProductCategory.company_id` and `ProductTemplate.currency_id`.                                                                                                                                                                                                                                                                     | Implemented.                                                                                                                                                         |
| `NOT NULL` and invariant checks | Nullable in Odoo.                                                                                                                                                                                                                                                         | Unchanged.                                                                                                                                                                                                                                                                                                                                | Considered, not applied (same reason as base core).                                                                                                                  |
| `NULLS NOT DISTINCT`            | n/a                                                                                                                                                                                                                                                                       | No unique key in this slice changed.                                                                                                                                                                                                                                                                                                      | Considered, not applied: NULL semantics of each Odoo unique definition in this slice were not re-verified; behavior is unchanged.                                    |

### Modern schema rewrite: UI and actions (migration `20261128410000_modern_ui_actions`)

Covers the models in `actions`, `cron`, `defaults`, `embedded_actions`, `filters_exports`, `menus`, `views` and `report_paperformat` (16 models with an `id`; facet and relation tables keyed by `action_id` or composite keys keep their keys). Storage maps: `schema-actions-map.md`, `schema-cron-map.md`, `schema-ui-report-filter-export-map.md`, `schema-embedded-actions-defaults-map.md`. Tests: `ui-actions-modern.integration.ts` and `ui-actions-modern-upgrade.integration.ts` (replayed to `20261128400000_modern_technical_product`, then upgraded). Same preflight and non-destructive rules as the base-core migration.

| Area                            | Odoo 20                                                                                                                                                                                                                                                                                                                                                                         | Rewrite                                                                                                                                                                                                                                                                               | Status and evidence                                                                                                                                                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Generated ids                   | Serial column.                                                                                                                                                                                                                                                                                                                                                                  | `GENERATED ALWAYS AS IDENTITY` for the 16 `id` columns, restart rule as in base core. Facet tables (`ActionWindow`, `ActionServer` etc.) use `action_id` as key and have no `id`.                                                                                                     | Implemented and tested. Prisma drift check clean (see base-core pilot).                                                                                                                                                                                                                                                              |
| Timestamps                      | Naive UTC.                                                                                                                                                                                                                                                                                                                                                                      | Every `created_at`, `updated_at`, `CronJob.next_call`, `last_call`, `first_failure_date` and `CronTrigger.call_at` is `timestamptz(6)`; values are read as UTC.                                                                                                                       | Implemented and tested (`ui-actions-modern-upgrade` checks `next_call`, `last_call`, `call_at`).                                                                                                                                                                                                                                     |
| Closed selections               | ORM-only check.                                                                                                                                                                                                                                                                                                                                                                 | CHECK added for `Action.binding_type`, `ActionWindow.target`, `ActionUrl.target`, `ActionClient.target`, `ActionServer.update_m2m_operation`, `.update_boolean_value`, `.evaluation_type`, `ActionTodo.state`, `CronJob.interval_type`, `View.mode`, `ReportPaperFormat.orientation`. | Implemented and tested. None has `selection_add` in `odoo-old/addons` (scanner output over all addon dirs; `mail` re-declares `ir.cron.interval_type` and `ir.actions.server.evaluation_type` with `tracking=True` only).                                                                                                            |
| Open selections left as strings | `ActionServer.state` (extended by `mail`, `sms`), `ActionServer.usage` (`base_automation`), `ActionReport.report_type` (`base_report_wkhtmltox`, `base_report_paper_muncher`), `View.type` (`mail`, `web_hierarchy`), `View.technical_usage` (`mail`, `mass_mailing`), `ActionWindowView.view_mode` (`mail`, `web_hierarchy`). `ReportPaperFormat.format` uses a callable list. | No CHECK.                                                                                                                                                                                                                                                                             | Evaluated, not adopted. Evidence: scanner output; `ui-actions-modern.integration.ts` inserts extended values for `View.type`, `View.technical_usage` and `ActionReport.report_type`.                                                                                                                                                 |
| ADR 0002 facet invariant        | `Action.type` names the one concrete facet.                                                                                                                                                                                                                                                                                                                                     | Unchanged. The rule "exactly one facet row matching `type`" spans two tables, so it is not a per-row expression. `Action.type` stays open because addons add action classes.                                                                                                          | Considered, not applied. Stays in the service layer (ADR 0002).                                                                                                                                                                                                                                                                      |
| Translated JSON shape           | Translated `Char`/`Html`/`Text` are stored as a jsonb language dictionary.                                                                                                                                                                                                                                                                                                      | CHECK `col IS NULL OR jsonb_typeof(col) = 'object'` on `Action.name`, `Action.help`, `ActionReport.print_report_name`, `EmbeddedAction.name`, `Menu.name`, `View.arch_db`. Other Json columns in the slice: none.                                                                     | Implemented and tested (`ui-actions-modern` rejects string and array values; upgrade test fails loudly on a string name). Source: `translate=True`/`xml_translate` in `ir_actions.py`, `ir_ui_menu.py`, `ir_ui_view.py`, `ir_embedded_actions.py`, `ir_actions_report.py`. Does not check keys or value types inside the dictionary. |
| Redundant index dropped         | n/a                                                                                                                                                                                                                                                                                                                                                                             | `ActionWindowView_action_id_idx` (prefix of unique `action_id, view_mode`).                                                                                                                                                                                                           | Implemented; no query-plan measurement.                                                                                                                                                                                                                                                                                              |
| Foreign-key indexes added       | n/a                                                                                                                                                                                                                                                                                                                                                                             | `SavedFilter.action_id` (the existing composite starts with `model_name`), `ViewCustom.view_id` (the existing composite starts with `user_id`).                                                                                                                                       | Implemented.                                                                                                                                                                                                                                                                                                                         |
| `NOT NULL` and invariant checks | Nullable in Odoo or ORM-only.                                                                                                                                                                                                                                                                                                                                                   | Unchanged, for example `CronJob.active`, `ActionServer.sequence`, `View.type`.                                                                                                                                                                                                        | Considered, not applied: the reference profiles do not show the columns as `NOT NULL`, and existing upgrade seeds omit them.                                                                                                                                                                                                         |
| `NULLS NOT DISTINCT`            | n/a                                                                                                                                                                                                                                                                                                                                                                             | No unique key changed. `Action.path` stays NULLS DISTINCT: many actions have no path.                                                                                                                                                                                                 | Considered, not applied.                                                                                                                                                                                                                                                                                                             |

### Modern schema rewrite: mail (migration `20261128420000_modern_mail`)

Covers `mail`, `mail_activity`, `mail_notification` and `mail_relations` (8 models with an `id`; relation tables keep composite keys). Storage maps: `schema-mail-foundation-map.md` and the notification/activity sections of `docs/DIFF.md`. `Role` (res.groups) and `MailRole` (`res.role` from the mail addon) stay separate tables; nothing here links them. Tests: `mail-modern.integration.ts` and `mail-modern-upgrade.integration.ts` (replayed to `20261128410000_modern_ui_actions`, then upgraded).

| Area                            | Odoo 20                                                                                                                                                                                                                                                                                                                                            | Rewrite                                                                                                                                                                                                                                                        | Status and evidence                                                                                                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generated ids                   | Serial column.                                                                                                                                                                                                                                                                                                                                     | `GENERATED ALWAYS AS IDENTITY` for `MailMessageSubtype`, `MailMessage`, `MailFollower`, `MailMail`, `MailRole`, `MailActivityType`, `MailActivity`, `MailNotification`.                                                                                        | Implemented and tested.                                                                                                                                                                                                                       |
| Timestamps                      | Naive UTC.                                                                                                                                                                                                                                                                                                                                         | `created_at`, `updated_at`, `MailMessage.date`, `MailMail.scheduled_date` and `MailNotification.read_date` are `timestamptz(6)`; read as UTC. `MailActivity.date_deadline` and `date_done` stay `date`.                                                        | Implemented and tested.                                                                                                                                                                                                                       |
| Closed selections               | ORM-only check.                                                                                                                                                                                                                                                                                                                                    | CHECK on `MailActivityType.delay_unit`, `.delay_from`, `.decoration_type`, `.kpi_provider_visibility`, `MailMail.failure_type` and `MailNotification.notification_status`.                                                                                     | Implemented and tested. No `selection_add` for these in `odoo-old/addons` (scanner output). `mail.mail.failure_type` is not extended; `sms`, `sms_twilio` and `snailmail` extend `mail.notification.failure_type`, not the mail one.          |
| Open selections left as strings | `MailMessage.message_type` (`sms`, `snailmail`), `MailNotification.notification_type` (`sms`, `snail`) and `.failure_type` (`sms`, `sms_twilio`, `snailmail`), `MailActivityType.category` (`calendar`), `MailActivity.technical_usage` (`hr`). `MailMail.state`, all `res_model`/`model` columns and `priority`-like fields are open by decision. | No CHECK.                                                                                                                                                                                                                                                      | Evaluated, not adopted. `MailMail.state` has no `selection_add` in `odoo-old/addons` but stays open because the plan keeps mail `state` extensible for addons outside the scanned tree. `mail-modern.integration.ts` inserts extended values. |
| Translated JSON shape           | Translated fields are jsonb language dictionaries.                                                                                                                                                                                                                                                                                                 | CHECK `col IS NULL OR jsonb_typeof(col) = 'object'` on `MailMessageSubtype.name`, `.description` and `MailActivityType.name`, `.summary`, `.default_note`.                                                                                                     | Implemented and tested. Source: `translate=True` in `mail_message_subtype.py`, `mail_activity_type.py`.                                                                                                                                       |
| `Role` vs `MailRole`            | Two models.                                                                                                                                                                                                                                                                                                                                        | Unchanged and separate.                                                                                                                                                                                                                                        | Unchanged; see "Notification, activity, and mail role storage".                                                                                                                                                                               |
| Redundant indexes dropped       | n/a                                                                                                                                                                                                                                                                                                                                                | `mail_message_model_res_id_idx` (prefix of `model, res_id, id`), `mail_followers__res_model_index` (prefix of the unique `res_model, res_id, partner_id`), `mail_notification__res_partner_id_index` (prefix of the composite starting with `res_partner_id`). | Implemented; no query-plan measurement.                                                                                                                                                                                                       |
| Foreign-key indexes added       | n/a                                                                                                                                                                                                                                                                                                                                                | `MailMessage.record_company_id`, `MailActivityType.suggested_next_type_id`, `.default_user_id`, `.default_role_id`, `MailNotification.author_id` (the existing author index is partial on failure statuses).                                                   | Implemented.                                                                                                                                                                                                                                  |
| `NOT NULL` and invariants       | Nullable in Odoo or ORM-only.                                                                                                                                                                                                                                                                                                                      | Unchanged. Existing CHECKs on `MailNotification` and `MailActivity` stay.                                                                                                                                                                                      | Considered, not applied.                                                                                                                                                                                                                      |
| `NULLS NOT DISTINCT`            | n/a                                                                                                                                                                                                                                                                                                                                                | `MailFollower` unique `res_model, res_id, partner_id` stays NULLS DISTINCT: Odoo's SQL unique treats NULL `res_id` as distinct and `0` is the valid sentinel.                                                                                                  | Considered, not applied.                                                                                                                                                                                                                      |

### Modern schema rewrite: sales team and UTM (migration `20261128430000_modern_sales_utm`)

Covers `sales_team` and `utm` (8 models with an `id`: `SalesTeam`, `CrmTeamMember`, `CrmTag`, `UtmCampaign`, `UtmStage`, `UtmMedium`, `UtmSource`, `UtmTag`; `TeamFavoriteUser` and `UtmTagRel` keep composite keys). Storage maps: `schema-sales-team-map.md`, `schema-utm-map.md`. Tests: `sales-utm-modern.integration.ts` and `sales-utm-modern-upgrade.integration.ts`; the `sales-team-tag-constraint` tests are unchanged and pass.

| Area                      | Odoo 20                                                       | Rewrite                                                                                                                                      | Status and evidence                                                                                                               |
| ------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Generated ids             | Serial column.                                                | `GENERATED ALWAYS AS IDENTITY` for the 8 `id` columns, restart rule as in base core.                                                         | Implemented and tested. Prisma drift check clean.                                                                                 |
| Timestamps                | Naive UTC.                                                    | `created_at` and `updated_at` are `timestamptz(6)`; values are read as UTC.                                                                  | Implemented and tested (`sales-utm-modern-upgrade`).                                                                              |
| Closed selections         | n/a                                                           | None: neither addon declares a stored selection column in the mapped models.                                                                 | Nothing to apply.                                                                                                                 |
| Translated JSON shape     | Translated fields are jsonb language dictionaries.            | CHECK `col IS NULL OR jsonb_typeof(col) = 'object'` on `SalesTeam.name`, `CrmTag.name`, `UtmCampaign.title`, `UtmStage.name`, `UtmTag.name`. | Implemented and tested. Source: `translate=True` in `crm_team.py`, `crm_tag.py`, `utm_campaign.py`, `utm_stage.py`, `utm_tag.py`. |
| Foreign-key indexes added | n/a                                                           | `SalesTeam.user_id`, `UtmCampaign.user_id`, `UtmCampaign.stage_id`.                                                                          | Implemented.                                                                                                                      |
| Redundant indexes dropped | n/a                                                           | None found.                                                                                                                                  | Checked by prefix comparison of all indexes and keys.                                                                             |
| `NOT NULL` and invariants | Nullable in Odoo or ORM-only (`active`, `sequence`, `color`). | Unchanged.                                                                                                                                   | Considered, not applied: reference profiles show them nullable and upgrade seeds omit them.                                       |
| `NULLS NOT DISTINCT`      | n/a                                                           | No unique key changed.                                                                                                                       | Considered, not applied.                                                                                                          |

### Modern schema rewrite: stock (migration `20261128440000_modern_stock`)

Covers `stock`, `stock_warehouse`, `stock_quant` and `stock_movement` (11 models with an `id`: `StockLocation`, `StockLot`, `StockWarehouse`, `StockStorageCategory`, `StockPackageType`, `StockPackage`, `StockQuant`, `StockPickingType`, `StockPicking`, `StockMove`, `StockMoveLine`; the three relation tables keep composite keys). Storage maps: `schema-stock-map.md`. Tests: `stock-modern.integration.ts` and `stock-modern-upgrade.integration.ts`; the move-line consume-direction and uniqueness tests are unchanged in intent and pass.

| Area                            | Odoo 20                                                                                                                                                                         | Rewrite                                                                                                                                                                                                                                                                                                                                                                                                                                | Status and evidence                                                                                                                                                                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Generated ids                   | Serial column.                                                                                                                                                                  | `GENERATED ALWAYS AS IDENTITY` for the 11 `id` columns, restart rule as in base core.                                                                                                                                                                                                                                                                                                                                                  | Implemented and tested. Prisma drift check clean.                                                                                                                                                                                                |
| Timestamps                      | Naive UTC.                                                                                                                                                                      | Every `created_at`, `updated_at`, `StockQuant.in_date`, `StockPicking.scheduled_date`, `.date_deadline`, `.date_done`, `StockMove.date`, `.date_deadline` and `StockMoveLine.date` is `timestamptz(6)`; read as UTC. `date` columns (`StockLocation.last_inventory_date`, `StockPackage.pack_date`, `StockQuant.inventory_date`) are unchanged.                                                                                        | Implemented and tested (`stock-modern-upgrade`).                                                                                                                                                                                                 |
| Closed selections               | ORM-only check.                                                                                                                                                                 | CHECK on `StockLocation.usage`, `StockWarehouse.reception_steps` and `.delivery_steps`, `StockStorageCategory.allow_new_product`, `StockPackageType.package_use`, `StockPickingType.move_type`, `.create_backorder` and `.reservation_method`, `StockPicking.move_type`, `StockMove.procure_method`.                                                                                                                                   | Implemented and tested. None has `selection_add` in `odoo-old/addons` (grep of `selection_add` for these field names). Values copied from `stock/models/*.py`. A future addon that extends one of them must drop its CHECK in its own migration. |
| Open selections left as strings | `StockPickingType.code` (extended by `mrp`, `repair`, `stock_dropshipping`), `StockPicking.state`, `StockMove.state`, `StockMoveLine.state`, `.priority` on pickings and moves. | No CHECK.                                                                                                                                                                                                                                                                                                                                                                                                                              | Open by decision for state and priority; `code` has `selection_add` in `odoo-old/addons`. Tested (`open stock selections stay unconstrained`).                                                                                                   |
| Translated JSON shape           | Translated fields are jsonb language dictionaries.                                                                                                                              | CHECK on `StockPickingType.name`.                                                                                                                                                                                                                                                                                                                                                                                                      | Implemented and tested.                                                                                                                                                                                                                          |
| Quantity and dimension types    | `numeric` quantities, `float8` package dimensions.                                                                                                                              | Unchanged: quantity columns stay unbounded `numeric`, `StockPackageType` dimensions and `StockPackage.shipping_weight` stay `float8`.                                                                                                                                                                                                                                                                                                  | Kept as in the base stock migrations; asserted in `stock-modern.integration.ts`.                                                                                                                                                                 |
| Redundant indexes dropped       | n/a                                                                                                                                                                             | `stock_location__parent_path_index` (prefix of `stock_location_parent_path_id_idx`), `stock_move__product_id_index` (prefix of `stock_move_product_location_index`).                                                                                                                                                                                                                                                                   | Implemented; no query-plan measurement.                                                                                                                                                                                                          |
| Foreign-key indexes added       | n/a                                                                                                                                                                             | `StockLocation.warehouse_id`, `StockLot.location_id`, `StockWarehouse` company, partner, stock/input/QC/output/pack location, `StockStorageCategory.company_id`, `StockPackageType.sequence_id`, `StockQuant.user_id`, `StockPickingType` source/destination/allocated location, warehouse, sequence, `StockPicking` source/destination location and user, `StockMove.uom_id`, `.warehouse_id`, `StockMoveLine.uom_id`, `.package_id`. | Implemented. Each speeds the parent-delete FK check (`RESTRICT`/`SET NULL`/`CASCADE`); costs write overhead on those tables.                                                                                                                     |
| `NULLS NOT DISTINCT` on quants  | Odoo creates no unique key on `stock.quant` (`quant-ref-pg17.txt`): duplicates are allowed and the quant uniqueness is enforced by code.                                        | No unique key added.                                                                                                                                                                                                                                                                                                                                                                                                                   | Unknown whether a NULLS NOT DISTINCT key would match Odoo's quant merge rules (lot, package and owner NULL handling); not applied. Other unique keys (`barcode, company_id`, `name, company_id`) keep NULLS DISTINCT: unchanged behavior.        |
| `NOT NULL` and invariants       | Nullable in Odoo or ORM-only (`active`, `sequence`, `state`).                                                                                                                   | Unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                             | Considered, not applied: the reference profile shows them nullable and existing seeds omit them.                                                                                                                                                 |
| Test-only changes               | n/a                                                                                                                                                                             | Tests that created rows with explicit ids through Prisma now relax the identity column inside their own rolled-back transaction (`tests/explicit-ids.ts`); warehouse tests use the valid `ship_only` delivery step; the `stock.integration.ts` catalog test no longer lists the dropped index.                                                                                                                                         | Test-only.                                                                                                                                                                                                                                       |

### Planned PostgreSQL 19 syntax

No migration uses these. They are recorded so a later slice can adopt them deliberately. Both execute on `postgres:19.0` (checked in the FEAT-005 report step); neither is exercised by a repository test. See `packages/pkg-db/docs/schema-rewrite-report.md`, section 3.

| Area                                                                       | Odoo 20                                                                                                              | Rewrite                                                                                  | Status and evidence                                                                                                                                                                                                           |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ALTER TABLE ... ALTER CONSTRAINT ... [NOT] ENFORCED` on CHECK constraints | CHECK constraints are always enforced; Odoo adds them at install with no staged enforcement.                         | Not used. A later migration could add a CHECK `NOT ENFORCED`, backfill, then `ENFORCED`. | Planned, not implemented. Executed once on `postgres:19.0` against a scratch table. Prisma 7.10.1 drift behavior for `NOT ENFORCED` constraints is unknown. The current `NOT VALID` plus `VALIDATE CONSTRAINT` pattern stays. |
| `INSERT ... ON CONFLICT (...) DO SELECT`                                   | Odoo's ORM does get-or-create in Python (`search` then `create`) and uses `ON CONFLICT DO NOTHING` for some inserts. | Not used. Could return the existing row on conflict without a no-op `DO UPDATE`.         | Planned, not implemented. Executed once on `postgres:19.0` against a scratch table. Prisma 7.10.1 cannot emit it, so it needs raw SQL. Odoo parity for the get-or-create paths is unknown.                                    |

## Approved target differences

| Area               | Odoo 20                                                                                                       | Rewrite decision                                                                                                                                                                              | Status                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Database and IDs   | Odoo's standard record ID column is `int4`.                                                                   | Use a separate PostgreSQL 19 database and generated 64-bit IDs. Keep legacy model/ID mappings for the future import; do not promise the same public IDs without a separate contract decision. | Foundation models use `BigInt`; import and legacy-ID mapping are not implemented. Source: `odoo-old/odoo/orm/fields_misc.py:88`.              |
| Imported passwords | Existing accounts have Odoo password credentials.                                                             | Preserve user identity but require password reset rather than copying old password hashes.                                                                                                    | Decided; migration and reset flow are not implemented.                                                                                        |
| Addon schema       | Odoo loads addons and can add models and fields at runtime.                                                   | Use a build-time addon set and Prisma schema. Runtime addon installation, per-tenant addon activation, and runtime custom `x_` models or fields are outside the chosen static-first design.   | Decided; addon implementation is in future slices. Source: `odoo-old/odoo/addons/base/models/ir_model.py`.                                    |
| Analytic plans     | Odoo's own `analytic` addon creates plan-dependent `x_` fields at runtime.                                    | Preserve analytic plan behavior without runtime schema mutation. The `x_` prefix alone does not mean the business feature is a customer customization.                                        | Storage, import, and behavioral equivalence are not designed or tested. See `packages/pkg-db/docs/odoo-reference-core.md`.                    |
| Access rules       | Odoo 20 evaluates `ir.access` domain expressions, including expressions using the current user and companies. | Preserve verified access behavior through a new TypeScript mechanism and convert legacy rules rather than executing their Python expressions unchanged. Unconverted rules must fail closed.   | Decided; the evaluator, conversion, and equivalence tests are not implemented. Source: `odoo-old/odoo/addons/base/models/ir_access.py`.       |
| API and views      | Odoo exposes its own RPC and metadata-driven view interfaces.                                                 | Typed REST and a Next.js BFF are the selected direction. JSON-RPC/XML-RPC compatibility and OWL/QWeb view descriptors require a separate tracked decision.                                    | Deferred; compatibility is not established. Existing contract inventory: issue #1.                                                            |
| Scheduled work     | Odoo uses `ir.cron` and related server actions.                                                               | The API is intended to schedule work against a database-owned job table; no worker package is planned for the initial slice.                                                                  | Decided; job implementation and behavioral parity are not established.                                                                        |
| Test-only addons   | Some source addons exist solely to exercise Odoo.                                                             | Preserve their test purpose as tests instead of shipping each as a production addon. Classify every source addon, including non-installable ones; do not silently omit it.                    | Source manifests are classified in `packages/pkg-db/docs/community-schema-scope.md`; test-purpose ports and installed schemas are incomplete. |

## Database design decisions

These decisions are approved and **none is implemented**. No schema or migration changes accompany them. Status values: Decided (approved, not built), Unknown (behavior or cost not verified). Evidence is the design exploration (`.agents/tasks/db-design/README.md` in the main checkout, not in this repository) unless stated.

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
| Country data | 237 `l10n_*` addons; country fields are added to `res_company` and `res_partner` by `_inherit` (322 pairs are localization). | Core has no country columns on `res_company` or `res_partner`. Each country is an addon using the extension mechanism of ADR 0006. Charts of accounts are deployment data, not code. | Decided; **blocked** until the accounting slice exists and the tax-configuration rule (see Scope and open decisions) is resolved. Whether chart data avoids that rule is unknown. Priority countries: Vietnam and China. A third priority is an open point below. |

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
| Verifying static counts | Not applicable. | A disposable Odoo in Docker (empty database, no demo data) runs captures C1 (table set), C2 (column set), C3 (views) and C14 (raw DDL grep) from the design exploration. Results are counts and names only. Password hashes and secrets are never recorded or committed. | Run. 632 addons installed in an empty Odoo 20 database. Table set confirmed (2 of 948 scan tables do not exist, none missed). Stored columns 7,910 real vs 7,944 predicted. 116 of 7,181 "missing" columns do not exist. 24 views confirmed. Evidence: `.agents/tasks/db-design/captures/README.md`. |

### Open points

- **Third priority country ("Anh").** The user listed Vietnamese, Chinese and "Anh". It is unclear whether this means the UK, the US, or English-language support. Not decided; do not assume.
- Per-tenant migration runner, connection pooling and tenant provisioning are not designed (ADR 0007).
- Whether addon CHECKs must carry catalog tests, and whether the experimental Prisma `tables.external` option is acceptable, are not decided.
- Which of the decision-gated merges (71 more tables) to adopt after the K02 pilot is not decided.
- Whether one union schema serves all deployments or each deployment profile gets its own build is not decided; ADR 0006 assumes one schema per build.
- Tax-configuration rule and the accounting slice remain unresolved (see below).

## Scope and open decisions

- V1 targets all discoverable Community addons, including country localizations, in verified slices. The approximately 670 discovered addons are a scope inventory, **not** a claim that they are implemented or can all be installed together.
- Enterprise capabilities are planned for v2 as an independent implementation. Their full inventory and requirements are not verified from the Community checkout.
- Editable company tax configuration is required to preserve Odoo behavior. The team rule `rule:prisma:no-runtime-statutory-config` conflicts with that requirement. A proposed exception was rejected for lack of `rules:write`; no approval or pull request exists. Tax configuration remains blocked.
- Existing Odoo deployments may contain custom addons, fields, data, and PostgreSQL objects not represented by the base snapshot. Their compatibility is unknown until inventoried.

## Compatibility decisions to verify

These are preservation goals, not confirmed differences:

- Preserve Odoo monetary results and rounding when observable behavior is compared. Use Odoo's exchange-rate fallback, including its earliest-available and missing-rate behavior. See `docs/adr/0001-odoo-money-compatibility.md`.
- Preserve one canonical identity for each migrated Odoo partner, including contact and address uses. Odoo address selection and synchronization require behavioral oracle tests.
- Preserve a shared accounting-move and accounting-line identity for invoices, refunds, receipts, and journal entries, including drafts. Splitting data into facets must not create a second accounting identity or line set.
- The first foundation schema is mapped in `packages/pkg-db/docs/schema-foundation-map.md`. Its deferred fields and unenforced invariants remain open; schema validation is not behavioral equivalence.
- A schema and successful migration alone do not prove authorization, import, accounting, or addon behavior. Record oracle results and any approved differences as those services are implemented.
