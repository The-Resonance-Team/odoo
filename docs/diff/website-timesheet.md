# Website timesheet

## Scope

Odoo 20 `website_timesheet` is the "Hide Portal Timesheet Information" addon.
It depends on `website` and `hr_timesheet` and auto-installs. Its entire Python
side is `models/account_analytic_line.py` (13 lines): one override of
`account.analytic.line._show_portal_timesheets`. The rest of the addon is the
manifest and translations; it has no views, controllers, data or tests of its
own.

The rewrite lives in `packages/addon-website-timesheet`: one root entry point,
`index.ts`, with `lib/portal-timesheets.ts` private. Tests import only the
root file. `.dependency-cruiser.cjs` places it in tier 5, above
`addon-hr-timesheet` (tier 4), its Odoo dependency.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_timesheet/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-timesheet` and unit-tested;
it does not mean the portal rendering, the ORM lookup or the field-default
wiring is ported.

## Method mapping

### `account.analytic.line` (`models/account_analytic_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_show_portal_timesheets` | `7-13` | `showPortalTimesheets` | **Ported**: `bool(entry and entry.show_in_portal)` for the resolved `hr_timesheet.portal_timesheets` record or an empty recordset. The `env.ref` lookup is the caller's (see `PORTAL_TIMESHEETS_XML_ID`). |
| `hr_timesheet.portal_timesheets` XML id | `12`; `addons/hr_timesheet/data/portal_entry_data.xml:3-12` | `PORTAL_TIMESHEETS_XML_ID` | **Ported** as the constant. The card's other fields (name, url, image, sequence, …) are portal data and stay out of scope. |
| `portal.entry.show_in_portal` | `addons/portal/models/portal_entry.py:16` | none (input of `showPortalTimesheets`) | **Out of scope**: field storage. Its value is passed in; the True default applies when the card is created. |

### `hr_timesheet` context

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.analytic.line._show_portal_timesheets` base | `addons/hr_timesheet/models/account_analytic_line.py:535-540` | none | **Out of scope here**: the always-true default this addon overrides; already recorded in [HR timesheet line](hr-timesheet-line.md). |
| `project.task.show_portal_timesheets` | `addons/hr_timesheet/models/project_task.py:63` | none (consumer) | **Out of scope**: the non-stored field whose default is the ported decision; field wiring is the ORM's. |
| Portal templates | `addons/hr_timesheet/views/project_task_portal_templates.xml:1-109`, `addons/hr_timesheet/views/project_task_sharing_views.xml:1-159` | none | **Out of scope**: QWeb rendering. |

### Addon metadata

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| manifest (`name`, `depends`, `auto_install`) | `__manifest__.py:1-12` | none | **Out of scope**: module metadata; the dependency order is recorded as the tier 5 placement. |
| translations | `i18n/*.po` (49 files) | none | **Out of scope**: the ported code produces no user-facing string. |

## Out of scope

- Portal/QWeb rendering and the sharing views that read `show_portal_timesheets`.
- The `env.ref` registry lookup and `portal.entry` storage (the prisma
  `PortalEntry` model documents the column).
- The `project.task` field-default wiring and any ORM writes.
- Translations and module metadata.

## Unknown

- No differential run against Odoo. Expected values come from the source
  expression.
- The pinned checkout has no `website_timesheet` tests; the cases mirror
  `bool(entry and entry.show_in_portal)`.
- The portal entry's `show_in_portal` column is nullable in storage and a NULL
  reads as false through the ORM. The port accepts `null` and returns false,
  but no Odoo test exercises that path.

## Intentional differences

- The resolved recordset is a plain object (`{ showInPortal }`) or `null`;
  Odoo's empty recordset maps to `null`.
- Field names are camelCase (`showInPortal`); the XML id keeps its dotted Odoo
  form.
