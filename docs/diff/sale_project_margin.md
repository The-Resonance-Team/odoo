# sale_project_margin

Pure `sale_project_margin` behavior lives in
`packages/addon-sale-project-margin/lib/` and is exported from
`@odoo/addon-sale-project-margin`. The ORM line fetch, the views, the report,
the menu and the embedded action wiring are not ported. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/sale_project_margin/models/project_project.py` (30 lines): the two
computed fields on `project.project` and `action_estimated_margin`. The
manifest, views (`views/project_task_views.xml`, `views/project_menus.xml`),
report (`report/sale_report_views.xml`) and i18n are out of scope.

Odoo depends on `sale_margin` and `sale_project` (`__manifest__.py`). No
`addon-sale-margin` or `addon-sale-project` workspace package exists in this
repo; the port is pure arithmetic and does not import them. The
`_fetch_sale_order_items` call is a `sale_project` ORM method and is the
caller's responsibility.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `estimated_cost` / `estimated_cost_ratio` fields | `project.project.estimated_cost` (Monetary) and `estimated_cost_ratio` (Float), computed, not stored (`project_project.py:7-8`) | `ProjectEstimatedCostValues` | Ported as values; storage/ORM field wiring is out of scope. Evidence: `tests/estimated-cost.test.ts`. |
| Estimated cost compute | `_compute_estimated_cost` (:10-15): fetch open-task sale order lines, `total_sold = sum(price_subtotal)`, `estimated_cost = sum(purchase_price * product_uom_qty)`, `estimated_cost_ratio = 100 * (estimated_cost / total_sold) if total_sold else 0.0` | `computeEstimatedCost` + `OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN` | Ported. The fetch (`project._fetch_sale_order_items({'project.task': [('is_closed', '=', False)]})`) is the caller's; the domain constant matches the source. Sums use CPython 3.12 compensated `pythonSum` like other margin ports. Evidence: `tests/estimated-cost.test.ts`. |
| Forecast margin action | `action_estimated_margin` (:17-29): `ensure_one`, reads `from_embedded_action`, loads `sale_project_margin.action_project_forecast_margin`, fetches the same open-task lines, sets display name, domain `[("id","in",ids)]` and context (`from_embedded_action`, `search_default_filter_order_date = not embedded_action_context`) | `computeEstimatedMarginAction` + `FORECAST_MARGIN_ACTION_XMLID` | Ported as the pure action patch (display name, domain, context). `ensure_one`, `_for_xml_id` base-action loading, translation runtime and the ORM fetch are out of scope. Evidence: `tests/estimated-cost.test.ts`. |
| Form button / embedded action | `views/project_task_views.xml`: stat button `action_estimated_margin` with `estimated_cost_ratio` percentpie, gated by `sales_team.group_sale_salesman_all_leads` / `project.group_project_manager` and `is_template or not allow_billable`; embedded action `project_embedded_action_project_projected_margin` | none | Out of scope (view/security wiring). |
| Forecast margins menu and report action | `views/project_menus.xml` menu to `sale_margin.action_order_report_projected_margins`; `report/sale_report_views.xml` graph/pivot/list/kanban views and `action_project_forecast_margin` on `sale.report` | none | Out of scope (menu/report/view wiring). |

## Unknown

- No Odoo test exists for this addon at the pin; values are derived from the
  source, not compared with a running Odoo.
- `_fetch_sale_order_items` (from `sale_project`) is not ported here, so the
  selection of "sale order items" (including the open-task filter semantics on
  the ORM side) is not verified end to end.
- Odoo's `env._` translation of `"%(name)s's Forecast Margins"` is not
  modeled; the port formats the English source string.
- Currency/rounding is not applied in the pure compute; Odoo stores
  `estimated_cost` as Monetary (company currency) and the field's rounding is
  ORM-owned.

## Intentional differences

- The action is returned as a pure patch (display name, domain, context) rather
  than mutating an `ir.actions.act_window` record.
- The open-task domain is exposed as data (`OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN`)
  so callers can apply the same filter without duplicating the literal.
- Sums use `@odoo/pkg-tax/python-sum` (CPython 3.12 compensated sum) for float
  fidelity, consistent with other margin ports.
