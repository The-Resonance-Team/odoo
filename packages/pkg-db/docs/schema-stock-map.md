# Stock location and lot storage map

This guide describes **storage only**. It stores locations, lots, warehouses,
storage categories, packages, quants, pickings, picking types, moves, and move
lines, but implements none of their behavior: no inventory balances,
reservation, valuation, transfer execution, lot-number generation, hierarchy
maintenance, dynamic properties, authorization, runtime addon installation, or
legacy import. The existence of these rows must not be read as stock behavior
or addon parity; stored names, notes, and selections are inert.

## Evidence profile

- Odoo source: `/home/xiro/workspace/odoo-rewrite/odoo-old`, commit
  `67611077d3eee3553491e6e6a8afe5d538dbeb7b`; `stock/__manifest__.py` depends
  on `product`, `barcodes_gs1_nomenclature`, and `digest`.
- Reference database: fresh isolated Docker `postgres:17`, server
  `PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1)`, image digest
  `sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9`,
  initialized with `-i stock --without-demo=True --no-http --stop-after-init`
  and a separate temporary filestore. No existing Odoo database, snapshot, or
  credential was touched.
- Installed addons: exactly 43, **not a stock-only profile**:
  `api_doc`, `auth_passkey`, `auth_passkey_portal`, `auth_signup`, `auth_totp`,
  `auth_totp_mail`, `auth_totp_portal`, `barcodes`,
  `barcodes_gs1_nomenclature`, `base`, `base_address_extended`, `base_import`,
  `base_import_module`, `base_install_request`, `base_report_wkhtmltox`,
  `base_setup`, `bus`, `digest`, `google_gmail`, `html_editor`,
  `http_routing`, `iap`, `iap_mail`, `mail`, `mail_bot`, `microsoft_outlook`,
  `mysubscription`, `partner_autocomplete`, `phone_validation`, `portal`,
  `portal_discuss`, `privacy_lookup`, `product`, `resource`, `resource_mail`,
  `rpc`, `sms`, `stock`, `stock_sms`, `uom`, `web`, `web_tour`,
  `web_unsplash`. Extensions such as `stock_sms` and `portal_discuss` are not
  attributed to `stock` without evidence.
- Sanitized evidence: `stock-ref.sql` and `packages/pkg-db/docs/evidence/stock-ref-pg17.txt` in
  `packages/pkg-db/docs/evidence/` — addon list, selected
  registry fields, columns, named constraints, indexes, FKs, extensions and
  counts only. No data dump, authentication record, personal data, or
  credential.

## Mapped storage

| Odoo source                   | Rewrite model             | Mapped fields and constraints                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stock.location`              | `StockLocation`           | Required non-translated name, stored complete name (not maintained), nullable active, required extensible usage string, self parent FK (`SET NULL`), parent path, company FK (`SET NULL`), barcode, inventory frequency with non-negative CHECK, last inventory date, timestamps.                                                           |
| `stock.lot`                   | `StockLot`                | Required non-translated name, internal reference, required canonical `ProductVariant` FK (`RESTRICT`), company FK (`SET NULL`), location FK (`SET NULL`), inert HTML note, timestamps.                                                                                                                                                      |
| `res_partner_stock_lot_rel`   | `StockLotPartner`         | Composite key over canonical lot and canonical partner, both `CASCADE`, source reverse index.                                                                                                                                                                                                                                               |
| `stock.warehouse`             | `StockWarehouse`          | Required non-translated name/code, nullable active, required company (`RESTRICT`) and canonical partner (`SET NULL`), required view/stock locations (`RESTRICT`), four optional input/QC/output/pack location FKs (`SET NULL`), extensible step selections, sequence, timestamps, two named UNIQUE keys and the source view-location index. |
| `stock.storage.category`      | `StockStorageCategory`    | Required non-translated name, required extensible `allowNewProduct` selection, nullable max weight with source CHECK, nullable company (`SET NULL`), timestamps.                                                                                                                                                                            |
| `stock.package.type`          | `StockPackageType`        | Required non-translated name, nullable sequence/barcode/company, required extensible `packageUse`, source float8 dimensions with four non-negative CHECKs, canonical `RecordSequence` link (`SET NULL`), timestamps, named UNIQUE(barcode).                                                                                                 |
| `stock.package`               | `StockPackage`            | Required non-translated name, stored complete name (not maintained), parent path, pack date, float8 shipping weight, package type/location/company FKs (`SET NULL`), distinct parent and destination self-links (`SET NULL`), timestamps, source indexes.                                                                                   |
| `stock.quant`                 | `StockQuant`              | Required canonical product/location FKs (`RESTRICT`), independent nullable stored company (`SET NULL`), lot/package FKs (`RESTRICT`), owner/user FKs (`SET NULL`), unbounded DECIMAL quantity/reserved/inventory fields, nullable inventory flags/dates, required incoming date, timestamps, source indexes.                                |
| `stock.picking.type`          | `StockPickingType`        | Required translated JSONB name, required code/move type, required company and default source/destination locations (`RESTRICT`), canonical warehouse (`CASCADE`), return-type and sequence links (`SET NULL`), timestamps, source indexes.                                                                                                  |
| `stock.picking`               | `StockPicking`            | Nullable name with source named `UNIQUE (name, company_id)`, required move type/locations/picking type, nullable partner/company/user/owner, backorder and return self-links (`SET NULL`), dates, DECIMAL shipping weight, timestamps, source indexes.                                                                                      |
| `stock.move`                  | `StockMove`               | One canonical move identity; required product (`CASCADE`), UOM/locations/company (`RESTRICT`), nullable picking/type/return/warehouse links, unbounded DECIMAL quantities, extensible state/priority strings, required date/procure method, timestamps, source indexes.                                                                     |
| `stock.move.line`             | `StockMoveLine`           | One canonical line identity; nullable picking/move links (`SET NULL`), required company/UOM/locations (`RESTRICT`), canonical product (`CASCADE`), lot (`SET NULL`), package/result package (`RESTRICT`), unbounded DECIMAL quantities, timestamps, source indexes.                                                                         |
| `stock_move_move_rel`         | `StockMoveMoveRel`        | Directed origin/destination move links with semantic `moveOrigId`/`moveDestId`, composite PK `(move_orig_id, move_dest_id)`, source reverse index, both `CASCADE`.                                                                                                                                                                          |
| `stock_move_line_consume_rel` | `StockMoveLineConsumeRel` | Directed consume/produce line links with semantic `consumeLineId`/`produceLineId`, composite PK, source reverse index, both `CASCADE`.                                                                                                                                                                                                      |

`StockLocation` also gained nullable `warehouseId` and `storageCategoryId` FKs
with source `SET NULL` delete rules and the source partial
`stock_location__storage_category_id_index`; pre-existing locations keep SQL
NULL. Canonical `ProductVariant`, `Company`, `Partner`, and `StockLocation`
identities are reused; no duplicate product, partner, or location model was
created. Future `stock.quant`, move, picking, and valuation models must
reference these same identities.

A second fresh isolated PG17 `stock` profile supplied warehouse/category
evidence in `packages/pkg-db/docs/evidence/wh-ref-pg17.txt` (`wh-ref.sql`): exactly 43 installed addons, not
warehouse-only. Source columns are mapped mechanically, including
`viewLocationId` -> `view_location_id`, `lotStockId` -> `lot_stock_id`,
`whInputStockLocId` -> `wh_input_stock_loc_id`, `whQcStockLocId` ->
`wh_qc_stock_loc_id`, `whOutputStockLocId` -> `wh_output_stock_loc_id`,
`whPackStockLocId` -> `wh_pack_stock_loc_id`, `allowNewProduct` ->
`allow_new_product`, and `maxWeight` -> `max_weight`. The circular relationship
is preserved exactly: warehouse view/stock locations are required and
`RESTRICT`, while the location's computed warehouse link is nullable and
`SET NULL`. No database uniqueness rule was invented for storage category name
and no ORM default was turned into an SQL default.

A third fresh isolated PG17 `stock` profile supplied package/quant evidence in
`packages/pkg-db/docs/evidence/quant-ref-pg17.txt` (`quant-ref.sql`), again with exactly 43 installed addons
and not stock-only. Quant `quantity`, `reserved_quantity`,
`inventory_quantity`, and `inventory_diff_quantity` are unbounded PostgreSQL
`numeric` in the source, so they map to Prisma `Decimal` with `@db.Decimal`
(plain `DECIMAL`), preserving negative and highly fractional values exactly;
no float conversion or rounding is introduced. The captured schema has no
unique quant key and no non-negative quantity CHECK, and the rewrite adds
neither: duplicate and negative rows are valid storage. Package type dimension
fields are source `double precision` with the four source non-negative CHECKs
and a named `UNIQUE (barcode)`; `baseWeight` has no source CHECK, so none was
added. The quant's stored company is independent data from its location's
company and no cross-table equality constraint was invented. Package
`parentPackageId` (container) and `packageDestId` (destination container) are
distinct self-links, both `SET NULL`, and the canonical package is the only
package identity referenced by quants. As with `stock.lot`, source declares a
trigram index on package name, but the captured profile has no such index; no
extension or index is created here, and scoped tests allow unrelated trigram
indexes elsewhere.

One further fresh isolated PG17 `stock` profile supplied all movement models in
a **single** capture (`move-ref.sql`, `packages/pkg-db/docs/evidence/move-ref-pg17.txt`), again with exactly
43 installed addons and not stock-only. Source return links and the
self/many-to-many move relations keep direction: `moveOrigId` always points to
an origin move and `moveDestId` to a destination move. The consume/produce line
link is source-inverted: Odoo declares
`consume_line_ids = Many2many(..., 'consume_line_id', 'produce_line_id')` and
the ORM's column1 is the current record, so physical `consume_line_id` holds the
**produced/finished** line and `produce_line_id` holds the **consumed/raw** line.
The MRP traceability tests confirm finished lines' `consume_line_ids` are raw
lines and raw lines' `produce_line_ids` are finished lines. A fresh isolated
PG17 capture (`packages/pkg-db/docs/evidence/direction-synthetic.py`, `packages/pkg-db/docs/evidence/direction-synthetic-results.txt`)
created raw line 1 and finished line 2, linked them via
`finished.consume_line_ids = [(4, raw.id)]`, and observed physical row
`consume_line_id=2, produce_line_id=1` with no real data or secrets.

The target therefore uses semantic fields `produced` (`@map("consume_line_id")`)
and `consumed` (`@map("produce_line_id")`), with traversal `producedLinks` on a
consumed line and `consumedLinks` on a produced line. Physical column names,
primary-key order `(consume_line_id, produce_line_id)`, and reverse-index order
`(produce_line_id, consume_line_id)` are unchanged, and no physical data was
swapped. Earlier users of the incorrect semantic API may have written links
with the opposite interpretation: **any pre-existing rows in a persistent
rewrite database are ambiguous**. No such database was read or mutated here.
Before interpreting old links, an explicit fail-closed audit/reconciliation
against the source-backed physical mapping is required; do not assume numeric
ID equality or silently reinterpret those rows.

No uniqueness or non-negative rule was invented for moves or lines; the named
`UNIQUE (name, company_id)` on pickings is reproduced. `stock.picking.name` and `company_id` are nullable in
the captured schema, so NULL-name pickings remain valid. Quantity columns use
unbounded `DECIMAL`; no SQL default replaces Odoo's Python defaults. The source
capture also contains `stock_move_line_free_reservation_index`, a complex
partial btree index on `(id, company_id, product_id, lot_id, location_id,
owner_id, package_id)`. It is **not** reproduced by the target migration; this
is recorded as a potential profile-dependent query-performance difference, not
a data-semantics change, and no existing migration was amended to add it. Field
domains, print/batch/wave settings, properties, package history, routes,
picking batches, and all operational behavior are deferred.

A reproducible **synthetic** Odoo behavioral oracle was explored in that
isolated profile (`packages/pkg-db/docs/evidence/oracle-synthetic.py`, `packages/pkg-db/docs/evidence/oracle-synthetic-results.txt`): a
receipt of 5 units produced one quant of 5.0, and a following delivery of 2
left 3.0, with both transfers reaching `done`. This is a future comparison
target only; the rewrite implements no receiving/delivery operation, balance
calculation, reservation, valuation, authorization, or import. The oracle
contains no data dump, credential, authentication record, or personal data.

Migration `20261128380000_base_stock_movement` is a new additive migration
covering the six movement tables in dependency order; no prior migration was
squashed or changed. `tests/migration-history.ts` pins the exact migration set
and cutoffs and fails closed on missing or unexpected migration files.

## Constraints, defaults, and indexes

The captured schema has a named `UNIQUE (barcode, company_id)` constraint on
locations, reproduced as a named `pg_constraint` built from the compatible
unique index. Because PostgreSQL treats NULLs as distinct, multiple locations
with NULL barcode and the same company remain valid; duplicates with a real
barcode and the same company are rejected. The non-negative inventory
frequency CHECK is reproduced from source. No SQL defaults were observed for
`active`, `usage`, `barcode`, or frequency, so Odoo's Python defaults are not
implemented as SQL defaults.

Odoo validates lot-number uniqueness in Python; the captured physical schema
has no unique constraint on `stock_lot.name`, so none is added. The source
declares a trigram index on that column, but `odoo/orm/registry.py` creates
declared trigram indexes only when trigram support is available
(`self.has_trigram`). The captured 43-addon profile has neither `pg_trgm` nor a
lot-name trigram index (only `plpgsql` is installed), which is consistent with
that condition; it is not proof that every Odoo profile physically lacks the
index. The separate 67-addon `packages/pkg-db/docs/odoo-reference-core.md` profile does have
`pg_trgm`, but no lot-name trigram index was observed or recorded there, so no
such claim is made. The rewrite does not create an extension or change
deployment permissions; the target's missing lot trigram index is a potential
profile-dependent performance difference, documented rather than silently
suppressed or forbidden elsewhere. Source btree indexes on location
company/parent/usage/parent-path and lot company/product are reproduced; the
join reverse index keeps source column order.

The header comment in migration `20261128350000_base_stock` incorrectly says
42 installed addons; it is an immutable prior migration and was not edited.
The recorded list has 43 addons, as stated here.

## Join naming

The source join table is named `res_partner_stock_lot_rel` but its columns are
semantic: `stock_lot_id` references `stock_lot(id)` and `res_partner_id`
references `res_partner(id)`, both `CASCADE`. Target fields `stockLotId` and
`resPartnerId` map mechanically to those columns and always reference their
named identities, with PK `(stock_lot_id, res_partner_id)`. This is recorded as
an intentional physical naming difference: the table prefix does not determine
FK direction.

## Deferred

Not mapped: `complete_name`/`parent_path` maintenance for locations and
packages, computed destination/hierarchy/package contents, warehouse routes,
picking types, MTO rules, reception/delivery step behavior, storage-category
capacity rules, package type capacity/route links, removal strategy,
replenishment and cyclic date computation, computed weights, lot dynamic
properties (`lot_properties`), related UOM, sequence generation, available and
reserved quantity calculations, inventory counting/completion, transfer
execution, valuation, authorization, import, and all other addon extensions.
Move, picking, and warehouse **storage** exists as mapped above; their
**behavior** does not, and none of these models is wholly unmapped. Legacy Odoo
IDs are not copied as generated target IDs; resolution must fail closed. This
is partial storage, not `stock` behavior or addon parity.

Migration `20261128350000_base_stock` is additive and preserves every prior
row, including semantic UTM links, sales-team data, mail activity, and
unresolved paper-format references. Migration
`20261128360000_base_stock_warehouse` adds two nullable location FKs, two new
tables, named constraints and source indexes without changing any existing row.
Evidence and rollback are covered in `tests/stock-upgrade.integration.ts` and
`tests/warehouse-upgrade.integration.ts`; direct API and catalog checks are in
`tests/stock.integration.ts` and `tests/warehouse.integration.ts`. Migration
`20261128370000_base_stock_package_quant` adds the package, package type, and
quant tables without changing any existing row. Evidence and rollback are in
`tests/package-quant-upgrade.integration.ts`; direct API, numeric round-trip,
duplicate/negative/NULL and catalog checks are in
`tests/package-quant.integration.ts`. Migration
`20261128380000_base_stock_movement` adds the movement tables in one additive
step without changing any existing row; evidence, catalog assertions,
asymmetric link directions, numeric round trips and rollback are in
`tests/stock-movement.integration.ts` and
`tests/stock-movement-upgrade.integration.ts`. The stock suite also runs
against a disposable database with `pg_trgm` and an unrelated trigram index;
the migrations neither require nor remove that extension.

## Modern rewrite (migration `20261128440000_modern_stock`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps are `timestamptz(6)`. CHECKs cover the closed selections `usage`, `reception_steps`, `delivery_steps`, `allow_new_product`, `package_use`, `move_type`, `create_backorder`, `reservation_method` and `procure_method`; `state`, `priority` and `StockPickingType.code` stay open. `StockPickingType.name` must be a JSON object. Quantities stay `numeric` and package dimensions stay `float8`. Two redundant indexes are dropped and 24 foreign-key indexes are added. No quant unique key is added (Odoo has none). Details: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-stock-migration-20261128440000_modern_stock).

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see [the Q4 port-stack entry](../../../docs/diff/schema-port-stack-s11-s24.md).
