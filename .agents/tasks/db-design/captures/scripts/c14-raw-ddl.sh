#!/usr/bin/env bash
# C14: static raw-DDL sites. Prints "pattern<TAB>count" and writes site list (file:line only, no code).
O=${ODOO_OLD:-/home/xiro/workspace/odoo-rewrite/odoo-old}
cd "$O"
out=${1:-/dev/stdout}
pats=(
 'cr\.execute\(.*(CREATE|ALTER|DROP)'
 'execute\(.*(CREATE|ALTER|DROP) '
 'tools\.create_index|create_index\('
 'drop_view_if_exists'
 'create_unique_index'
 'create_column|add_constraint|drop_constraint|drop_index'
 'CREATE (OR REPLACE )?(MATERIALIZED )?VIEW'
 'CREATE (UNIQUE )?INDEX'
 'CREATE (EXTENSION|TRIGGER|FUNCTION|SEQUENCE)'
 'ALTER TABLE'
)
for p in "${pats[@]}"; do
  n=$(grep -rEn "$p" addons odoo --include=*.py | grep -v '/tests/' | wc -l)
  printf '%s\t%s\n' "$p" "$n"
done
