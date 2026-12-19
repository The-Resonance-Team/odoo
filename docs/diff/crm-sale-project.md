# CRM sale project bridge

Pure `crm_sale_project` behavior lives in `packages/addon-crm-sale-project/lib/`
and is exported from `@odoo/addon-crm-sale-project`. The functions take plain
values: no ORM, recordset, database or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/crm_sale_project/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

The bridge between CRM opportunities, sale orders and projects: the
`crm.lead` project counters and project-creation context, the
`project.project` lead link, the `sale.order` project reinvoice link and the
project template wizard. Views, data (including the create-project server
action), mail and UTM wiring are out of scope. The partner assignment of the
wizard is `@odoo/addon-crm`'s `computePartnerAssignment`, the port of
`crm.lead._handle_partner_assignment`.

## crm_lead.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Project count | `_compute_project_count` (`:11-22`) | `computeProjectCounts` in `lib/project-counts.ts` | **Ported**: projects grouped by `lead_id` over the batch domain, each lead defaulting to 0. Gaps: the `project.project._read_group` and the field assignment are the caller's. Evidence: `tests/project-counts.test.ts`, 3 tests. |
| Task count | `_compute_task_count` (`:24-35`) | `computeLeadTaskCounts` in `lib/project-counts.ts` | **Ported**: tasks grouped by their project's lead, each lead defaulting to 0. Gaps: a task on a project without a lead groups under the empty lead in Odoo and counts nowhere here; the ORM aggregate is the caller's. Evidence: `tests/project-counts.test.ts`, 2 tests. |
| Project creation context | `_get_project_create_from_lead_context` (`:37-70`) | `computeProjectCreateContext` and `selectProjectCreateSaleLine` in `lib/project-create-context.ts` | **Ported**: service sale lines of the lead's orders, the timesheets/milestones/manual priority, the first record of the winning group, the first order fallback, and every context key. Gaps: the sale line rows must be given in recordset order and the referenced ids are caller inputs. Evidence: `tests/project-create-context.test.ts`, 7 tests, after `test_sale_order_project_opportunity_link` and `test_project_links_sale_order_when_created_after_so` (`tests/test_crm_sale_project.py`). |
| Create project action | `action_create_project` (`:72-83`) | `computeCreateProjectAction` in `lib/project-create-context.ts` | **Partial**: the action name and the context (lead context plus `default_name`) are ported. **Out of scope**: the view id lookup, the wizard action it spreads and the wizard view itself. Evidence: `tests/project-create-context.test.ts`, 1 test. |
| Project view action | `action_view_project_ids` (`:85-101`) | `computeProjectViewAction` in `lib/crm-lead-actions.ts` | **Partial**: the one-project branch and the multi-project domain `['|', ('lead_id', '=', id), ('id', 'in', ids)]` with the lead context are ported. **Out of scope**: `project.open_view_project_all` action data and `project_ids.action_view_tasks()`; the port returns the project id and the context to merge. Evidence: `tests/crm-lead-actions.test.ts`, 3 tests. |
| Opportunity quotation context | `_prepare_opportunity_quotation_context` (`:103-110`) | `computeOpportunityQuotationProjectContext` in `lib/crm-lead-actions.ts` | **Ported**: `is_sale_order` and the last project of the recordset as `default_project_id` (False when empty), on top of a base context given by the caller (sale_crm's context is `@odoo/addon-sale-crm`'s `computeOpportunityQuotationContext`). Evidence: `tests/crm-lead-actions.test.ts`, 3 tests, after `test_sale_order_project_opportunity_link`. |

## project_project.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Lead link | `lead_id` field (`:7`) | none | **Out of scope**: a stored Many2one field; the schema belongs to the database packages. |
| Project defaults | `default_get` (`:9-14`) | `computeProjectDefaults` in `lib/project-project.ts` | **Ported**: a `default_lead_id` in the context forces `allow_billable`. Gaps: the base defaults are caller inputs because `allow_billable` lives in sale_project. Evidence: `tests/project-project.test.ts`, 3 tests. |
| Template context whitelist | `_get_template_default_context_whitelist` (`:16-21`) | `extendTemplateDefaultContextWhitelist` in `lib/project-project.ts` | **Ported**: `lead_id` appended to the inherited list. Gaps: the inherited list is a caller input; in Odoo 20 it is project's `allow_milestones`, sale_project's `allow_billable`/`from_sale_order_action` and sale_timesheet's `allow_timesheets`. Evidence: `tests/project-project.test.ts`, 2 tests. |
| Lead action | `action_view_lead` (`:23-31`) | `computeLeadAction` in `lib/project-project.ts` | **Ported**: the `crm.lead` form action with `create: False` and the lead id (False becomes null). Evidence: `tests/project-project.test.ts`, 2 tests. |

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Project reinvoice link | `create` (`:7-17`) | `planSaleOrderProjectLink` in `lib/sale-order.ts` | **Partial**: the guard (`is_sale_order` context, created orders, project user group), the opportunity projects without a reinvoiced order in `project_ids` order, and the written value (the first order) are ported. **Out of scope**: `create`, the `sudo().write` and the returned recordset. Evidence: `tests/sale-order.test.ts`, 8 tests, after `test_sale_order_project_opportunity_link`. |

## wizard/project_template_create_wizard.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Customer action | `customer_action` field (`:7-11`) | `CUSTOMER_ACTIONS` and `DEFAULT_CUSTOMER_ACTION` in `lib/project-template-wizard.ts` | **Ported**: the three selection values and labels (English only) and the `create` default. |
| Customer action visibility | `_compute_customer_action_visibility` (`:12-16`) | `isCustomerActionVisible` in `lib/project-template-wizard.ts` | **Ported**: hidden exactly when the context has a `default_partner_id`. Evidence: `tests/project-template-wizard.test.ts`, 2 tests. |
| Template view action | `action_open_template_view` (`:18-24`) | `mergeTemplateViewContext` in `lib/project-template-wizard.ts` | **Partial**: with a lead in the context, `default_lead_id` and `default_partner_id` are copied into the action context. **Out of scope**: the action record and the in-place mutation of the super action; the port returns a new context. Evidence: `tests/project-template-wizard.test.ts`, 3 tests. |
| Create project from lead | `action_create_project_from_lead` (`:26-46`) | `planCustomerAction` and `planProjectCreation` in `lib/project-template-wizard.ts` | **Partial**: the partner branch decision (create assigns and copies, exist forces, nothing leaves untouched) and the template-or-direct project decision with the direct values are ported. **Out of scope**: the lead and wizard writes, `_create_project_from_template`, `project.project.create` and `action_view_tasks`. Evidence: `tests/project-template-wizard.test.ts`, 12 tests. |

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source.
- The `_read_group` aggregate ordering is the model's `_order`; the caller
  must pass rows in recordset order. `sale.order.line` is ordered by
  `order_id, sequence, id` and `project.project` by `sequence, name, id`, so
  the "last project" and "first sale line" choices depend on it.
- The `project_count` given to `computeProjectViewAction` must match the
  project ids; a count of one with no id is impossible through the ORM and
  falls back to the list action.
- Translations are not ported: all strings are English.
- `lead_id` is indexed in Odoo; the storage side is not modelled here.

## Intentional differences

- Odoo's empty recordset and `False` are `null`; record ids are `bigint`.
- Context and default helpers return new objects and never mutate their
  inputs.
- Domains are returned as the Odoo domain literal (a nested array) because the
  domain itself is the ported value.
