\pset pager off
\echo '=== INSTALLED ADDONS ==='
SELECT name, latest_version FROM ir_module_module WHERE state = 'installed' ORDER BY name;
\echo '=== REGISTRY FIELDS ==='
SELECT model, name, ttype, relation, store, required, readonly FROM ir_model_fields WHERE model IN ('utm.campaign','utm.medium','utm.source','utm.stage','utm.tag') ORDER BY model, name;
\echo '=== COLUMNS ==='
SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('utm_campaign','utm_medium','utm_source','utm_stage','utm_tag','utm_tag_rel') ORDER BY table_name, ordinal_position;
\echo '=== CONSTRAINTS ==='
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid IN ('utm_campaign'::regclass,'utm_medium'::regclass,'utm_source'::regclass,'utm_stage'::regclass,'utm_tag'::regclass,'utm_tag_rel'::regclass) ORDER BY 1, 2;
\echo '=== INDEXES ==='
SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('utm_campaign','utm_medium','utm_source','utm_stage','utm_tag','utm_tag_rel') ORDER BY tablename, indexname;
\echo '=== FOREIGN KEYS ==='
SELECT tc.table_name, kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name, rc.delete_rule FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu USING (constraint_catalog, constraint_schema, constraint_name, table_name) JOIN information_schema.constraint_column_usage ccu USING (constraint_catalog, constraint_schema, constraint_name) JOIN information_schema.referential_constraints rc USING (constraint_catalog, constraint_schema, constraint_name) WHERE tc.constraint_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY' AND tc.table_name IN ('utm_campaign','utm_medium','utm_source','utm_stage','utm_tag','utm_tag_rel') ORDER BY tc.table_name, kcu.column_name;
\echo '=== RES_USERS SALE_TEAM_ID FK (physical) ==='
SELECT conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid = 'res_users'::regclass AND contype = 'f' AND pg_get_constraintdef(oid) LIKE '%sale_team_id%';
\echo '=== COUNTS ==='
SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';
SELECT count(*) FROM information_schema.columns c JOIN information_schema.tables t USING (table_catalog, table_schema, table_name) WHERE c.table_schema='public' AND t.table_type='BASE TABLE';
