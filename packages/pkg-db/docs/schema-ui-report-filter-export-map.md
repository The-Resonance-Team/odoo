# UI, report-paper-format, filter, and export schema coverage

This slice adds source-backed storage for 11 base physical tables. View XML,
domains, contexts, sort expressions, and menu action references remain inert.
The schema does not implement OWL/QWeb rendering, view inheritance, RPC, menu
visibility, authorization, filter evaluation, export generation, or report
layout behavior.

| Odoo model or relation     | Rewrite model       | Mapped fields                                                                                                                                                                                                      | Deferred                                                                                                         |
| -------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `ir.ui.view`               | `View`              | Name, model/key/type, priority, JSONB architecture, file/update/previous architecture fields, self-parent, mode, technical usage, notes, active flag, timestamps, source checks.                                   | Translation, XML validation, inheritance/extension application, computed model/XML IDs, warning info, rendering. |
| `ir.ui.view.custom`        | `ViewCustom`        | Required view/user links and inert custom architecture.                                                                                                                                                            | User customization selection and application.                                                                    |
| `ir_ui_view_group_rel`     | `ViewRole`          | Canonical view and role membership.                                                                                                                                                                                | Authorization.                                                                                                   |
| `ir.ui.menu`               | `Menu`              | Translated name, active/sequence, restricted self-parent, parent path, web icon, raw action reference, timestamps.                                                                                                 | Complete-name computation, icon bytes, action resolution, visibility, hierarchy maintenance.                     |
| `ir_ui_menu_group_rel`     | `MenuRole`          | Canonical menu and role membership.                                                                                                                                                                                | Authorization.                                                                                                   |
| `report.paperformat`       | `ReportPaperFormat` | Name/default, format/orientation, margins, page size, header/spacing, shrinking, DPI, CSS margins, timestamps.                                                                                                     | ORM format-versus-page validation, computed print size, report rendering.                                        |
| `ir.filters`               | `SavedFilter`       | Name, inert domain/context/sort, model selection string, default/active flags, optional canonical action and embedded-action links, BigInt embedded parent record ID, timestamps, sort/embedded-parent SQL checks. | Domain/context evaluation, sharing behavior, filter application, parent-record resolution.                       |
| `ir_filters_res_users_rel` | `SavedFilterUser`   | Canonical filter and user membership.                                                                                                                                                                              | Sharing and authorization.                                                                                       |
| `ir.exports`               | `ExportTemplate`    | Optional name/resource, timestamps, lines and languages.                                                                                                                                                           | Field-path resolution and file generation.                                                                       |
| `ir.exports.line`          | `ExportLine`        | Optional parent export, sequence, field name, timestamps.                                                                                                                                                          | Export execution.                                                                                                |
| `ir_exports_res_lang_rel`  | `ExportLanguage`    | Canonical export and language membership.                                                                                                                                                                          | Translated-column generation.                                                                                    |

## Action/view/report references

Migration `20261128260000_base_ui_report_filter_export` adds nullable
`ActionWindow.viewId`, `ActionWindow.searchViewId`, and
`ActionWindowView.viewId` references. Their foreign keys use `ON DELETE SET NULL`,
matching the captured Odoo schema. Existing action/window rows are preserved;
the new columns start as SQL NULL.

`ActionReport.paperformatId` now references `ReportPaperFormat.id` with
`ON DELETE SET NULL`. Migration `20261128260000_base_ui_report_filter_export`
locks `ActionReport`, copies every pre-existing non-null value to the explicit
`unresolvedPaperformatId` BigInt column, and sets the canonical foreign key to
NULL. SQL NULL remains SQL NULL, values above JavaScript's safe integer are
preserved exactly, and no `ReportPaperFormat` row is invented from a numeric
coincidence. A check prevents a row from holding both resolved and unresolved
references.

Unresolved values remain visible for later deliberate resolution. Before report
execution or import can use such a row, an importer/resolver must create or find
the canonical target paper format, prove the legacy-to-target mapping, set
`paperformatId`, and clear `unresolvedPaperformatId` in one transaction. Runtime
report code must fail closed while the unresolved column is non-null.

`Menu.actionReference` preserves Odoo's raw Reference text, including the model
variant. It is intentionally not a Prisma relation. A future importer must parse
only supported action models, resolve `(source model, legacy ID)` to the canonical
`Action`, and fail closed on unknown or ambiguous references.

## Source-supported differences and limits

- Odoo's `ir.ui.view.key` uses a partial btree index that excludes NULL. The
  rewrite matches that shape with `where: raw("key IS NOT NULL")`; the Prisma
  generator already enables `partialIndexes`. This is not a uniqueness rule.
- `SavedFilter` embedded-action links, the BigInt parent record ID, the
  embedded-parent cross-field check, and source-shaped composite/partial indexes
  are mapped in `packages/pkg-db/docs/schema-embedded-actions-defaults-map.md`. Parent-record
  resolution and filter behavior remain unimplemented.
- `Menu.web_icon_data` is computed/attachment-backed and is not a stored snapshot
  column; it remains unimplemented.
- `report.paperformat` enforces its format-versus-custom-page rule in Python, not
  in the captured SQL schema. The rewrite does not invent a SQL constraint.
- Stored architectures, domains, contexts, and references grant no access and
  execute no code.

## Evidence and tests

Sources: `odoo-old/odoo/addons/base/models/ir_ui_view.py`,
`ir_ui_menu.py`, `report_paperformat.py`, `ir_filters.py`, and `ir_exports.py`.
The existing PostgreSQL 17 snapshot supplies physical nullability, foreign keys,
and check constraints. Tests use disposable PostgreSQL 19 only.

- `tests/views.integration.ts` verifies view hierarchy, roles, customizations,
  action view links, and paper-format set-null deletion.
- `tests/menus-filters-exports.integration.ts` verifies menu hierarchy/roles, raw
  action references, saved-filter action/user relations, and export cascades.
- `tests/ui-metadata-upgrade.integration.ts` applies real migration history,
  preserves populated action rows, checks new nullable links, the partial key
  index, source checks, and catalog-confirmed rollback of a genuinely failed
  transaction.
- `tests/paperformat-upgrade.integration.ts` verifies NULL and non-null legacy
  IDs (including values above `Number.MAX_SAFE_INTEGER`), no false target
  resolution, canonical FK/check enforcement, set-null deletion, row preservation,
  and the two-client write-lock race.

## Modern rewrite (migration `20261128410000_modern_ui_actions`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps (including `CronJob.next_call`/`last_call` and `CronTrigger.call_at`) are `timestamptz(6)`. Closed selections have CHECKs; translated JSON columns must be objects or NULL; `ActionWindowView_action_id_idx` is dropped and `SavedFilter.action_id` and `ViewCustom.view_id` are indexed. Details, evidence and status: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions).
