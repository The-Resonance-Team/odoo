# Sale timesheet

## Scope

Odoo 20 `sale_timesheet` sells time: it links timesheet lines to sales order
items, derives the billable type and pricing of a project, keeps employee
mappings and tasks in sync with their sale lines, and feeds timesheet hours
into invoices. Its 16 model files, 2 report files, 1 wizard, 1 controller, the
OWL field widget and 20 test files are about 9,000 lines.

This slice adds `packages/addon-sale-timesheet`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-hr-timesheet`, tier 4, and
`addon-uom`, tier 1) and declares those two addons as dependencies. Tests
import the package through its root entry only.

Out of scope: views, data, security, assets, QWeb, translations, controllers
as HTTP routes, the ORM schema and every ORM/DML operation (searches, read
groups, creates, writes, unlinks, recordset filtering, email activities and
super calls). Pure functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_timesheet/` unless stated otherwise).

"Ported, verified" means the pure body is in `addon-sale-timesheet` and a test
in `packages/addon-sale-timesheet/tests/` asserts it. It does not mean the ORM
wiring is ported or that the Odoo integration test runs here.

## Method mapping

### `account.analytic.line` (`models/account_analytic_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_domain_so_line` | 13-23 | none | **Gap**: a search domain composed of the base domain, `sale.order.line._sellable_lines_domain()` and `_domain_sale_line_service()` (both in sale/sale_project, not in this repo) plus the commercial partner leaf. Nothing executes it here. |
| `commercial_partner_id`, `so_line`, `is_so_line_edited`, `product_id`, `allow_billable`, `sale_order_state` fields | 25-33 | none | **Out of scope**: schema, related fields and domains. |
| `_get_billable_types` | 35-42 | `getSaleTimesheetBillableTypes`, `SALE_TIMESHEET_BILLABLE_TYPES` | **Ported, verified** by `billable-types.test.ts` (base list preserved, five options appended). No Odoo test. |
| `_compute_commercial_partner` | 44-48 | `computeCommercialPartnerId` | **Ported, verified** by `timesheet-sale-line.test.ts`. Odoo case: `test_compute_commercial_partner`. |
| `_compute_project_billable_type` | 49-71 | `computeProjectBillableType` | **Ported, verified** by `timesheet-billing.test.ts` for every branch (no sale line, manual billing, delivered time/milestone/manual/fixed, ordered, non-service, no project). Odoo cases: `test_timesheet_order`, `test_timesheet_delivery`, `test_timesheet_manual`, `test_billable_type_of_project_billed_manually`. |
| `_compute_category_report` | 73-78 | `computeCategoryReport` | **Ported, verified** by `timesheet-billing.test.ts`. No Odoo test. |
| `_compute_so_line` | 80-86 | `computeSoLineValue`, `determineSaleLine` | **Ported, verified** by `timesheet-sale-line.test.ts`: untouched when there is no project, the line was edited or it is billed; empty when the project is not billable; otherwise the determined line. Odoo cases: `test_sol_no_change_if_edited`, `test_sol_determined_when_project_is_task_rate`. |
| `_compute_order_id` | 87-93 | `computeTimesheetOrderId` | **Ported, verified** by `timesheet-sale-line.test.ts`. |
| `_compute_product_id` | 94-98 | `computeTimesheetProductId` | **Ported, verified** by `timesheet-sale-line.test.ts`. Odoo case: `test_timesheet_product_from_sale_line`. |
| `_compute_product_uom_id` | 99-101 | none | **Out of scope**: delegates to the base compute for non-project lines; no sale_timesheet decision. |
| `_compute_partner_id` | 102-105 | none | **Out of scope**: base compute restricted to not-billed lines. |
| `_compute_project_id` | 106-109 | none | **Out of scope**: base compute restricted to not-billed lines. |
| `_is_readonly` | 110-112 | `isReadonlyTimesheet` | **Ported, verified** by `timesheet-billing.test.ts`. |
| `_is_not_billed` | 113-116 | `isNotBilled` | **Ported, verified** by `timesheet-billing.test.ts` (no invoice, cancelled non-legacy, legacy, posted, draft). Odoo case: `test_take_into_account_invoicing_app_legacy`. |
| `_check_timesheet_can_be_billed` | 117-119 | `checkTimesheetCanBeBilled` | **Ported, verified** by `timesheet-sale-line.test.ts`. Odoo's recordset `in` treats an empty sale line as contained in any recordset; the port returns false instead (see Gaps). |
| `_restricted_fields_when_invoiced` | 120-122 | `getRestrictedFieldsWhenInvoiced` | **Ported, verified** by `timesheet-billing.test.ts`. |
| `_get_invoiced_line_write_error` | 123-127 | `getInvoicedLineWriteError` | **Ported, verified** by `timesheet-billing.test.ts`. |
| `_get_invoiced_line_delete_error` | 128-132 | `getInvoicedLineDeleteError` | **Ported, verified** by `timesheet-billing.test.ts`. |
| `write` | 133-139 | `isSoLineEditedWriteValue` | **Partly ported**: the pure part is the `is_so_line_edited = False` value when the project does not allow billing. The base write is the caller's. Odoo case: `test_remove_so_line_upon_change_project`. |
| `_timesheet_determine_sale_line` | 141-170 | `determineSaleLine` | **Ported, verified** by `timesheet-sale-line.test.ts` for task rate, fixed rate, employee rate with/without mapping, user employee fallback, no task, non-billable and no sale line. Odoo cases: `test_sol_determined_when_project_is_task_rate`, `..._project_rate`, `..._employee_rate`, `test_no_so_line_if_project_non_billable`. |
| `_timesheet_get_portal_domain` | 171-187 | `getTimesheetPortalDomain` | **Ported, verified** by `timesheet-domains.test.ts`. Odoo case: `test_sale_timesheet_linked_to_draft_sol_portal`. |
| `_timesheet_get_sale_domain` | 188-205 | `getTimesheetSaleDomain` | **Ported, verified** by `timesheet-domains.test.ts` for both branches. |
| `_get_timesheets_to_merge` | 206-209 | `getTimesheetsToMerge` | **Ported, verified** by `timesheet-billing.test.ts`. |
| `_get_employee_mapping_entry` | 210-217 | `selectEmployeeMappingEntry` | **Ported, verified** by `timesheet-sale-line.test.ts`. Odoo case: `test_sol_determined_with_multi_company_and_billing_rate`. |
| `_hourly_cost` | 218-224 | `computeHourlyCost` | **Ported, verified** by `timesheet-sale-line.test.ts`. |
| `action_sale_order_from_timesheet` | 225-235 | none | **Out of scope**: `ir.actions.act_window` UI action. |
| `action_invoice_from_timesheet` | 236-246 | none | **Out of scope**: `ir.actions.act_window` UI action. |
| `_timesheet_convert_sol_uom` | 247-250 | `convertSolUom` | **Ported, verified** by `timesheet-accounts.test.ts`. |
| `_is_updatable_timesheet` | 251-253 | `isUpdatableTimesheet` | **Ported, verified** by `timesheet-billing.test.ts`. |
| `_timesheet_preprocess_get_accounts` | 254-282 | `parseDistributionAccountIds`, `planTimesheetAccounts` | **Ported, verified** by `timesheet-accounts.test.ts`: fallback when there is no distribution or only the project main account, missing mandatory plans with Odoo's message, per-plan column values and null initialization. Odoo cases: `test_timesheet_get_accounts_from_sol`, `test_timesheet_get_accounts_from_sol_fallback_on_project`, `test_mandatory_plan_timesheet_applicability_from_sol`. |
| `_timesheet_postprocess` | 283-289 | `computeTimesheetAccountId` | **Ported, verified** by `timesheet-accounts.test.ts`. |

### `account.move`, `account.move.line`, `account.move.reversal`, `account.move.send`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.move.timesheet_ids`, `timesheet_count`, `timesheet_encode_uom_id`, `timesheet_total_duration` fields | `account_move.py` 12-26 | none | **Out of scope**: schema and related fields. |
| `account.move._compute_timesheet_total_duration` | `account_move.py` 27-44 | `computeMoveTimesheetTotalDuration` | **Ported, verified** by `account-move.test.ts`. |
| `account.move._compute_timesheet_count` | `account_move.py` 45-58 | `computeMoveTimesheetCounts` | **Ported, verified** by `account-move.test.ts`. |
| `account.move.action_view_timesheet` | `account_move.py` 59-83 | none | **Out of scope**: UI action. |
| `account.move.action_post` | `account_move.py` 84-94 | `getCreditNoteTimesheetsToClear` | **Partly ported**: the pure selection of timesheets of the reversed invoice and credit-note sale lines. The search and write are the caller's. Odoo case: `test_linked_timesheet_after_invoice_reversal`. |
| `account.move._domain_services_analytic_line` | `account_move.py` 95-98 | `getServicesAnalyticLineDomain` | **Ported, verified** by `account-move.test.ts`. |
| `account.move._analytic_line_domain_get_invoiced_lines` | `account_move.py` 99-110 | `getInvoicedLinesDomain` | **Ported, verified** by `account-move.test.ts` (with and without a period). |
| `account.move.line.unlink` | `account_move_line.py` 11-38 | `planInvoiceLineUnlinkTimesheets` | **Partly ported**: the pure selection from the move-line and timesheet read groups. The unlink and the protected-field write are the caller's. Odoo case: `test_unlink_timesheet`. |
| `account.move.reversal.reverse_moves` | `account_move_reversal.py` 7-25 | `planReversalTimesheetRelink` | **Partly ported**: the new-invoice-per-sale-line relink plan when `is_modify`. The reversal itself is the caller's. Odoo case: `test_linked_timesheet_after_invoice_reversal`. |
| `account.move.send._get_placeholder_mail_template_dynamic_attachments_data` | `account_move_send.py` 7-17 | `filterDynamicAttachmentPlaceholders` | **Ported, verified** by `account-move.test.ts`. Odoo case: `test_invoice_timesheet_report_filtering`. |

### `hr.employee`, `hr.employee.departure`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `hr.employee.default_get` | `hr_employee.py` 9-14 | `getEmployeeDefaultCompanyId` | **Ported, verified** by `misc.test.ts`. |
| `hr.employee.departure._get_future_timesheets` | `hr_employee_departure.py` 7-12 | `selectFutureTimesheetsForDeparture` | **Ported, verified** by `misc.test.ts`. Odoo case: `test_archive_employee_with_invoiced_timesheet`. |

### `product.product` and `product.template`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `product.template._selection_service_policy` | `product_template.py` 12-15 | `selectionServicePolicy` | **Ported, verified** by `product-service.test.ts`. |
| `product.template.service_type` selection add | `product_template.py` 17-20 | none | **Out of scope**: schema selection. |
| `project_id`, `project_template_id` domains | `product_template.py` 21-22 | none | **Out of scope**: view domains. |
| `service_upsell_threshold` field (default 0.9) | `product_template.py` 23 | none | **Out of scope**: schema default. |
| `product.template._compute_service_upsell_threshold_ratio` | `product_template.py` 26-38 | `computeServiceUpsellThresholdRatio` | **Ported, verified** by `product-service.test.ts` (ratio, company UoM, no ratio for another unit or an equal hour factor). |
| `product.template._compute_visible_reinvoice_policy` | `product_template.py` 40-45 | `computeVisibleReinvoicePolicy` | **Ported, verified** by `product-service.test.ts`. |
| `product.template._prepare_invoicing_tooltip` | `product_template.py` 47-50 | `prepareInvoicingTooltip` | **Ported, verified** by `product-service.test.ts`. |
| `product.template._onchange_service_fields` | `product_template.py` 52-69 | `onchangeServiceFields` | **Ported, verified** by `product-service.test.ts`. Odoo cases: `test_onchange_uom_service_product`, `test_open_product_form_with_default_uom_id`. |
| `product.template._get_service_to_general_map` | `product_template.py` 71-76 | `getServiceToGeneralMap` | **Ported, verified** by `product-service.test.ts`. |
| `product.template._get_onchange_service_policy_updates` | `product_template.py` 78-86 | `getOnchangeServicePolicyUpdates` | **Ported, verified** by `product-service.test.ts`. |
| `product.template._onchange_service_policy` | `product_template.py` 88-96 | `getOnchangeServicePolicyUpdates` | **Partly ported**: the update values. The inverse compute is the caller's. |
| `product.template._unlink_except_master_data`, `write` | `product_template.py` 98-110 | `getMasterDataError` | **Partly ported**: the guard decision and message. The unlink/write are the caller's. Odoo case: `test_delete_master_timesheet_product`. |
| `product.product._is_delivered_timesheet` | `product_product.py` 12-15 | `isDeliveredTimesheet` | **Ported, verified** by `product-service.test.ts`. |
| `product.product._onchange_service_fields` | `product_product.py` 17-34 | `onchangeServiceFields` | **Ported, verified** by `product-service.test.ts`. |
| `product.product._onchange_service_policy` | `product_product.py` 36-44 | `getOnchangeServicePolicyUpdates` | **Partly ported**: the update values. |
| `product.product._unlink_except_master_data`, `write` | `product_product.py` 46-58 | `getMasterDataError` | **Partly ported**: the guard decision. Odoo case: `test_delete_master_timesheet_product`. |

### `project.project`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` | `project_project.py` 15-24 | `defaultGetTimesheetProductId` | **Ported, verified** by `project-pricing.test.ts`. |
| `_default_timesheet_product_id` | `project_project.py` 25-26 | `defaultTimesheetProductId` | **Ported, verified** by `project-pricing.test.ts`. |
| `pricing_type`, `sale_line_employee_ids`, `timesheet_product_id`, `warning_employee_rate`, `partner_id`, `allocated_hours`, `billing_type` fields | `project_project.py` 28-70 | none | **Out of scope**: schema, selections, domains and depends. |
| `_get_view` | `project_project.py` 72-79 | none | **Out of scope**: view arch. |
| `_compute_pricing_type` | `project_project.py` 80-90 | `computePricingType` | **Ported, verified** by `project-pricing.test.ts`. Odoo case: `test_pricing_type`. |
| `_search_pricing_type` | `project_project.py` 91-111 | `searchPricingTypeDomain`, `matchesPricingType` | **Ported, verified** by `project-pricing.test.ts`: the `in` domains and `NotImplemented` (null) for other operators; the record-level predicate covers the `=`/`!=` expectations of `test_pricing_type`. |
| `_compute_timesheet_product_id` | `project_project.py` 113-121 | `computeProjectTimesheetProductId` | **Ported, verified** by `project-pricing.test.ts`. |
| `_compute_warning_employee_rate` | `project_project.py` 122-123 | `computeWarningEmployeeRate` | **Ported, verified** by `project-pricing.test.ts` (always false). |
| `_compute_partner_id` | `project_project.py` 125-134 | `computeProjectPartnerId` | **Ported, verified** by `project-pricing.test.ts`. Odoo case: `test_billing_employee_rate`. |
| `_compute_sale_line_id` | `project_project.py` 136-146 | `shouldComputeProjectSaleLineId`, `selectProjectSaleLineId` | **Partly ported**: the compute condition and the search-result-or-first-mapping selection. The search is the caller's. |
| `_compute_sale_order_count` | `project_project.py` 148-155 | `computeProjectSaleOrderCounts` | **Ported, verified** by `project-pricing.test.ts`. |
| `_compute_billing_type` | `project_project.py` 157-159 | `computeBillingType` | **Ported, verified** by `project-pricing.test.ts`. Odoo case: `test_billable_type_of_project_billed_manually`. |
| `_check_sale_line_type` | `project_project.py` 161-167 | `checkSaleLineType` | **Ported, verified** by `project-pricing.test.ts` (both messages). |
| `write` | `project_project.py` 169-175 | `shouldClearTaskTimesheetSoLine` | **Partly ported**: the decision to clear the task timesheet sale lines. The write is the caller's. Odoo case: `test_remove_so_line_upon_change_project`. |
| `_update_timesheets_sale_line_id` | `project_project.py` 177-198 | `selectTimesheetsForSaleLineUpdate`, `planTimesheetSaleLineAssignments` | **Ported, verified** by `project-timesheet-lines.test.ts`: read-group selection, updatable filter, employee grouping and per-mapping reassignment. Odoo case: `test_update_sol_when_modifying_employee_mapping`. |
| `action_view_timesheet` | `project_project.py` 200-223 | none | **Out of scope**: UI action. |
| `action_billable_time_button` | `project_project.py` 225-235 | none | **Out of scope**: UI action. |
| `action_project_timesheets` | `project_project.py` 237-249 | none | **Out of scope**: view context. |
| `_get_sale_order_items_query` | `project_project.py` 251-294 | none | **Gap**: a SQL query joining project order items, timesheet sale lines and employee mappings. This package has no SQL layer; the query is not executed here. |
| `_get_template_default_context_whitelist` | `project_project.py` 296-300 | `getTemplateDefaultContextWhitelist` | **Ported, verified** by `project-pricing.test.ts`. |
| `_get_processed_analytic_account_vals` | `project_project.py` 302-311 | `computeAnalyticAccountCompanyId` | **Ported, verified** by `project-pricing.test.ts`. Odoo case: `test_project_creation_timesheet_account_companies`. |

### `project.sale.line.employee.map`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_domain_sale_line_id` | `project_sale_line_employee_map.py` 12-22 | none | **Gap**: a domain composed of the sale line service/sellable domains and the partner `parent_of` alternatives. The external domains are not in this repo. The partner-matching decision is in `computeMappingSaleLineId`. |
| Fields, related fields and the `UNIQUE(project_id, employee_id)` constraint | `project_sale_line_employee_map.py` 24-46 | `EMPLOYEE_MAPPING_UNIQUENESS_ERROR` | **Out of scope**: schema and SQL constraint. The message is exposed as a constant. |
| `_compute_existing_employee_ids` | `project_sale_line_employee_map.py` 48-55 | `computeExistingEmployeeIds` | **Ported, verified** by `employee-map.test.ts`. |
| `_compute_sale_line_id` | `project_sale_line_employee_map.py` 57-64 | `computeMappingSaleLineId` | **Ported, verified** by `employee-map.test.ts`. Odoo case: `test_customer_change_in_project`. |
| `_compute_price_unit` | `project_sale_line_employee_map.py` 66-72 | `computeMappingPriceUnit` | **Ported, verified** by `employee-map.test.ts`. |
| `_compute_currency_id` | `project_sale_line_employee_map.py` 74-77 | `computeMappingCurrencyId` | **Ported, verified** by `employee-map.test.ts`. |
| `_compute_cost` | `project_sale_line_employee_map.py` 79-84 | `computeMappingCost` | **Ported, verified** by `employee-map.test.ts`. Odoo case: `test_compute_cost_in_employee_mappings`. |
| `_get_working_hours_per_calendar` | `project_sale_line_employee_map.py` 86-101 | `getWorkingHoursPerCalendar` | **Ported, verified** by `employee-map.test.ts`. |
| `_compute_display_cost` | `project_sale_line_employee_map.py` 103-113 | `computeDisplayCost` | **Ported, verified** by `employee-map.test.ts`. |
| `_inverse_display_cost` | `project_sale_line_employee_map.py` 115-123 | `inverseDisplayCost` | **Ported, verified** by `employee-map.test.ts`. |
| `_compute_is_cost_changed` | `project_sale_line_employee_map.py` 125-128 | `computeIsCostChanged` | **Ported, verified** by `employee-map.test.ts`. |
| `create` | `project_sale_line_employee_map.py` 130-137 | `planProjectPartnerFromMapping` | **Partly ported**: the project partner plan. The create is the caller's. Odoo case: `test_project_form_view`. |
| `write` | `project_sale_line_employee_map.py` 139-142 | none | **Out of scope**: DML. |
| `_update_project_timesheet` | `project_sale_line_employee_map.py` 144-145 | none | **Out of scope**: wiring that calls the ported project plan `planTimesheetSaleLineAssignments`. |

### `project.task`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_partner_id` | `project_task.py` 10-19 | `getDefaultPartnerId` | **Ported, verified** by `task-sale-line.test.ts`. Odoo case: `test_billing_employee_rate`. |
| `_get_portal_timesheet_domain` | `project_task.py` 21-25 | `getTaskPortalTimesheetDomain` | **Ported, verified** by `timesheet-domains.test.ts`. |
| `sale_order_id`, `pricing_type`, `is_project_map_empty`, `has_multi_sol`, `timesheet_product_id`, `remaining_hours_so`, `remaining_hours_available`, `last_sol_of_customer` fields | `project_task.py` 28-35 | none | **Out of scope**: schema, domains and related fields. |
| `TASK_PORTAL_READABLE_FIELDS` | `project_task.py` 37-42 | `getTaskPortalReadableFields` | **Ported, verified** by `task-sale-line.test.ts`. |
| `_compute_remaining_hours_so` | `project_task.py` 44-63 | `computeRemainingHoursSo` | **Ported, verified** by `task-sale-line.test.ts` (consume, give back, draft, unrelated timesheet, UoM conversion). Odoo case: `test_remaining_hours_prepaid_services`. |
| `_search_remaining_hours_so` | `project_task.py` 65-72 | `searchRemainingHoursSo`, `isNegativeOperator` | **Ported, verified** by `task-sale-line.test.ts`. |
| `_compute_last_sol_of_customer` | `project_task.py` 74-84 | `getLastSolOfCustomerDomain` | **Partly ported**: the domain and its branches. The per-domain cache and search are the caller's. |
| `_inverse_partner_id` | `project_task.py` 86-93 | `computeSaleLineFromLastSol` | **Ported, verified** by `task-sale-line.test.ts`; portal/sudo is the caller's. |
| `_compute_sale_line` | `project_task.py` 95-100 | `computeSaleLineFromLastSol` | **Ported, verified** by `task-sale-line.test.ts`. |
| `_compute_is_project_map_empty` | `project_task.py` 102-105 | `computeIsProjectMapEmpty` | **Ported, verified** by `task-sale-line.test.ts`. |
| `_compute_has_multi_sol` | `project_task.py` 107-110 | `computeHasMultiSol` | **Ported, verified** by `task-sale-line.test.ts`. |
| `_get_domain_effective_hours` | `project_task.py` 112-120 | `getTaskEffectiveHoursDomain` | **Ported, verified** by `timesheet-domains.test.ts`. |
| `_get_last_sol_of_customer_domain` | `project_task.py` 122-139 | `getLastSolOfCustomerDomain` | **Ported, verified** by `task-sale-line.test.ts`. Odoo case: `test_compute_last_sol_of_customer_with_list_domain`. |
| `_get_timesheet` | `project_task.py` 141-144 | `getNotBilledTimesheets` | **Ported, verified** by `task-sale-line.test.ts`. |
| `_get_action_view_so_ids` | `project_task.py` 146-147 | `getActionViewSoIds` | **Ported, verified** by `task-sale-line.test.ts`. |

### `sale.order.line`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `qty_delivered_method`, `analytic_line_ids`, `remaining_hours_available`, `remaining_hours`, `has_displayed_warning_upsell`, `timesheet_ids` fields | `sale_order_line.py` 10-15 | none | **Out of scope**: schema and domains. |
| `_compute_display_name` | `sale_order_line.py` 17-44 | `computeSaleLineDisplayName` | **Ported, verified** by `sale-order-line.test.ts` (hours, negative hours, formatted context, days, disabled contexts, other encoding). Odoo case: `test_prepaid_pack_remaining_hours_rounding` checks "-2h". |
| `_compute_remaining_hours_available` | `sale_order_line.py` 46-51 | `computeRemainingHoursAvailable` | **Ported, verified** by `sale-order-line.test.ts`. Odoo case: `test_remaining_hours_recomputation`. |
| `_compute_remaining_hours` | `sale_order_line.py` 53-61 | `computeRemainingHours` | **Ported, verified** by `sale-order-line.test.ts`. Odoo case: `test_remaining_hours_prepaid_services`. |
| `_compute_qty_delivered` | `sale_order_line.py` 63-65 | none | **Out of scope**: only depends; the base compute is in sale. |
| `_prepare_qty_delivered` | `sale_order_line.py` 67-74 | `aggregateDeliveredQuantities` | **Partly ported**: the base plus mapping sum. The domain, search and mapping are the caller's. Odoo case: `test_analytic_lines_and_timesheets_aggregates_delivered_qty`. |
| `_timesheet_compute_delivered_quantity_domain` | `sale_order_line.py` 76-81 | `getTimesheetDeliveredQuantityDomain` | **Ported, verified** by `timesheet-domains.test.ts`. |
| `_get_delivered_quantity_by_analytic_domain` | `sale_order_line.py` 83-92 | `getDeliveredQuantityByAnalyticDomain` | **Ported, verified** by `timesheet-domains.test.ts`. |
| `_convert_qty_company_hours` | `sale_order_line.py` 94-105 | `convertQtyCompanyHours` | **Ported, verified** by `sale-order-line.test.ts`. Odoo cases: `test_several_uom_sol_to_planned_hours`, `test_non_working_time_uom_to_hours_on_sale_order_confirmation`. |
| `_timesheet_create_project` | `sale_order_line.py` 107-144 | `computeProjectAllocatedHours` | **Ported, verified** by `sale-order-line-invoicing.test.ts` (template hours win, multi-UoM sum, unrelated UoM). The project creation and writes are the caller's. Odoo cases: `test_allocated_hours_copy`, `test_different_uom_to_hours_on_sale_order_confirmation`. |
| `_timesheet_create_project_prepare_values` | `sale_order_line.py` 146-150 | none | **Out of scope**: project creation values (`allow_billable`). |
| `_recompute_qty_to_invoice` | `sale_order_line.py` 152-198 | `getTimesheetQtyToInvoiceDomain`, `planQtyToInvoice` | **Partly ported**: the period/credit-note domain and the per-line quantity plan (credit-note clamp, zero only in a period). The search, mapping and writes are the caller's. Odoo cases: `test_partial_refund_timesheet_qty_to_invoice`, `test_period_invoice_of_an_over_invoiced_line`. |
| `_get_product_service_policy` | `sale_order_line.py` 200-202 | `getProductServicePolicy` | **Ported, verified** by `sale-order-line-invoicing.test.ts`. |
| `_is_line_reinvoicable` | `sale_order_line.py` 204-211 | `isLineReinvoicable` | **Ported, verified** by `sale-order-line-invoicing.test.ts`. Odoo case: `test_reinvoice`. |

### `sale.order`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `timesheet_count`, `timesheet_encode_uom_id`, `timesheet_total_duration`, `show_hours_recorded_button` fields | `sale_order.py` 14-19 | none | **Out of scope**: schema and related fields. |
| `_compute_timesheet_count` | `sale_order.py` 21-33 | `computeTimesheetCounts` | **Ported, verified** by `sale-order.test.ts`. |
| `_compute_timesheet_total_duration` | `sale_order.py` 35-48 | `computeTimesheetTotalDuration` | **Ported, verified** by `sale-order.test.ts`. Odoo case: `test_timesheet_hours_delivered_rounding`. |
| `_compute_field_value` | `sale_order.py` 50-67 | `shouldComputeUpsellOnInvoiceStatus`, `selectUpsellableOrders`, `planUpsellActivity` | **Partly ported**: the guard, the upsellable order selection and the activity plan. The base compute, activity creation and line writes are the caller's. Odoo cases: `test_display_upsell_warning`, `test_display_upsell_warning_multiple_times`. |
| `_compute_show_hours_recorded_button` | `sale_order.py` 69-72 | `computeShowHoursRecordedButton` | **Ported, verified** by `sale-order.test.ts`. Odoo case: `test_compute_show_timesheet_button`. |
| `create` | `sale_order.py` 74-81 | none | **Gap**: the pure guard (an employee-mapping order without a service product raises `UserError`) is not ported; the create and confirm are ORM. |
| `_get_order_with_valid_service_product` | `sale_order.py` 83-92 | `getOrderWithValidServiceProduct` | **Ported, verified** by `sale-order.test.ts`. Odoo case: `test_compute_project_and_task_button_with_ts`. |
| `_get_prepaid_service_lines_to_upsell` | `sale_order.py` 94-113 | `getPrepaidServiceLinesToUpsell` | **Ported, verified** by `sale-order.test.ts` (threshold default, explicit threshold, exclusions). Odoo cases: the four `test_display_upsell_warning*` tests. |
| `action_view_timesheet` | `sale_order.py` 115-148 | `selectDefaultSaleLine` | **Partly ported**: the default sale line selection. The action, context and domain are the caller's. |
| `_reset_has_displayed_warning_upsell_order_lines` | `sale_order.py` 150-154 | `shouldResetUpsellWarning` | **Ported, verified** by `sale-order.test.ts`. Odoo case: `test_display_upsell_warning_multiple_times`. |
| `_create_invoices` | `sale_order.py` 156-160 | none | **Out of scope**: calls the base invoice creation and the ported reset. |

### `res.config.settings`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `invoice_policy` field | `res_config_settings.py` 10 | none | **Out of scope**: transient schema. |

### Reports

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `report.project.task.user.remaining_hours_so` field | `report/project_report.py` 10 | none | **Out of scope**: report schema. |
| `_select`, `_group_by`, `_from` | `report/project_report.py` 12-25 | none | **Gap**: SQL view additions exposing the task sale line remaining hours. The value itself is covered by `computeRemainingHours` in addon-sale-timesheet and the remaining-hours helpers of addon-hr-timesheet/addon-sale. |
| `timesheets.analysis.report` fields | `report/timesheets_analysis_report.py` 11-18 | none | **Out of scope**: report schema. |
| `_selection_billable_type` | `report/timesheets_analysis_report.py` 20-21 | `selectionBillableType` | **Ported, verified** by `billable-types.test.ts` (same source selection). |
| `_table_sql` | `report/timesheets_analysis_report.py` 24-32 | `computeTimesheetMargin`, `computeNonBillableTime` | **Partly ported**: the two computed columns. The SQL wrapper is out of scope. Odoo cases: `test_timesheet_report_measures_*`. |
| `_select` | `report/timesheets_analysis_report.py` 34-49 | `computeTimesheetRevenue`, `computeBillableTime` | **Partly ported**: the revenue CASE and the billable time. The SQL joins are out of scope. Odoo cases: `test_timesheet_report_uom_difference`, `test_timesheet_report_fixed_price_rounding`, `test_timesheet_report_measures_time_and_material`, `..._prepaid_service`, `..._manual_service`, `..._milestone_service`, `..._non_billable`. |
| `_from` | `report/timesheets_analysis_report.py` 51-60 | none | **Out of scope**: SQL joins. |

### Wizard

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `date_start_invoice_timesheet`, `date_end_invoice_timesheet`, `invoicing_timesheet_enabled` fields | `wizard/sale_make_invoice_advance.py` 10-18 | none | **Out of scope**: transient schema. |
| `_compute_invoicing_timesheet_enabled` | `wizard/sale_make_invoice_advance.py` 20-31 | `computeInvoicingTimesheetEnabled` | **Ported, verified** by `sale-order-line-invoicing.test.ts`. Odoo case: `test_timesheet_invoice`. |
| `_create_invoices` | `wizard/sale_make_invoice_advance.py` 33-52 | `shouldRecomputeTimesheetQtyToInvoice` | **Partly ported**: the decision to recompute the quantities over the period and pass the date context. The base invoicing is the caller's. |

### Portal controller (`controllers/portal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_invoice_get_page_view_values` | 19-34 | `getInvoiceTimesheetDomain` | **Partly ported**: the combined portal/sale domain. The search, UoM day flag and rendering are the caller's. Odoo case: `test_sale_timesheet_linked_to_draft_sol_portal`. |
| `portal_my_tasks_invoices` | 37-59 | none | **Out of scope**: HTTP route, pager and rendering. |
| `_get_searchbar_inputs` | 62-66 | `getSearchbarInputs` | **Ported, verified** by `portal.test.ts`. |
| `_get_searchbar_groupby` | 68-72 | `getSearchbarGroupby` | **Ported, verified** by `portal.test.ts`. |
| `_get_search_domain` | 74-81 | `getPortalSearchDomain` | **Ported, verified** by `portal.test.ts`. |
| `_get_searchbar_sortings` | 83-87 | `getSearchbarSortings` | **Ported, verified** by `portal.test.ts`. |
| `_task_get_page_view_values` | 89-120 | `getSaleOrderPortalTitle`, `getInvoicePortalLink` | **Partly ported**: the link titles and URLs. The access checks, searches and rendering are the caller's. |
| `portal_my_timesheets` | 122-125 | none | **Out of scope**: route default (`groupby='so_line'`). |
| `_sale_order_get_page_view_values` | 128-140 | `getSaleOrderTimesheetDomain` | **Partly ported**: the order-line timesheet domain. The search count is the caller's. Odoo case: `test_portal_sale_order_timesheet_visibility`. |

### JavaScript and hooks

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SoLineField.m2oProps.update` | `static/src/components/so_line_field/so_line_field.js` 18-29 | `shouldMarkSoLineEdited` | **Ported, verified** by `misc.test.ts`. The component and registry are out of scope. |
| Assets, views, tours, QWeb and translations | `__manifest__.py`, `static/tests/`, `views/`, `report/*.xml`, `i18n/` | none | **Out of scope**: browser services, assets and templates. |
| `uninstall_hook` | `__init__.py` 9-14 | none | **Out of scope**: reactivates two security rules. |
| `_sale_timesheet_post_init` | `__init__.py` 16-43 | `selectPostInitProducts`, `selectPostInitTimesheets` | **Partly ported**: the product and timesheet selections. The writes and recomputes are the caller's. |

## Gaps

Not ported, in order of what would be most useful next:

- `_domain_so_line` (`account_analytic_line.py` 13-23) and
  `_domain_sale_line_id` (`project_sale_line_employee_map.py` 12-22): both
  compose domains from sale/sale_project helpers that are not in this repo
  (`_sellable_lines_domain`, `_domain_sale_line_service`). A future sale_project
  port would let them be expressed as pure domain composition.
- `_get_sale_order_items_query` (`project_project.py` 251-294): the SQL union
  of project order items, timesheet sale lines and employee mapping sale lines.
  This package has no SQL layer.
- `report.project.task.user` (`report/project_report.py` 12-25): the SQL view
  additions. The value is the task sale line remaining hours, already covered
  by the ported remaining-hours helpers.
- `timesheets.analysis.report._from` (`report/timesheets_analysis_report.py`
  51-60): the SQL joins. The computed columns are ported.
- `sale.order.create` (`sale_order.py` 74-81): the pure guard that raises when
  an employee-mapping order has no service product is not ported.
- `sale.order.line._timesheet_create_project_prepare_values`
  (`sale_order_line.py` 146-150): the project values (`allow_billable`); only
  the allocated hours plan is ported.
- `invoice_policy` settings field and the schema-only field declarations are
  deliberately absent: this package has no models.

Approximations and unknowns:

- `pythonRound` applies half-to-even to the decimal expansion. Python rounds
  the exact binary value, so inputs that sit just below a half (2.675) can
  differ. The callers only round values already produced at a UoM precision,
  and the Odoo cases exercised here (`test_timesheet_hours_delivered_rounding`)
  are unaffected.
- `checkTimesheetCanBeBilled` returns false for an empty sale line. Odoo's
  recordset membership would treat the empty recordset as contained in any
  recordset, so Odoo can return true there. No Odoo test covers the empty
  case; the port follows the method's intent.
- `getActionViewSoIds` returns first-seen order; Odoo builds `list(set(...))`,
  whose order is unspecified.
- `computeHasMultiSol` compares the distinct timesheet sale lines with the
  task sale line as sets, mirroring recordset equality. Odoo test coverage is
  indirect.
- `getOrderWithValidServiceProduct` returns unique order ids in first-seen
  order; Odoo reads `order_id:array_agg` and takes the first aggregate.
- `computeDisplayCost` and `inverseDisplayCost` fall back to 1 hour for a
  missing calendar, as Odoo's `dict.get(..., 1)`.
- The day display name uses JavaScript `toFixed(2)`; Python's `:.02f` can
  differ on exact binary halves.
- Multi-company values (allowed companies, current company) are inputs, not
  read from an environment.
- Translations: all messages and labels are English.

## Intentional differences

- Odoo's `False` is `null` for many2one ids, `false` inside domains; ids are
  `bigint`.
- Recordsets become ordered arrays and maps; searches and read groups are
  caller inputs.
- Methods are split into functions taking plain values; each returns a value,
  a domain, a plan or a decision instead of writing.
- UoM reference checks need the resolved `parent_path`, which the caller
  supplies on `TimesheetUom`; without it only identity matches
  (`sharesUomReference`).

## Evidence

Reference: `odoo-old/addons/sale_timesheet/` at `67611077d3ee`
(`models/`, `report/`, `wizard/`, `controllers/portal.py`,
`static/src/components/so_line_field/so_line_field.js`, `tests/`).
Rewrite tests: `packages/addon-sale-timesheet/tests/` (17 files, 183 tests).
