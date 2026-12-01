-- C1
select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1;
-- C2
select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema='public' order by 1, ordinal_position;
-- C3 (names only are committed)
select viewname from pg_views where schemaname='public' order by 1;
select matviewname from pg_matviews;
