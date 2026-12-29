# Spreadsheet

## Scope

Odoo 20 `spreadsheet` (pinned ref `67611077d3ee`) provides spreadsheet mixin/controller/frontend integration.

## Ported (behavior)

- Pure helpers: column letter/index conversion, cell reference formatting, default sheet/constants.
- Pure formatting helpers: strftime time/date format mapping and date-to-spreadsheet-serial conversion.
- Pure `validate_data` extractors (no ORM/env): markdown link URL extraction, `odoo://view/` link/view extraction, `remove_aggregator`, domain field-name extraction, pivot/list/chart field extraction, global filter field extraction, `fields_in_spreadsheet` aggregation, and menu xml-id extraction (`chartOdooMenusReferences` + `odoo://ir_menu_xml_id/` links).

## Unported / unknown

- Spreadsheet mixin ORM/attachment validation, currency/rate/locale model adapters, controller export logging, JSON extraction/validation over full Odoo field graph/model existence, and o_spreadsheet frontend assets/runtime.
- Datetime timezone-aware serial conversion (`datetime_to_spreadsheet_date_number`) remains unported.
- `domain_fields` handles array domains and JSON/stringified domains; Python-AST string-domain parsing (Odoo `get_domain_value_names`) is not fully ported, so complex Python-expression string domains are **unknown/partial** (best-effort leaf extraction only).
- Menu xml-id extraction scans all markdown links for `odoo://ir_menu_xml_id/` (defensive); Odoo's `links_urls` filters to `odoo://view/` only, making its cell-link xml-id branch effectively dead in the reference. Behavior difference is intentional/low-risk.
