\pset pager off
\echo '=== INSTALLED ADDONS ==='
SELECT name, latest_version FROM ir_module_module WHERE state = 'installed' ORDER BY name;
\echo '=== REGISTRY FIELDS ==='
SELECT model, name, ttype, relation, store, required, readonly FROM ir_model_fields WHERE (model IN ('stock.location','stock.lot') AND name IN ('name','complete_name','active','usage','location_id','parent_path','company_id','barcode','cyclic_inventory_frequency','last_inventory_date','ref','product_id','note','partner_ids','storage_category_id','removal_strategy_id','uom_id')) ORDER BY model, name;
\echo '=== COLUMNS ==='
SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('stock_location','stock_lot','res_partner_stock_lot_rel') ORDER BY table_name, ordinal_position;
\echo '=== CONSTRAINTS ==='
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid IN ('stock_location'::regclass,'stock_lot'::regclass,'res_partner_stock_lot_rel'::regclass) ORDER BY 1, 2;
\echo '=== INDEXES ==='
SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('stock_location','stock_lot','res_partner_stock_lot_rel') ORDER BY tablename, indexname;
\echo '=== FOREIGN KEYS ==='
SELECT tc.table_name, kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name, rc.delete_rule FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu USING (constraint_catalog, constraint_schema, constraint_name, table_name) JOIN information_schema.constraint_column_usage ccu USING (constraint_catalog, constraint_schema, constraint_name) JOIN information_schema.referential_constraints rc USING (constraint_catalog, constraint_schema, constraint_name) WHERE tc.constraint_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY' AND tc.table_name IN ('stock_location','stock_lot','res_partner_stock_lot_rel') ORDER BY tc.table_name, kcu.column_name;
\echo '=== EXTENSIONS ==='
SELECT extname FROM pg_extension ORDER BY extname;
\echo '=== COUNTS ==='
SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';
SELECT count(*) FROM information_schema.columns c JOIN information_schema.tables t USING (table_catalog, table_schema, table_name) WHERE c.table_schema='public' AND t.table_type='BASE TABLE';
