# Project account bridge

## Scope

Odoo 20 `project_account` adds the account side of project profitability. In
the pinned checkout its `models/` directory holds one 18-line file, an
extension of `project.project` with the analytic items action.

This slice adds `packages/addon-project-account`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, tier 4). Odoo's addon depends
on `account` and `project`; the ported action helper takes the base action as
an opaque input and the analytic line model lives in `addon-analytic`, so no
`addon-account` type is imported. Tests import the package through its root
entry only.

Out of scope: views (`views/project_project_views.xml`,
`views/project_task_views.xml`, `views/project_sharing_project_task_views.xml`),
i18n, the manifest, the `_for_xml_id` action lookup, parsing the stored context
string and opening the action, plus every ORM/DML operation.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_account/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-project-account` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

### `project.project` (`project_project.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_open_analytic_items` | `9-18` | `buildAnalyticItemsAction` | **Ported** for the pure action values: the `account_id` domain (`:11`) and the merged context with `create` from `from_embedded_action` and `default_account_id` (`:13-17`). The action lookup (`:10`), the `literal_eval` of the context string (`:12`) and opening the action are the caller's. Evidence: `tests/analytic-items-action.test.ts`, 7 tests. |

The base action `analytic.account_analytic_line_action_entries` is defined in
`analytic/views/analytic_line_views.xml:145` and its context is set by
`account/views/account_analytic_line_views.xml:88-96`; the embedded actions of
`project_account/views/project_project_views.xml:32,43` pass
`{"from_embedded_action": true}`.

## Unknown

- Odoo test coverage: `project_account` ships no `tests/` directory at the pin.
  No Odoo test exercises `action_open_analytic_items` or the returned action;
  the evidence is the source and the action/view definitions above.
- `literal_eval` accepts arbitrary Python literals. The port takes the context
  already parsed as a record, so a non-JSON Python literal (for example a
  tuple) is the caller's parsing concern, not this package's.
- The client-side effect of the action (`create` flag, default analytic
  account) is outside the pure port.

## Intentional differences

- The context is an already-parsed object; Odoo parses the action's string
  field with `literal_eval`.
- Odoo mutates the action dict in place; the port returns a new object and
  leaves the input untouched.
- `self.account_id.id` on an empty many2one is `False`; the port takes
  `bigint | null` and emits `false` in both the domain and the context.
- Odoo's domain triples become `DomainLeaf` objects
  (`{ field, operator, value }`) from `@odoo/addon-project`.
- Ids are `bigint`.

Evidence: `odoo-old/addons/project_account/models/`,
`odoo-old/addons/project_account/views/`,
`odoo-old/addons/analytic/views/analytic_line_views.xml`,
`odoo-old/addons/account/views/account_analytic_line_views.xml` and the tests
under `packages/addon-project-account/tests/`.