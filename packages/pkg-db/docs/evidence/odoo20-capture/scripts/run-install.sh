#!/usr/bin/env bash
# Disposable install of the production addon set. Usage: run-install.sh <addon-list-file>
set -euo pipefail
PGPW=$(head -c 12 /dev/urandom | od -An -tx1 | tr -d " \n")  # random per run, never stored
HERE=$(cd "$(dirname "$0")/.." && pwd)
ODOO_OLD=${ODOO_OLD:-/home/xiro/workspace/odoo-rewrite/odoo-old}
LIST=${1:-$HERE/addons-production.txt}
cleanup() { docker rm -f -v odoo-capture-pg odoo-capture-odoo >/dev/null 2>&1 || true; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
docker network create odoo-capture-net >/dev/null 2>&1 || true
docker run -d --name odoo-capture-pg --network odoo-capture-net \
  -e POSTGRES_USER=odoo -e POSTGRES_PASSWORD="$PGPW" -e POSTGRES_DB=postgres \
  postgres:19 >/dev/null
until docker exec odoo-capture-pg pg_isready -U odoo >/dev/null 2>&1; do sleep 1; done
sleep 3
docker run --rm --name odoo-capture-odoo --network odoo-capture-net \
  -v "$ODOO_OLD":/odoo:ro -e PYTHONDONTWRITEBYTECODE=1 \
  odoo-capture:tmp python /odoo/odoo-bin \
  --db_host=odoo-capture-pg --db_user=odoo --db_password="$PGPW" \
  -d full --without-demo=all --data-dir=/tmp/odoo-data --stop-after-init \
  --log-level=info -i "$(paste -sd, "$LIST")"
