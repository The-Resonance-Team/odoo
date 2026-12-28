# Spreadsheet dashboard

## Scope

Odoo 20 `spreadsheet_dashboard` (pinned ref `67611077d3ee`), depends on `spreadsheet`.

## Observed behavior (source)

- Models: dashboard/group/share/favorite filters. Dashboard stores spreadsheet snapshot/sample path, publication/company/group access, favorites, main data models.
- Key methods: `_compute_is_favorite`, `action_toggle_favorite` (sudo link/unlink current user), `_get_serialized_readonly_dashboard` (snapshot + user locale + default currency + translation namespace), `_get_sample_dashboard` (file_open JSON), `_dashboard_is_empty` (search_count on main data models with access fallback), `action_open_dashboard` client action.

## Decision

No fake TS package. Behavior is ORM/file/ACL/spreadsheet-mixin/runtime coupled (bus/web assets/controllers/views). Record as **not ported**; requires spreadsheet runtime + ORM + dashboard UI integration in `apps/web`/`apps/api`.

## Status

Unported. Parity unknown.
