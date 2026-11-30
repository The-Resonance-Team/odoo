-- Modern stock (slice 6): locations, lots, warehouses, storage categories, packages, quants,
-- picking types, pickings, moves and move lines. Non-destructive: no data column is dropped.
-- Quantity columns stay numeric and package dimensions stay float8. See docs/DIFF.md
-- "Modern schema rewrite: stock" for each deviation.

-- 1. Preflights (fail loudly on rows the new constraints would reject).
DO $json_preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "StockPickingType" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "StockPickingType".name holds a translated value that is not a JSON object';
  END IF;
END
$json_preflight$;

DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "StockLocation" WHERE usage IS NOT NULL AND usage NOT IN ('supplier', 'view', 'internal', 'customer', 'inventory', 'production', 'transit')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockLocation".usage holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockWarehouse" WHERE reception_steps IS NOT NULL AND reception_steps NOT IN ('one_step', 'two_steps', 'three_steps')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockWarehouse".reception_steps holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockWarehouse" WHERE delivery_steps IS NOT NULL AND delivery_steps NOT IN ('ship_only', 'pick_ship', 'pick_pack_ship')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockWarehouse".delivery_steps holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockStorageCategory" WHERE allow_new_product IS NOT NULL AND allow_new_product NOT IN ('empty', 'same', 'mixed')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockStorageCategory".allow_new_product holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockPackageType" WHERE package_use IS NOT NULL AND package_use NOT IN ('disposable', 'reusable')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockPackageType".package_use holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockPickingType" WHERE move_type IS NOT NULL AND move_type NOT IN ('direct', 'one')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockPickingType".move_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockPickingType" WHERE create_backorder IS NOT NULL AND create_backorder NOT IN ('ask', 'always', 'never')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockPickingType".create_backorder holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockPickingType" WHERE reservation_method IS NOT NULL AND reservation_method NOT IN ('at_confirm', 'manual', 'by_date')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockPickingType".reservation_method holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockPicking" WHERE move_type IS NOT NULL AND move_type NOT IN ('direct', 'one')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockPicking".move_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "StockMove" WHERE procure_method IS NOT NULL AND procure_method NOT IN ('make_to_stock', 'make_to_order')) THEN
    RAISE EXCEPTION 'modern schema preflight: "StockMove".procure_method holds values outside its closed selection';
  END IF;
END
$preflight$;

-- 2. Identity: id columns become GENERATED ALWAYS AS IDENTITY.
-- The counter restarts after the highest id ever handed out (table max or old sequence position).
DO $identity$
DECLARE
  t text;
  seq text;
  max_id bigint;
  seq_next bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'StockLocation',
    'StockLot',
    'StockWarehouse',
    'StockStorageCategory',
    'StockPackageType',
    'StockPackage',
    'StockQuant',
    'StockPickingType',
    'StockPicking',
    'StockMove',
    'StockMoveLine'
  ] LOOP
    EXECUTE format('LOCK TABLE %I IN ACCESS EXCLUSIVE MODE', t);
    seq := pg_get_serial_sequence(format('%I', t), 'id');
    IF seq IS NULL THEN
      RAISE EXCEPTION 'modern schema: %.id has no owned sequence', t;
    END IF;
    EXECUTE format('SELECT COALESCE(MAX(id), 0) + 1 FROM %I', t) INTO max_id;
    EXECUTE format('SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM %s', seq) INTO seq_next;
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id DROP DEFAULT', t);
    EXECUTE format('DROP SEQUENCE %s', seq);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (START WITH %s)', t, GREATEST(max_id, seq_next));
  END LOOP;
END
$identity$;

-- 3. Timestamps: Odoo stores naive UTC, so existing values are read as UTC.
ALTER TABLE "StockLocation"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockLot"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockWarehouse"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockStorageCategory"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockPackageType"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockPackage"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockQuant"
  ALTER COLUMN in_date TYPE timestamptz(6) USING in_date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockPickingType"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockPicking"
  ALTER COLUMN scheduled_date TYPE timestamptz(6) USING scheduled_date AT TIME ZONE 'UTC',
  ALTER COLUMN date_deadline TYPE timestamptz(6) USING date_deadline AT TIME ZONE 'UTC',
  ALTER COLUMN date_done TYPE timestamptz(6) USING date_done AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockMove"
  ALTER COLUMN date TYPE timestamptz(6) USING date AT TIME ZONE 'UTC',
  ALTER COLUMN date_deadline TYPE timestamptz(6) USING date_deadline AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "StockMoveLine"
  ALTER COLUMN date TYPE timestamptz(6) USING date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';

-- 4. Closed selections (no selection_add in odoo-old/addons): CHECK added NOT VALID, then validated.
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_usage_check" CHECK (usage IN ('supplier', 'view', 'internal', 'customer', 'inventory', 'production', 'transit')) NOT VALID;
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_reception_steps_check" CHECK (reception_steps IN ('one_step', 'two_steps', 'three_steps')) NOT VALID;
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_delivery_steps_check" CHECK (delivery_steps IN ('ship_only', 'pick_ship', 'pick_pack_ship')) NOT VALID;
ALTER TABLE "StockStorageCategory" ADD CONSTRAINT "StockStorageCategory_allow_new_product_check" CHECK (allow_new_product IN ('empty', 'same', 'mixed')) NOT VALID;
ALTER TABLE "StockPackageType" ADD CONSTRAINT "StockPackageType_package_use_check" CHECK (package_use IN ('disposable', 'reusable')) NOT VALID;
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_move_type_check" CHECK (move_type IN ('direct', 'one')) NOT VALID;
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_create_backorder_check" CHECK (create_backorder IN ('ask', 'always', 'never')) NOT VALID;
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_reservation_method_check" CHECK (reservation_method IN ('at_confirm', 'manual', 'by_date')) NOT VALID;
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_move_type_check" CHECK (move_type IN ('direct', 'one')) NOT VALID;
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_procure_method_check" CHECK (procure_method IN ('make_to_stock', 'make_to_order')) NOT VALID;
ALTER TABLE "StockLocation" VALIDATE CONSTRAINT "StockLocation_usage_check";
ALTER TABLE "StockWarehouse" VALIDATE CONSTRAINT "StockWarehouse_reception_steps_check";
ALTER TABLE "StockWarehouse" VALIDATE CONSTRAINT "StockWarehouse_delivery_steps_check";
ALTER TABLE "StockStorageCategory" VALIDATE CONSTRAINT "StockStorageCategory_allow_new_product_check";
ALTER TABLE "StockPackageType" VALIDATE CONSTRAINT "StockPackageType_package_use_check";
ALTER TABLE "StockPickingType" VALIDATE CONSTRAINT "StockPickingType_move_type_check";
ALTER TABLE "StockPickingType" VALIDATE CONSTRAINT "StockPickingType_create_backorder_check";
ALTER TABLE "StockPickingType" VALIDATE CONSTRAINT "StockPickingType_reservation_method_check";
ALTER TABLE "StockPicking" VALIDATE CONSTRAINT "StockPicking_move_type_check";
ALTER TABLE "StockMove" VALIDATE CONSTRAINT "StockMove_procure_method_check";

-- 5. Indexes.
CREATE INDEX "StockLocation_warehouse_id_idx" ON "StockLocation"(warehouse_id);
CREATE INDEX "StockLot_location_id_idx" ON "StockLot"(location_id);
CREATE INDEX "StockWarehouse_company_id_idx" ON "StockWarehouse"(company_id);
CREATE INDEX "StockWarehouse_partner_id_idx" ON "StockWarehouse"(partner_id);
CREATE INDEX "StockWarehouse_lot_stock_id_idx" ON "StockWarehouse"(lot_stock_id);
CREATE INDEX "StockWarehouse_wh_input_stock_loc_id_idx" ON "StockWarehouse"(wh_input_stock_loc_id);
CREATE INDEX "StockWarehouse_wh_qc_stock_loc_id_idx" ON "StockWarehouse"(wh_qc_stock_loc_id);
CREATE INDEX "StockWarehouse_wh_output_stock_loc_id_idx" ON "StockWarehouse"(wh_output_stock_loc_id);
CREATE INDEX "StockWarehouse_wh_pack_stock_loc_id_idx" ON "StockWarehouse"(wh_pack_stock_loc_id);
CREATE INDEX "StockStorageCategory_company_id_idx" ON "StockStorageCategory"(company_id);
CREATE INDEX "StockPackageType_sequence_id_idx" ON "StockPackageType"(sequence_id);
CREATE INDEX "StockQuant_user_id_idx" ON "StockQuant"(user_id);
CREATE INDEX "StockPickingType_default_location_src_id_idx" ON "StockPickingType"(default_location_src_id);
CREATE INDEX "StockPickingType_default_location_dest_id_idx" ON "StockPickingType"(default_location_dest_id);
CREATE INDEX "StockPickingType_allocated_location_id_idx" ON "StockPickingType"(allocated_location_id);
CREATE INDEX "StockPickingType_warehouse_id_idx" ON "StockPickingType"(warehouse_id);
CREATE INDEX "StockPickingType_sequence_id_idx" ON "StockPickingType"(sequence_id);
CREATE INDEX "StockPicking_location_id_idx" ON "StockPicking"(location_id);
CREATE INDEX "StockPicking_location_dest_id_idx" ON "StockPicking"(location_dest_id);
CREATE INDEX "StockPicking_user_id_idx" ON "StockPicking"(user_id);
CREATE INDEX "StockMove_uom_id_idx" ON "StockMove"(uom_id);
CREATE INDEX "StockMove_warehouse_id_idx" ON "StockMove"(warehouse_id);
CREATE INDEX "StockMoveLine_uom_id_idx" ON "StockMoveLine"(uom_id);
CREATE INDEX "StockMoveLine_package_id_idx" ON "StockMoveLine"(package_id);
DROP INDEX "stock_location__parent_path_index";
DROP INDEX "stock_move__product_id_index";

-- 6. Translated columns: Odoo always stores a language dictionary (jsonb object) or NULL.
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "StockPickingType" VALIDATE CONSTRAINT "StockPickingType_name_object_check";
