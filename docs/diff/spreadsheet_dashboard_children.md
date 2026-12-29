# Spreadsheet dashboard child addons

## Scope

Odoo 20 spreadsheet dashboard data/config addons (pinned ref `67611077d3ee`), children of `spreadsheet_dashboard`:

- `spreadsheet_dashboard_account`
- `spreadsheet_dashboard_event_sale`
- `spreadsheet_dashboard_hr_expense`
- `spreadsheet_dashboard_hr_timesheet`
- `spreadsheet_dashboard_im_livechat`
- `spreadsheet_dashboard_pos_hr`
- `spreadsheet_dashboard_pos_restaurant`
- `spreadsheet_dashboard_sale`
- `spreadsheet_dashboard_sale_timesheet`
- `spreadsheet_dashboard_stock_account`
- `spreadsheet_dashboard_website_sale`
- `spreadsheet_dashboard_website_sale_slides`

## Observed behavior (source)

- Each inspected addon contains manifest/data/i18n (dashboard XML + JSON dashboard/sample files); no Python business logic/models/controllers observed in sampled addons.
- They provide dashboard content bound to source-domain models and the spreadsheet dashboard runtime.

## Decision (Q6)

No fake TS packages. Porting requires corresponding domain/runtime parity (spreadsheet dashboard UI, ORM data sources, model permissions/data). Record as data/config addons pending runtime/domain parity.

## Status

Unported (data/config only). Per-addon parity unknown.
