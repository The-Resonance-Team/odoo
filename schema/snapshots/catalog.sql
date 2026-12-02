-- Ticket #5 reproducible catalog queries. Run with:
--   PGPASSWORD=<temp-db-password> psql -h localhost -p 5433 -U <user> \
--     -d odoo_schema_temp -F '|' -Atf schema/snapshots/catalog.sql \
--     > schema/snapshots/catalog.txt
-- Read-only queries only; the verified snapshot database is never modified.

\echo === server-and-database ===
SELECT version();
SELECT inet_server_port(), current_database(), current_user;
SELECT pg_encoding_to_char(encoding), datcollate, datctype, pg_size_pretty(pg_database_size(current_database()))
FROM pg_database WHERE datname = current_database();
SELECT current_setting('default_transaction_isolation'), current_setting('transaction_isolation');

\echo === object-counts ===
SELECT 'relkind_' || relkind::text, count(*) FROM pg_class
WHERE relnamespace = 'public'::regnamespace GROUP BY relkind ORDER BY 1;
SELECT 'table_type_' || table_type, count(*) FROM information_schema.tables
WHERE table_schema = 'public' GROUP BY 1 ORDER BY 1;
SELECT 'constraint_' || contype::text, count(*)
FROM pg_constraint c JOIN pg_class r ON r.oid = c.conrelid
WHERE r.relnamespace = 'public'::regnamespace GROUP BY 1 ORDER BY 1;
SELECT 'indexes_total', count(*) FROM pg_index i
JOIN pg_class r ON r.oid = i.indrelid WHERE r.relnamespace = 'public'::regnamespace;
SELECT 'indexes_partial', count(*) FROM pg_index i
JOIN pg_class r ON r.oid = i.indrelid
WHERE r.relnamespace = 'public'::regnamespace AND i.indpred IS NOT NULL;
SELECT 'indexes_expression', count(*) FROM pg_index i
JOIN pg_class r ON r.oid = i.indrelid
WHERE r.relnamespace = 'public'::regnamespace AND i.indexprs IS NOT NULL;
SELECT 'triggers_user', count(*) FROM pg_trigger t
JOIN pg_class r ON r.oid = t.tgrelid
WHERE r.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal;
SELECT 'triggers_internal', count(*) FROM pg_trigger t
JOIN pg_class r ON r.oid = t.tgrelid
WHERE r.relnamespace = 'public'::regnamespace AND t.tgisinternal;
SELECT 'functions_public', count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace;
SELECT 'matviews', count(*) FROM pg_matviews WHERE schemaname = 'public';
SELECT 'foreign_tables', count(*) FROM pg_foreign_table f
JOIN pg_class r ON r.oid = f.ftrelid WHERE r.relnamespace = 'public'::regnamespace;
SELECT 'policies', count(*) FROM pg_policy p
JOIN pg_class r ON r.oid = p.polrelid WHERE r.relnamespace = 'public'::regnamespace;
SELECT 'rls_enabled_tables', count(*) FROM pg_class
WHERE relnamespace = 'public'::regnamespace AND relrowsecurity;
SELECT 'extensions', string_agg(extname, ',' ORDER BY extname) FROM pg_extension;
SELECT 'publications', count(*) FROM pg_publication;
SELECT 'rules_noninternal', count(*) FROM pg_rewrite r
JOIN pg_class c ON c.oid = r.ev_class
WHERE c.relnamespace = 'public'::regnamespace AND r.rulename <> '_RETURN';

\echo === columns ===
SELECT 'columns_total', count(*) FROM information_schema.columns WHERE table_schema = 'public';
SELECT 'columns_nullable', count(*) FROM information_schema.columns
WHERE table_schema = 'public' AND is_nullable = 'YES';
SELECT 'columns_has_default', count(*) FROM information_schema.columns
WHERE table_schema = 'public' AND column_default IS NOT NULL;
SELECT 'columns_generated', count(*) FROM information_schema.columns
WHERE table_schema = 'public' AND is_generated = 'ALWAYS';
SELECT 'columns_collation_nondefault', count(*) FROM information_schema.columns
WHERE table_schema = 'public' AND collation_name IS NOT NULL AND collation_name <> 'default';
SELECT 'datatype_' || data_type, count(*) FROM information_schema.columns
WHERE table_schema = 'public' GROUP BY 1 ORDER BY 1;

\echo === inheritance-views-sequences ===
SELECT 'inherits_child', i.inhrelid::regclass::text, i.inhparent::regclass::text FROM pg_inherits i;
SELECT 'view', viewname FROM pg_views WHERE schemaname = 'public' ORDER BY 1;
SELECT 'sequence_total', count(*) FROM pg_class
WHERE relnamespace = 'public'::regnamespace AND relkind = 'S';
SELECT 'sequence_owned', count(*) FROM pg_depend d
JOIN pg_class s ON s.oid = d.objid AND s.relkind = 'S'
WHERE d.refclassid = 'pg_class'::regclass AND d.deptype = 'a'
  AND s.relnamespace = 'public'::regnamespace;
SELECT 'parent_rows_only', count(*) FROM ONLY ir_actions;
SELECT 'parent_rows_with_children', count(*) FROM ir_actions;

\echo === integrity-objects ===
SELECT 'partial_index', c.relname, pg_get_indexdef(i.indexrelid) FROM pg_index i
JOIN pg_class c ON c.oid = i.indexrelid
JOIN pg_class t ON t.oid = i.indrelid
WHERE t.relnamespace = 'public'::regnamespace AND i.indpred IS NOT NULL ORDER BY c.relname;
SELECT 'expression_index', c.relname, pg_get_indexdef(i.indexrelid) FROM pg_index i
JOIN pg_class c ON c.oid = i.indexrelid
JOIN pg_class t ON t.oid = i.indrelid
WHERE t.relnamespace = 'public'::regnamespace AND i.indexprs IS NOT NULL ORDER BY c.relname;
SELECT 'check_constraint', conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE contype = 'c' AND conrelid IN (SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace)
ORDER BY conname;

\echo === odoo-registry ===
SELECT 'modules_total', count(*) FROM ir_module_module;
SELECT 'modules_installed', count(*) FROM ir_module_module WHERE state = 'installed';
SELECT name, latest_version, state FROM ir_module_module WHERE state = 'installed' ORDER BY name;
SELECT 'models', count(*) FROM ir_model;
SELECT 'models_nontransient', count(*) FROM ir_model WHERE transient = 'f' AND abstract = 'f';
SELECT 'models_transient', count(*) FROM ir_model WHERE transient = 't';
SELECT 'models_abstract', count(*) FROM ir_model WHERE abstract = 't';
SELECT 'fields', count(*) FROM ir_model_fields;
SELECT 'manual_fields', count(*) FROM ir_model_fields WHERE state = 'manual';
SELECT 'x_fields', count(*) FROM ir_model_fields WHERE name LIKE 'x\_%';
SELECT 'ir_model_data', count(*) FROM ir_model_data;
SELECT 'custom_module_data', count(*) FROM ir_model_data d
LEFT JOIN ir_module_module m ON m.name = d.module AND m.state = 'installed' WHERE m.name IS NULL;
SELECT 'physical_tables_matching_models', count(*) FROM pg_tables t
WHERE t.schemaname = 'public' AND t.tablename IN
  (SELECT replace(model, '.', '_') FROM ir_model WHERE transient = 'f' AND abstract = 'f');
SELECT 'physical_tables_matching_transient', count(*) FROM pg_tables t
WHERE t.schemaname = 'public' AND t.tablename IN
  (SELECT replace(model, '.', '_') FROM ir_model WHERE transient = 't');
SELECT 'physical_tables_unmatched', count(*) FROM pg_tables t
WHERE t.schemaname = 'public' AND t.tablename NOT IN
  (SELECT replace(model, '.', '_') FROM ir_model);
