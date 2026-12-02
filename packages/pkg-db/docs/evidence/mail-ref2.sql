\pset pager off
\echo '=== INSTALLED ADDONS ==='
SELECT name, latest_version FROM ir_module_module WHERE state = 'installed' ORDER BY name;
\echo '=== REGISTRY FIELDS ==='
SELECT model, name, ttype, relation, store, required, readonly FROM ir_model_fields WHERE model IN ('mail.notification','mail.activity','mail.activity.type','res.role') ORDER BY model, name;
\echo '=== COLUMNS ==='
SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('mail_notification','mail_activity','mail_activity_type','res_role','res_role_res_users_rel','activity_attachment_rel','mail_activity_rel','mail_activity_type_mail_template_rel') ORDER BY table_name, ordinal_position;
\echo '=== CONSTRAINTS ==='
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid IN ('mail_notification'::regclass,'mail_activity'::regclass,'mail_activity_type'::regclass,'res_role'::regclass,'res_role_res_users_rel'::regclass,'activity_attachment_rel'::regclass,'mail_activity_rel'::regclass,'mail_activity_type_mail_template_rel'::regclass) ORDER BY 1, 2;
\echo '=== INDEXES ==='
SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('mail_notification','mail_activity','mail_activity_type','res_role','res_role_res_users_rel','activity_attachment_rel','mail_activity_rel','mail_activity_type_mail_template_rel') ORDER BY tablename, indexname;
\echo '=== FOREIGN KEYS ==='
SELECT tc.table_name, kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name, rc.delete_rule FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu USING (constraint_catalog, constraint_schema, constraint_name, table_name) JOIN information_schema.constraint_column_usage ccu USING (constraint_catalog, constraint_schema, constraint_name) JOIN information_schema.referential_constraints rc USING (constraint_catalog, constraint_schema, constraint_name) WHERE tc.constraint_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY' AND tc.table_name IN ('mail_notification','mail_activity','mail_activity_type','res_role','res_role_res_users_rel','activity_attachment_rel','mail_activity_rel','mail_activity_type_mail_template_rel') ORDER BY tc.table_name, kcu.column_name;
\echo '=== COUNTS ==='
SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';
SELECT count(*) FROM information_schema.columns c JOIN information_schema.tables t USING (table_catalog, table_schema, table_name) WHERE c.table_schema='public' AND t.table_type='BASE TABLE';
