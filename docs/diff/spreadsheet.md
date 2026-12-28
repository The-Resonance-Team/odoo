# Spreadsheet

## Scope

Odoo 20 `spreadsheet` (pinned ref `67611077d3ee`) provides spreadsheet mixin/controller/frontend integration.

## Ported (behavior)

- Pure helpers: column letter/index conversion, cell reference formatting, default sheet/constants.
- Pure formatting helpers: strftime time/date format mapping and date-to-spreadsheet-serial conversion.

## Unported / unknown

- Spreadsheet mixin ORM/attachment validation, currency/rate/locale model adapters, controller export logging, JSON extraction/validation over full Odoo field graph, and o_spreadsheet frontend assets/runtime.
- Datetime timezone-aware serial conversion (`datetime_to_spreadsheet_date_number`) and full `validate_data` graph logic remain unported; parity is **unknown** beyond ported pure helpers.
