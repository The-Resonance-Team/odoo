\pset pager off
\echo '=== INSTALLED ADDONS ==='
SELECT name FROM ir_module_module WHERE state = 'installed' ORDER BY name;
\echo '=== COLUMNS ==='
SELECT table_name, column_name, data_type, numeric_precision, numeric_scale, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('stock_package','stock_package_type','stock_quant') ORDER BY table_name, ordinal_position;
\echo '=== CONSTRAINTS ==='
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid IN ('stock_package'::regclass,'stock_package_type'::regclass,'stock_quant'::regclass) ORDER BY 1, 2;
\echo '=== INDEXES ==='
SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('stock_package','stock_package_type','stock_quant') ORDER BY tablename, indexname;
\echo '=== FOREIGN KEYS ==='
SELECT tc.table_name, kcu.column_name, ccu.table_name AS foreign_table_name, rc.delete_rule FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu USING (constraint_catalog, constraint_schema, constraint_name, table_name) JOIN information_schema.constraint_column_usage ccu USING (constraint_catalog, constraint_schema, constraint_name) JOIN information_schema.referential_constraints rc USING (constraint_catalog, constraint_schema, constraint_name) WHERE tc.constraint_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY' AND tc.table_name IN ('stock_package','stock_package_type','stock_quant') ORDER BY tc.table_name, kcu.column_name;
