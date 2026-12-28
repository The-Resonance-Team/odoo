# Spreadsheet dashboard child addons

## Scope

Odoo 20 spreadsheet dashboard data addons inspected: `spreadsheet_dashboard_sale`, `spreadsheet_dashboard_account`, `spreadsheet_dashboard_stock_account` (and the remaining `spreadsheet_dashboard_*` addons in the 89-missing list follow the same pattern).

## Observed behavior (source)

- Primarily data files: `data/dashboards.xml` + `data/files/*_dashboard.json` / sample JSON.
- No Python business logic/models/controllers found in inspected addons (only manifests/data/i18n).

## Decision

No fake TS packages. These are dashboard content/configuration assets tied to Odoo spreadsheet dashboard + source business models. Port only when corresponding spreadsheet/dashboard runtime and source-domain data/services exist.

## Status

Unported (data/config only). Parity unknown.
