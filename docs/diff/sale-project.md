# Sale project bridge

## Scope

Odoo 20 `sale_project` bridges Sales and Project: it turns service sale order
lines into projects and tasks, keeps sale lines, milestones and analytic
accounts consistent across the project models, and feeds the project
profitability reports. In the pinned checkout the addon has 14 Python model
files, a wizard, two report models, controllers, views and assets.

This slice adds `packages/addon-sale-project`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs`: it imports `addon-project` and `addon-sale`
(tier 4), `addon-analytic` (tier 2) and `addon-uom` (tier 1). Tests import the
package through its root entry only.

Out of scope: views, assets, i18n, the manifest, controllers, the post-init and
uninstall hooks, every ORM/DML operation, SQL query construction, read groups
and searches, and the action dictionaries that return window actions. Odoo's
tests are integration tests that create records; only their pure expectations
(values, counts, ordering, error conditions) are ported.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_project/` unless stated otherwise).

Status key: **Ported, verified** means the pure body is in `addon-sale-project`
and a unit test asserts it; **Ported** means ported without a direct assertion;
**Gap** means not ported and listed under Gaps; **Unknown** means Odoo behavior
that could not be established from the pin.

## Method mapping

### `product.template` (`models/product_template.py`) and `product.product` (`models/product_product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_selection_service_policy` | `product_template.py:10-20` | `getServicePolicyValues` | **Ported, verified** (milestone policy inserted only when the feature is enabled) |
| `service_tracking` selection | `product_template.py:22-31` | `SALE_PROJECT_SERVICE_TRACKINGS` | **Ported** (data; consumed by `getSaleableTrackingTypes`) |
| `project_id`, `project_template_id`, `task_template_id`, `service_policy`, `service_type` fields | `product_template.py:33-47` | — | **Gap** (stored ORM fields) |
| `_compute_service_policy` | `product_template.py:49-54` | `computeServicePolicy` | **Ported, verified** |
| `_compute_task_template` | `product_template.py:56-60` | `computeTaskTemplateId` | **Ported, verified** |
| `_compute_product_tooltip` | `product_template.py:62-64` | — | **Gap** (tooltip display) |
| `_prepare_service_tracking_tooltip` | `product_template.py:66-82` | `prepareServiceTrackingTooltipCode` | **Ported, verified** (code only; translated text stays with the caller) |
| `_prepare_invoicing_tooltip` | `product_template.py:84-89` | `prepareInvoicingTooltipCode` | **Ported, verified** |
| `_get_service_to_general_map` | `product_template.py:91-97` | `SERVICE_TO_GENERAL_MAP`, `getServiceToGeneral` | **Ported, verified** |
| `_get_general_to_service_map` | `product_template.py:99-100` | `getGeneralToService` | **Ported, verified** |
| `_get_service_to_general` | `product_template.py:102-103` | `getServiceToGeneral` | **Ported, verified** |
| `_get_general_to_service` | `product_template.py:105-107` | `getGeneralToService` | **Ported, verified** |
| `_inverse_service_policy` | `product_template.py:109-113` | `inverseServicePolicy` | **Ported, verified** |
| `_check_project_and_template` | `product_template.py:115-127` | `checkProjectAndTemplate` | **Ported, verified** (returns a code descriptor; Odoo raises a translated ValidationError) |
| `_onchange_service_tracking` | `product_template.py:129-137` | `applyServiceTrackingOnchange` | **Ported, verified** |
| `write` | `product_template.py:139-145` | `normalizeProductTypeWrite` | **Ported, verified** |
| `_get_saleable_tracking_types` | `product_template.py:147-151` | `getSaleableTrackingTypes` | **Ported, verified** |
| `_onchange_service_tracking` | `product_product.py:9-17` | `applyServiceTrackingOnchange` | **Ported, verified** (same body) |
| `_inverse_service_policy` | `product_product.py:19-23` | `inverseServicePolicy` | **Ported, verified** (same body) |
| `write` | `product_product.py:25-31` | `normalizeProductTypeWrite` | **Ported, verified** (same body) |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `qty_delivered_method`, `project_id`, `task_id`, `reached_milestones_ids` fields | `11-18` | — | **Gap** (stored ORM fields) |
| `_get_product_from_sol_name_domain` | `20-25` | `getProductFromSolNameDomain` | **Ported, verified** |
| `default_get` | `27-64` | `getEditableFormDefaults` | **Ported, verified** (the access check, searches and create are the caller's) |
| `_compute_product_updatable` | `66-71` | `isProductUpdatableLocked` | **Ported, verified** (the extra lock; the caller ANDs it with the parent compute) |
| `_compute_qty_delivered` | `73-75` | `computeMilestonesQtyDelivered` | **Ported, verified** (the override only depends on the parent; the milestone quantity is in `_prepare_qty_delivered`) |
| `_prepare_qty_delivered` | `77-93` | `computeMilestonesQtyDelivered` | **Ported, verified** (Odoo test: `test_so_line_milestones.py::test_reached_milestones_delivered_quantity`, `test_update_reached_milestone_quantity`, `test_remove_reached_milestone`) |
| `_compute_analytic_distribution` | `95-116` | `computeSaleLineAnalyticDistribution` | **Ported, verified** (Odoo test: `test_analytic_distribution.py` project template/service/multicompany cases) |
| `create` | `118-141` | `planServiceGeneration` | **Gap** for the writes and the message post; the generation decisions are ported |
| `write` | `143-158` | — | **Gap** (allocated-hours write and re-generation) |
| `copy_data` | `160-165` | `shouldResetCopiedAnalyticDistribution`, `analyticDistributionsEqual` | **Ported, verified** |
| `action_view_sale_order` | `167-177` | — | **Gap** (window action) |
| `_convert_qty_company_hours` | `179-180` | `convertQtyCompanyHours` | **Ported, verified** (identity in this addon) |
| `_timesheet_create_project_prepare_values` | `182-197` | `prepareProjectValues` | **Ported, verified** |
| `_timesheet_create_project` | `199-244` | `computeSaleLineShortName`, `computeGeneratedProjectName`, `countProjectGeneratingLines` | **Gap** for the create/copy/link and task writes; the naming and count decisions are ported |
| `_timesheet_create_project_account_vals` | `246-249` | `getProjectAccountVals` | **Ported, verified** |
| `_timesheet_create_task_prepare_values` | `251-275` | `prepareTaskValues`, `computeTaskTitleAndDescription`, `computeTaskName` | **Ported, verified** (Odoo test: `test_sale_order_with_project_task` task names) |
| `_get_product_service_policy` | `277-279` | `getProductServicePolicy` | **Ported, verified** |
| `_prepare_task_template_vals` | `281-298` | `prepareTaskTemplateValues` | **Ported, verified** (Odoo tests: the three template-hour tests) |
| `_get_sale_order_partner_id` | `300-301` | — | **Gap** (trivial id plumbing) |
| `_timesheet_create_task` | `303-318` | `prepareTaskValues` | **Gap** for the create and template action |
| `_get_so_lines_task_global_project` | `320-321` | `isTaskGlobalProjectLine` | **Ported, verified** |
| `_get_so_lines_new_project` | `323-324` | `isNewProjectLine` | **Ported, verified** |
| `_timesheet_service_generation` | `326-421` | `planServiceGeneration` | **Ported, verified** (Odoo tests: `test_so_confirmation_in_batch`, `test_so_confirmation_batch_task_template`, `test_analytics_on_so_confirmation_no_project`, `test_global_project_service_takes_so_project_on_so_confirmation`, `test_analytics_on_so_confirmation_with_project_templates`) |
| `_handle_milestones` | `422-441` | `planMilestoneHandling` | **Ported, verified** (Odoo tests: `test_so_line_milestones.py` template milestones, custom percentages, multiple products) |
| `_prepare_invoice_line` | `443-464` | `prepareInvoiceAnalyticDistribution` | **Ported, verified** |
| `_prepare_procurement_values` | `466-469` | — | **Gap** (one conditional dict assignment, no decision) |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` | `15-21` | `computeOriginFromTask` | **Ported, verified** |
| `tasks_ids`, `tasks_count`, `visible_project`, `project_ids`, `project_count`, `milestone_count`, `is_product_milestone`, `show_create_project_button`, `show_project_button`, `closed_task_count`, `completed_task_percentage`, `project_id`, `project_account_id`, `project_required` fields | `23-38` | — | **Gap** (stored/related ORM fields) |
| `_compute_project_required` | `40-56` | `computeProjectRequired` | **Ported, verified** |
| `_compute_milestone_count` | `58-66` | `computeMilestoneCount` | **Ported, verified** |
| `_compute_is_product_milestone` | `68-70` | `computeIsProductMilestone` | **Ported, verified** |
| `_compute_show_project_and_task_button` | `72-76` | `computeShowProjectAndTaskButton` | **Ported, verified** (Odoo test: `test_compute_project_and_task_button`) |
| `_search_tasks_ids` | `78-90` | `getTasksIdsDomain` | **Gap** for the SQL subselect; the domain leaves are ported |
| `_compute_tasks_ids` | `92-118` | `computeTasksIds` | **Ported, verified** (Odoo test: `test_sale_order_project_task_smartbutton`) |
| `_compute_visible_project` | `120-127` | `computeVisibleProject` | **Ported, verified** |
| `_compute_project_ids` | `129-146` | `computeProjectIds` | **Ported, verified** (Odoo test: `test_exclude_archived_projects_in_stat_btn_related_view`) |
| `_action_confirm` | `148-177` | `planServiceGeneration` | **Gap** for the per-company loop and the project writes; the generation loop is ported |
| `_tasks_ids_domain` | `179-180` | `getTasksIdsDomain` | **Ported, verified** |
| `action_create_project` | `182-217` | `selectCreateProjectSaleLine`, `buildCreateProjectContext` | **Ported, verified** for the selected line and context; the wizard/view lookup and returned action are a **Gap** |
| `action_view_project_ids` | `219-255` | `selectViewProjectSaleLine`, `planViewProjectAction` | **Ported, verified** (Odoo test: `test_action_view_project_ids` default sale line); the XML action lookup is a **Gap** |
| `action_view_milestone` | `257-284` | `getMilestoneActionDefaults` | **Ported, verified** for the defaults; the action dictionary is a **Gap** |
| `create` | `286-300` | — | **Gap** (ORM writes and confirm) |
| `write` | `302-307` | — | **Gap** (clears project sale lines on cancel) |
| `_compute_completed_task_percentage` | `309-311` | `computeCompletedTaskPercentage` | **Ported, verified** |
| `action_confirm` | `313-317` | — | **Gap** (early return on an already confirmed SO) |
| `get_first_service_line` | `319-323` | `getFirstServiceLine` | **Ported, verified** (returns null; the caller raises the translated UserError) |
| `_get_or_create_analytic_account` | `325-329` | — | **Gap** (project account or parent lookup) |

### `project.project` (`models/project_project.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_domain_sale_line_id` | `16-26` | — | **Gap** (domain composition with sale line helpers from other addons) |
| `allow_billable`, `sale_line_id`, `sale_order_id`, `has_any_so_to_invoice`, counts, `partner_id`, `display_sales_stat_buttons`, `sale_order_state`, `reinvoiced_sale_order_id`, `real_cost`, `real_cost_ratio`, `sale_warning_text` fields | `28-52` | — | **Gap** (stored/related ORM fields) |
| `default_get` | `54-66` | `getProjectDefaultGetValues` | **Ported, verified** (Odoo test: `test_create_project_on_fly`) |
| `_map_tasks_default_values` | `68-72` | `mapTasksDefaultValues` | **Ported, verified** |
| `_onchange_partner_id` | `74-77` | `onchangePartnerId` | **Ported, verified** |
| `_compute_partner_id` | `79-84` | `computeProjectPartnerId` | **Ported, verified** |
| `_compute_sale_line_id` | `86-93` | `computeProjectSaleLineId` | **Ported, verified** |
| `_compute_sale_warning_text` | `95-109` | `computeSaleWarningText` | **Ported, verified** (Odoo test: `test_sale_warning.py::test_project_sale_warning_text`) |
| `_get_projects_for_invoice_status` | `111-133` | `getProjectsForInvoiceStatus` | **Ported, verified** for the matching decision; the SQL query is a **Gap** |
| `_compute_has_any_so_to_invoice` | `135-144` | `getProjectsForInvoiceStatus` | **Ported, verified** |
| `_compute_sale_order_count` | `146-164` | `computeSaleOrderCounts` | **Ported, verified** (Odoo test: `test_sale_order_amount_total_multi_currency`; the currency conversion is the caller's) |
| `_compute_invoice_count` | `166-174` | `computeInvoiceCount` | **Ported, verified** for the grouping result; the read group is a **Gap** |
| `_compute_display_sales_stat_buttons` | `176-179` | `computeDisplaySalesStatButtons` | **Ported, verified** |
| `_compute_real_cost` | `181-195` | `computeRealCost` | **Ported, verified** |
| `_fetch_linked_products` | `197-203` | — | **Gap** (search) |
| `_fetch_linked_sale_orders` | `205-206` | — | **Gap** (search) |
| `check_allow_billable_projects` | `208-212` | `checkAllowBillableProjects` | **Ported, verified** |
| `_unlink_billable_products` | `214-216` | — | **Gap** (write) |
| `action_customer_preview` | `218-224` | — | **Gap** (URL action) |
| `_onchange_reinvoiced_sale_order_id` | `226-232` | `onchangeReinvoicedSaleOrderId` | **Ported, verified** (Odoo test: `test_onchange_sale_fields`) |
| `_onchange_sale_line_id` | `234-237` | `onchangeSaleLineId` | **Ported, verified** (Odoo test: `test_onchange_sale_fields`) |
| `create` | `239-247` | — | **Gap** (ORM writes) |
| `write` | `249-253` | — | **Gap** (ORM writes) |
| `_get_sale_orders_domain` | `255-256` | — | **Gap** (one `id in` leaf) |
| `_get_view_action` | `258-259` | — | **Gap** (XML id lookup) |
| `action_view_sols` | `261-291` | — | **Gap** (window action) |
| `action_view_sos` | `293-313` | `planViewProjectAction` (related shape) | **Gap** (window action) |
| `action_get_list_view` | `315-319` | — | **Gap** (view customization) |
| `_compute_has_any_so_with_nothing_to_invoice` | `321-330` | `getProjectsForInvoiceStatus` | **Ported, verified** |
| `action_create_invoice` | `332-341` | `getProjectsForInvoiceStatus` | **Gap** (action context) |
| `action_open_project_invoices` | `343-367` | — | **Gap** (window action) |
| `_fetch_sale_order_items_per_project_id` | `369-379` | — | **Gap** (SQL) |
| `_fetch_sale_order_items` | `381-382` | — | **Gap** (SQL) |
| `_fetch_sale_order_item_ids` | `384-390` | — | **Gap** (SQL, billable filter) |
| `_get_sale_orders` | `392-393` | — | **Gap** (SQL) |
| `_get_sale_order_items` | `395-396` | — | **Gap** (SQL) |
| `_get_sale_order_items_query` | `398-459` | — | **Gap** (SQL query composition) |
| `_get_hide_partner` | `461-462` | `getHidePartner` | **Ported, verified** |
| `_get_projects_to_make_billable_domain` | `464-468` | `isTaskProjectToMakeBillable` (task side) | **Gap** for the project domain; the task side is ported |
| `action_view_tasks` | `470-495` | — | **Gap** (window action) |
| `action_open_project_vendor_bills` | `497-517` | — | **Gap** (window action) |
| `_fetch_products_linked_to_template` | `519-521` | — | **Gap** (search) |
| `template_to_project_confirmation_callback` | `523-526` | `hasTemplateUnlinkWarning` | **Gap** for the write; the decision is ported |
| `_get_template_to_project_confirmation_callbacks` | `528-532` | `getTemplateToProjectConfirmationCallbacks` | **Ported, verified** |
| `_get_template_to_project_warnings` | `534-539` | `hasTemplateUnlinkWarning` | **Ported, verified** (the translated message stays with the caller) |
| `_get_template_default_context_whitelist` | `541-546` | `getTemplateDefaultContextWhitelist` | **Ported, verified** |
| `action_real_margin` | `548-572` | — | **Gap** (window action) |

### `project.task` (`models/project_task.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_domain_sale_line_id` | `14-24` | — | **Gap** (domain composition) |
| `sale_order_id`, `sale_line_id`, related and sharing fields | `26-43` | `TASK_PORTAL_READABLE_FIELDS` | **Gap** for the stored fields; the portal field list is **Ported** |
| `TASK_PORTAL_READABLE_FIELDS` | `45-47` | `getTaskPortalReadableFields` | **Ported, verified** |
| `default_get` | `49-59` | — | **Gap** (search from the sale order action) |
| `_group_expand_sales_order` | `61-74` | `planGroupExpandSalesOrders` | **Ported, verified** for the returned groups; the domain extraction is a **Gap** |
| `_compute_sale_order_id` | `76-98` | `computeTaskSaleOrderId` | **Ported, verified** (Odoo test: `test_task_compute_sale_order_id`) |
| `_compute_partner_id` | `100-104` | `shouldKeepTaskPartner` | **Ported, verified** |
| `_compute_sale_warning_text` | `106-120` | `computeSaleWarningText` | **Ported, verified** (Odoo test: `test_sale_warning.py::test_task_sale_warning_text`) |
| `_inverse_partner_id` | `122-132` | `inverseTaskPartnerId` | **Ported, verified** |
| `_compute_sale_line` | `134-151` | `computeTaskSaleLine` | **Ported, verified** (Odoo tests: `test_child_tasks.py`, `test_so_line_milestones.py::test_compute_sale_line_in_task`) |
| `_compute_display_sale_order_button` | `153-163` | `computeDisplaySaleOrderButton` | **Ported, verified** (the access-error branch is the caller's search) |
| `_check_sale_line_type` | `165-173` | `checkSaleLineType` | **Ported, verified** (code descriptor instead of the translated message) |
| `_get_action_view_so_ids` | `180-181` | — | **Gap** (trivial id list) |
| `action_view_so` | `183-197` | — | **Gap** (window action) |
| `action_project_sharing_view_so` | `199-207` | — | **Gap** (URL action) |
| `_rating_get_partner` | `209-211` | `getTaskRatingPartner` | **Ported, verified** |
| `_compute_task_to_invoice` | `213-219` | `computeTaskToInvoice` | **Ported, verified** |
| `_search_task_to_invoice` | `221-231` | — | **Gap** (SQL subselect) |
| `_onchange_partner_id` | `233-236` | `onchangeTaskPartnerId` | **Ported, verified** |
| `_get_projects_to_make_billable_domain` | `238-246` | `isTaskProjectToMakeBillable` | **Ported, verified** for the row predicate; the domain is the caller's |
| `_get_template_default_context_whitelist` | `248-253` | `getTaskTemplateDefaultContextWhitelist` | **Ported, verified** |

### `project.milestone` (`models/project_milestone.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_sale_line_id` | `10-25` | `selectDefaultMilestoneSaleLine` | **Ported, verified** (Odoo test: `test_default_values_milestone`) |
| related and computed fields | `27-37` | — | **Gap** (stored/related ORM fields) |
| `_compute_quantity_percentage` | `39-42` | `computeQuantityPercentage` | **Ported, verified** (Odoo test: `test_compute_qty_milestone`) |
| `_compute_product_uom_qty` | `44-50` | `computeProductUomQty` | **Ported, verified** (Odoo test: `test_compute_qty_milestone`) |
| `_get_fields_to_export` | `52-54` | `getMilestoneFieldsToExport` | **Ported, verified** |
| `action_view_sale_order` | `56-64` | — | **Gap** (window action) |

### `account.analytic.line` (`models/account_analytic_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `REVENUE_BILLABLE_TYPES` | `5-13` | `REVENUE_BILLABLE_TYPES` | **Ported, verified** |
| `billable_type`, `category_report` fields | `17-23` | — | **Gap** (stored ORM fields) |
| `_get_billable_types` | `25-40` | `BILLABLE_TYPES` | **Ported** (data; labels are translations and stay with the caller) |
| `_selection_billable_type` | `41-43` | `getBillableTypeValues` | **Ported, verified** |
| `_compute_project_billable_type` | `45-70` | `computeProjectBillableType` | **Ported, verified** (Odoo tests: `test_reinvoice.py` exercises the analytic delivered method) |
| `_get_billable_product` | `72-73` | `getBillableProduct` | **Ported, verified** |
| `_set_billable_cost` | `75-79` | `computeProjectBillableType` (cost branch) | **Ported, verified** |
| `_get_invoice_type` | `81-82` | `getInvoiceType` | **Ported, verified** (identity; extension point for other addons) |
| `_compute_category_report` | `84-90` | `computeCategoryReport` | **Ported, verified** |
| `action_open_account_analytic_line_origine` | `92-106` | — | **Gap** (window action) |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_analytic_distribution` | `12-25` | `keepsProjectDistribution`, `shouldReceiveProjectDistribution` | **Ported, verified** for the filters (Odoo tests: `test_analytic_distribution.py::test_payment_line_does_not_receive_project_analytic_distribution`, `test_tax_line_does_not_receive_project_analytic_distribution`); the assignments are the caller's |
| `_get_so_mapping_domain` | `27-35` | `getSoMappingDomain` | **Ported, verified** (Odoo test: `test_get_so_mapping_domain_with_no_analytic_distribution` expects Domain.FALSE) |
| `_get_so_mapping_from_project` | `37-78` | `getSoMappingFromProject` | **Ported, verified** |
| `_sale_determine_order` | `80-84` | `getSoMappingFromProject` | **Gap** for the parent mapping merge |

### Other models, reports, assets and wizard

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_show_rating_active` | `project_task_type.py:9-12` | `computeShowRatingActive` | **Ported, verified** |
| `_onchange_project_ids` | `project_task_type.py:14-17` | `onchangeProjectIds` | **Ported, verified** |
| `_get_recurring_fields_to_copy` | `project_task_recurrence.py:9-11` | `getRecurringFieldsToCopy` | **Ported, verified** |
| `_prepare_order_line_values` | `sale_order_template_line.py:10-17` | `prepareTemplateLineValues` | **Ported, verified** |
| `project_id` + `_select_dict` | `report/sale_report.py:9-12` | `SALE_REPORT_PROJECT_SELECT`, `getSaleReportSelectDict` | **Ported, verified** |
| `sale_line_id`, `sale_order_id` + `_select`/`_group_by` | `report/project_report.py:10-17` | `getProjectReportSelect`, `getProjectReportGroupBy` | **Ported, verified** |
| `isFieldReadonly` | `static/src/views/project_task_list/project_task_list_sale_line.js:5-13` | `isSaleLineReadonly` | **Ported, verified** |
| `onWillSaveRecord` | `static/src/views/project_form/project_project_form_controller.js:10-35` | `shouldCheckBillableProjects`, `shouldRestoreAllowBillable` | **Ported, verified** for the decisions; the dialog and RPC are the caller's |
| `formattedCost` | `static/src/fields/costs_percent_pie/costs_percent_pie.js` | — | **Gap** (monetary formatting service) |
| wizard fields | `wizard/project_template_create_wizard.py:8-11` | — | **Gap** (ORM fields) |
| `_compute_role_to_users_ids` | `wizard/project_template_create_wizard.py:13-26` | `computeRoleToUsersCommands` | **Ported, verified** |
| `_compute_sale_warning_text` | `wizard/project_template_create_wizard.py:28-42` | `computeSaleWarningText` | **Ported, verified** (Odoo test: `test_sale_warning.py::test_project_template_create_wizard_sale_warning_text`) |
| `_get_template_whitelist_fields` | `wizard/project_template_create_wizard.py:44-48` | `getTemplateWhitelistFields` | **Ported, verified** |
| `action_open_template_view` | `wizard/project_template_create_wizard.py:50-61` | `getTemplateViewContext` | **Ported, verified** for the context; the action is a **Gap** |
| `action_create_project_from_so` | `wizard/project_template_create_wizard.py:63-91` | `computeSaleLineShortName`, `computeWizardProjectName` | **Gap** for the creates; the naming is ported |
| `_set_allow_billable_in_project` | `__init__.py:11-24` | — | **Gap** (post-init ORM hook) |
| `uninstall_hook` | `__init__.py:26-31` | — | **Gap** (uninstall ORM hook) |
| controllers | `controllers/` | — | **Gap** (HTTP/portal) |

## Gaps

- **Storage and ORM wiring.** Every field the addon adds or inherits
  (`allow_billable`, `sale_line_id`, `project_id`, `task_id`,
  `reinvoiced_sale_order_id`, `has_any_so_to_invoice`, `billable_type`, …) lives
  in the caller's models; this package only carries the decisions over plain
  values.
- **Creates, writes and searches.** Projects, tasks, analytic accounts,
  milestones and messages are created by the caller; so are all searches and
  read groups. `planServiceGeneration` returns the ordered operations and the
  symbolic project keys they need.
- **SQL.** `_get_projects_for_invoice_status`, `_search_tasks_ids`,
  `_search_task_to_invoice`, `_fetch_sale_order_items_per_project_id`,
  `_get_sale_order_items_query` and the report queries are not ported. The
  pure decision each one wraps is ported where it exists
  (`getProjectsForInvoiceStatus`, `getTasksIdsDomain`,
  `computeInvoiceCount`, `getSoMappingDomain`).
- **Window actions and views.** `action_view_sols`, `action_view_sos`,
  `action_create_invoice`, `action_open_project_invoices`,
  `action_view_tasks`, `action_real_margin`, `action_view_so`,
  `action_view_project_ids`, `action_view_milestone` and their views are not
  ported; the values they carry are decided by the ported helpers where they
  are pure.
- **Currency conversion.** `_compute_sale_order_count` converts each order
  total to the project currency; the port takes the converted amounts.
- **Wizard and controllers.** The wizard's creates and the portal controllers
  are not ported; the wizard's pure context, command and naming decisions are.

## Unknown

- Odoo test coverage is integration-heavy: the tests under
  `addons/sale_project/tests` create records and assert ORM state. Only the
  expectations that are pure (names, quantities, counts, partner consistency,
  warning text, domains) are reproduced in this package's unit tests; the rest
  is marked as gaps above.
- `_compute_invoice_count` groups journal items by `analytic_distribution`
  and casts the group key with `int(account_id)`. That only works when the
  group key is a single account id; the port models the rows as
  `{accountId, count}` and records the ambiguity instead of asserting it.
- `_compute_tasks_ids` assigns `Command.link` to a computed many2many in the
  null-order branch. Whether Odoo's cache assignment appends or replaces is
  not established from the pin; the port models the intent (append, dedupe the
  linked ids) and keeps the counter increments exactly.
- The `analytic_distribution` group-by type in `_compute_invoice_count` and
  the exact recordset semantics of the `|= ` unions are database-level details
  that the pure port does not reproduce.

## Intentional differences

- Ids are `bigint`; an empty many2one is `null` (Odoo uses `False`).
- Recordsets become values: partners are `{name, displayName, parent, saleWarnMsg}`,
  project links are ids or `{kind: 'project' | 'generated'}` keys, and read-group
  rows are plain objects.
- Translated messages are not ported. Constraints and checks return a code
  descriptor (`{code, productName}`, `{code: 'reinvoiced_expense', …}`) and the
  caller renders the text.
- Distribution comparisons use JSON value equality; Odoo compares Python dicts
  (order-insensitive), and `False` only equals another falsy non-dict value.
- Domains with boolean structure are returned as named structures
  (`TasksIdsDomain`, `DomainGroup`, `MappingDomain`) because a flat leaf list
  cannot express Odoo's prefix operators.

## Evidence

- `odoo-old/addons/sale_project/` at commit `67611077d3ee`: all Python models,
  the wizard, the reports, the JavaScript files and `tests/`.
- `packages/addon-sale-project/tests/`: 15 files, 191 tests.
