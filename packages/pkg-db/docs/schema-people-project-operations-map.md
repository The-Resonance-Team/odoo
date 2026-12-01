# People, projects and operations storage map (slice S7)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S7 of the port stack: `fleet`, `gamification`, `lunch`, `hr`, `project`, `hr_expense`, `hr_recruitment`, `hr_skills`,
`hr_work_entry`, `hr_timesheet` and the small addons that extend them, up to tier 9. It stores data only. It does not
compute payroll or leave, rank candidates, schedule tasks, track time or run a challenge. A mapped field does not
establish import support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python AST:
  `addons/fleet`, `gamification`, `lunch`, `hr`, `project`, `hr_expense`, `hr_recruitment`, `hr_skills`, `hr_work_entry`,
  `hr_timesheet` and the sidecar addons listed below.
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`. Column set, nullability and storage type of every
  ported column come from it.
- Scope: S7 rows of `05-addon-order.csv` (local workflow notes, not committed). Addons at tier 10 and above are deferred (below).
- Not verified: no reference database was built for this slice, so constraint and index names are not compared with a
  real Odoo catalog.

## Ported (109 tables, 42 sidecars)

Column counts include `id` and the audit pair for tables with an `id`, and exclude the key column for sidecars. No column
was added in place to an existing table: columns that S7 addons declare on existing tables (`res_company`,
`account_analytic_line`, `stock_picking_batch` and others) are sidecars (ADR 0006).

| Odoo model or table | Rewrite model | Addon (tier) | Kind |
| --- | --- | --- | --- |
| `fleet.service.type` | `FleetServiceType` | fleet (5) | Table with an `id`, 6 columns |
| `fleet.vehicle` | `FleetVehicle` | fleet (5) | Table with an `id`, 46 columns |
| `fleet.vehicle.assignation.log` | `FleetVehicleAssignationLog` | fleet (5) | Table with an `id`, 7 columns |
| `fleet.vehicle.log.contract` | `FleetVehicleLogContract` | fleet (5) | Table with an `id`, 19 columns |
| `fleet.vehicle.log.services` | `FleetVehicleLogServices` | fleet (5) | Table with an `id`, 20 columns |
| `fleet.vehicle.model` | `FleetVehicleModel` | fleet (5) | Table with an `id`, 24 columns |
| `fleet.vehicle.model.brand` | `FleetVehicleModelBrand` | fleet (5) | Table with an `id`, 6 columns |
| `fleet.vehicle.model.category` | `FleetVehicleModelCategory` | fleet (5) | Table with an `id`, 5 columns |
| `fleet.vehicle.odometer` | `FleetVehicleOdometer` | fleet (5) | Table with an `id`, 8 columns |
| `fleet.vehicle.state` | `FleetVehicleState` | fleet (5) | Table with an `id`, 6 columns |
| `fleet.vehicle.tag` | `FleetVehicleTag` | fleet (5) | Table with an `id`, 5 columns |
| `fleet_service_type_fleet_vehicle_log_contract_rel` | `FleetServiceTypeFleetVehicleLogContract` | fleet (5) | Relation table, 2 columns |
| `fleet_vehicle_model_vendors` | `FleetVehicleModelVendors` | fleet (5) | Relation table, 2 columns |
| `fleet_vehicle_vehicle_tag_rel` | `FleetVehicleVehicleTag` | fleet (5) | Relation table, 2 columns |
| `badge_unlocked_definition_rel` | `BadgeUnlockedDefinition` | gamification (5) | Relation table, 2 columns |
| `gamification.badge` | `GamificationBadge` | gamification (5) | Table with an `id`, 10 columns |
| `gamification.badge.user` | `GamificationBadgeUser` | gamification (5) | Table with an `id`, 9 columns |
| `gamification.challenge` | `GamificationChallenge` | gamification (5) | Table with an `id`, 25 columns |
| `gamification.challenge.line` | `GamificationChallengeLine` | gamification (5) | Table with an `id`, 7 columns |
| `gamification.goal` | `GamificationGoal` | gamification (5) | Table with an `id`, 16 columns |
| `gamification.goal.definition` | `GamificationGoalDefinition` | gamification (5) | Table with an `id`, 20 columns |
| `gamification.karma.rank` | `GamificationKarmaRank` | gamification (5) | Table with an `id`, 7 columns |
| `gamification.karma.tracking` | `GamificationKarmaTracking` | gamification (5) | Table with an `id`, 11 columns |
| `gamification_badge_rule_badge_rel` | `GamificationBadgeRuleBadge` | gamification (5) | Relation table, 2 columns |
| `gamification_challenge_users_rel` | `GamificationChallengeUsers` | gamification (5) | Relation table, 2 columns |
| `gamification_invited_user_ids_rel` | `GamificationInvitedUserIds` | gamification (5) | Relation table, 2 columns |
| `rel_badge_auth_users` | `RelBadgeAuthUsers` | gamification (5) | Relation table, 2 columns |
| `res_users` | `UserGamification` | gamification (5) | Sidecar, 3 columns |
| `lunch.alert` | `LunchAlert` | lunch (5) | Table with an `id`, 19 columns |
| `lunch.cashmove` | `LunchCashmove` | lunch (5) | Table with an `id`, 8 columns |
| `lunch.location` | `LunchLocation` | lunch (5) | Table with an `id`, 6 columns |
| `lunch.order` | `LunchOrder` | lunch (5) | Table with an `id`, 18 columns |
| `lunch.product` | `LunchProduct` | lunch (5) | Table with an `id`, 11 columns |
| `lunch.product.category` | `LunchProductCategory` | lunch (5) | Table with an `id`, 6 columns |
| `lunch.supplier` | `LunchSupplier` | lunch (5) | Table with an `id`, 26 columns |
| `lunch.topping` | `LunchTopping` | lunch (5) | Table with an `id`, 8 columns |
| `lunch_alert_lunch_location_rel` | `LunchAlertLunchLocation` | lunch (5) | Relation table, 2 columns |
| `lunch_location_lunch_supplier_rel` | `LunchLocationLunchSupplier` | lunch (5) | Relation table, 2 columns |
| `lunch_order_topping` | `LunchOrderTopping` | lunch (5) | Relation table, 2 columns |
| `lunch_product_favorite_user_rel` | `LunchProductFavoriteUser` | lunch (5) | Relation table, 2 columns |
| `res_company` | `CompanyLunch` | lunch (5) | Sidecar, 2 columns |
| `res_users` | `UserLunch` | lunch (5) | Sidecar, 1 columns |
| `maintenance_equipment` | `MaintenanceEquipmentFleetMaintenance` | fleet_maintenance (6) | Sidecar, 1 columns |
| `discuss_channel_hr_department_rel` | `DiscussChannelHrDepartment` | hr (8) | Relation table, 2 columns |
| `employee_bank_account_rel` | `EmployeeBankAccount` | hr (8) | Relation table, 2 columns |
| `employee_category_rel` | `EmployeeCategory` | hr (8) | Relation table, 2 columns |
| `hr.department` | `HrDepartment` | hr (8) | Table with an `id`, 12 columns |
| `hr.departure.reason` | `HrDepartureReason` | hr (8) | Table with an `id`, 7 columns |
| `hr.employee` | `HrEmployee` | hr (8) | Table with an `id`, 53 columns |
| `hr.employee.category` | `HrEmployeeCategory` | hr (8) | Table with an `id`, 5 columns |
| `hr.employee.departure` | `HrEmployeeDeparture` | hr (8) | Table with an `id`, 11 columns |
| `hr.employee.location` | `HrEmployeeLocation` | hr (8) | Table with an `id`, 6 columns |
| `hr.employee.type` | `HrEmployeeType` | hr (8) | Table with an `id`, 8 columns |
| `hr.job` | `HrJob` | hr (8) | Table with an `id`, 13 columns |
| `hr.payroll.structure.type` | `HrPayrollStructureType` | hr (8) | Table with an `id`, 6 columns |
| `hr.version` | `HrVersion` | hr (8) | Table with an `id`, 46 columns |
| `hr.work.location` | `HrWorkLocation` | hr (8) | Table with an `id`, 9 columns |
| `mail_activity_plan` | `MailActivityPlanHr` | hr (8) | Sidecar, 1 columns |
| `res_company` | `CompanyHr` | hr (8) | Sidecar, 9 columns |
| `res_partner` | `PartnerHr` | hr (8) | Sidecar, 1 columns |
| `digest_digest` | `DigestDigestProject` | project (8) | Sidecar, 1 columns |
| `project.collaborator` | `ProjectCollaborator` | project (8) | Table with an `id`, 6 columns |
| `project.milestone` | `ProjectMilestone` | project (8) | Table with an `id`, 9 columns |
| `project.project` | `ProjectProject` | project (8) | Table with an `id`, 27 columns |
| `project.project.stage` | `ProjectProjectStage` | project (8) | Table with an `id`, 10 columns |
| `project.role` | `ProjectRole` | project (8) | Table with an `id`, 7 columns |
| `project.tags` | `ProjectTags` | project (8) | Table with an `id`, 5 columns |
| `project.task` | `ProjectTask` | project (8) | Table with an `id`, 34 columns |
| `project.task.recurrence` | `ProjectTaskRecurrence` | project (8) | Table with an `id`, 7 columns |
| `project.task.stage.personal` | `ProjectTaskStagePersonal` | project (8) | Table with an `id`, 6 columns |
| `project.task.type` | `ProjectTaskType` | project (8) | Table with an `id`, 16 columns |
| `project.update` | `ProjectUpdate` | project (8) | Table with an `id`, 12 columns |
| `project_allowed_internal_users_rel` | `ProjectAllowedInternalUsers` | project (8) | Relation table, 2 columns |
| `project_favorite_user_rel` | `ProjectFavoriteUser` | project (8) | Relation table, 2 columns |
| `project_project_project_tags_rel` | `ProjectProjectProjectTags` | project (8) | Relation table, 2 columns |
| `project_role_project_task_rel` | `ProjectRoleProjectTask` | project (8) | Relation table, 2 columns |
| `project_role_res_users_rel` | `ProjectRoleResUsers` | project (8) | Relation table, 2 columns |
| `project_tags_project_task_rel` | `ProjectTagsProjectTask` | project (8) | Relation table, 2 columns |
| `project_task_type_rel` | `ProjectTaskTypeLink` | project (8) | Relation table, 2 columns |
| `task_dependencies_rel` | `TaskDependencies` | project (8) | Relation table, 2 columns |
| `account_account` | `AccountAccountAccountFleet` | account_fleet (9) | Sidecar, 1 columns |
| `account_move_line` | `AccountMoveLineAccountFleet` | account_fleet (9) | Sidecar, 1 columns |
| `fleet_vehicle_log_services` | `FleetVehicleLogServicesAccountFleet` | account_fleet (9) | Sidecar, 1 columns |
| `hr_version` | `HrVersionHrAddressExtended` | hr_address_extended (9) | Sidecar, 1 columns |
| `account_move_line` | `AccountMoveLineHrExpense` | hr_expense (9) | Sidecar, 1 columns |
| `account_payment_method_line_res_company_rel` | `AccountPaymentMethodLineResCompany` | hr_expense (9) | Relation table, 2 columns |
| `hr.expense` | `HrExpense` | hr_expense (9) | Table with an `id`, 34 columns |
| `hr.expense.product.job.position.limit` | `HrExpenseProductJobPositionLimit` | hr_expense (9) | Table with an `id`, 6 columns |
| `hr_employee` | `HrEmployeeHrExpense` | hr_expense (9) | Sidecar, 1 columns |
| `hr_expense_product_job_position_limit_hr_job_rel` | `HrExpenseProductJobPositionLimitHrJob` | hr_expense (9) | Relation table, 2 columns |
| `product_template` | `ProductTemplateHrExpense` | hr_expense (9) | Sidecar, 1 columns |
| `res_company` | `CompanyHrExpense` | hr_expense (9) | Sidecar, 1 columns |
| `fleet_vehicle` | `FleetVehicleHrFleet` | hr_fleet (9) | Sidecar, 2 columns |
| `fleet_vehicle_assignation_log` | `FleetVehicleAssignationLogHrFleet` | hr_fleet (9) | Sidecar, 1 columns |
| `fleet_vehicle_log_services` | `FleetVehicleLogServicesHrFleet` | hr_fleet (9) | Sidecar, 1 columns |
| `gamification_badge_user` | `GamificationBadgeUserHrGamification` | hr_gamification (9) | Sidecar, 1 columns |
| `maintenance_equipment` | `MaintenanceEquipmentHrMaintenance` | hr_maintenance (9) | Sidecar, 2 columns |
| `maintenance_request` | `MaintenanceRequestHrMaintenance` | hr_maintenance (9) | Sidecar, 1 columns |
| `calendar_event` | `CalendarEventHrRecruitment` | hr_recruitment (9) | Sidecar, 1 columns |
| `digest_digest` | `DigestDigestHrRecruitment` | hr_recruitment (9) | Sidecar, 1 columns |
| `hr.applicant` | `HrApplicant` | hr_recruitment (9) | Table with an `id`, 42 columns |
| `hr.applicant.category` | `HrApplicantCategory` | hr_recruitment (9) | Table with an `id`, 5 columns |
| `hr.applicant.refuse.reason` | `HrApplicantRefuseReason` | hr_recruitment (9) | Table with an `id`, 7 columns |
| `hr.job.platform` | `HrJobPlatform` | hr_recruitment (9) | Table with an `id`, 6 columns |
| `hr.job.tag` | `HrJobTag` | hr_recruitment (9) | Table with an `id`, 5 columns |
| `hr.recruitment.degree` | `HrRecruitmentDegree` | hr_recruitment (9) | Table with an `id`, 6 columns |
| `hr.recruitment.source` | `HrRecruitmentSource` | hr_recruitment (9) | Table with an `id`, 8 columns |
| `hr.recruitment.stage` | `HrRecruitmentStage` | hr_recruitment (9) | Table with an `id`, 11 columns |
| `hr.talent.pool` | `HrTalentPool` | hr_recruitment (9) | Table with an `id`, 9 columns |
| `hr_applicant_category_hr_talent_pool_rel` | `HrApplicantCategoryHrTalentPool` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_applicant_hr_applicant_category_rel` | `HrApplicantHrApplicantCategory` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_applicant_hr_talent_pool_rel` | `HrApplicantHrTalentPool` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_applicant_res_users_interviewers_rel` | `HrApplicantResUsersInterviewers` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_job` | `HrJobHrRecruitment` | hr_recruitment (9) | Sidecar, 11 columns |
| `hr_job_extended_interviewer_res_users` | `HrJobExtendedInterviewerResUsers` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_job_hr_job_tag_rel` | `HrJobHrJobTag` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_job_hr_recruitment_stage_rel` | `HrJobHrRecruitmentStage` | hr_recruitment (9) | Relation table, 2 columns |
| `hr_job_res_users_rel` | `HrJobResUsers` | hr_recruitment (9) | Relation table, 2 columns |
| `job_favorite_recruiter_rel` | `JobFavoriteRecruiter` | hr_recruitment (9) | Relation table, 2 columns |
| `res_company` | `CompanyHrRecruitment` | hr_recruitment (9) | Sidecar, 2 columns |
| `hr.employee.skill` | `HrEmployeeSkill` | hr_skills (9) | Table with an `id`, 10 columns |
| `hr.job.skill` | `HrJobSkill` | hr_skills (9) | Table with an `id`, 10 columns |
| `hr.resume.line` | `HrResumeLine` | hr_skills (9) | Table with an `id`, 14 columns |
| `hr.resume.line.type` | `HrResumeLineType` | hr_skills (9) | Table with an `id`, 7 columns |
| `hr.skill` | `HrSkill` | hr_skills (9) | Table with an `id`, 6 columns |
| `hr.skill.level` | `HrSkillLevel` | hr_skills (9) | Table with an `id`, 7 columns |
| `hr.skill.type` | `HrSkillType` | hr_skills (9) | Table with an `id`, 9 columns |
| `hr_employee_hr_skill_rel` | `HrEmployeeHrSkill` | hr_skills (9) | Relation table, 2 columns |
| `hr_job_hr_skill_rel` | `HrJobHrSkill` | hr_skills (9) | Relation table, 2 columns |
| `account.analytic.line.calendar.employee` | `AccountAnalyticLineCalendarEmployee` | hr_timesheet (9) | Table with an `id`, 7 columns |
| `account_analytic_line` | `AccountAnalyticLineHrTimesheet` | hr_timesheet (9) | Sidecar, 7 columns |
| `project_project` | `ProjectProjectHrTimesheet` | hr_timesheet (9) | Sidecar, 2 columns |
| `project_task` | `ProjectTaskHrTimesheet` | hr_timesheet (9) | Sidecar, 6 columns |
| `project_update` | `ProjectUpdateHrTimesheet` | hr_timesheet (9) | Sidecar, 3 columns |
| `res_company` | `CompanyHrTimesheet` | hr_timesheet (9) | Sidecar, 3 columns |
| `uom_uom` | `UnitOfMeasureHrTimesheet` | hr_timesheet (9) | Sidecar, 1 columns |
| `hr.time.rule` | `HrTimeRule` | hr_work_entry (9) | Table with an `id`, 31 columns |
| `hr.user.work.entry.employee` | `HrUserWorkEntryEmployee` | hr_work_entry (9) | Table with an `id`, 7 columns |
| `hr.work.entry.type` | `HrWorkEntryType` | hr_work_entry (9) | Table with an `id`, 15 columns |
| `hr_employee` | `HrEmployeeHrWorkEntry` | hr_work_entry (9) | Sidecar, 1 columns |
| `hr_time_rule_condition_work_entry_type_rel` | `HrTimeRuleConditionWorkEntryType` | hr_work_entry (9) | Relation table, 2 columns |
| `res_company` | `CompanyHrWorkEntry` | hr_work_entry (9) | Sidecar, 1 columns |
| `resource_calendar_attendance` | `ResourceCalendarAttendanceHrWorkEntry` | hr_work_entry (9) | Sidecar, 1 columns |
| `resource_calendar_leaves` | `ResourceCalendarLeavesHrWorkEntry` | hr_work_entry (9) | Sidecar, 1 columns |
| `project_project_stage` | `ProjectProjectStageProjectSms` | project_sms (9) | Sidecar, 1 columns |
| `project_task_type` | `ProjectTaskTypeProjectSms` | project_sms (9) | Sidecar, 1 columns |
| `stock_picking` | `StockPickingProjectStock` | project_stock (9) | Sidecar, 1 columns |
| `dock_location_stock_picking_type_rel` | `DockLocationStockPickingType` | stock_fleet (9) | Relation table, 2 columns |
| `fleet_vehicle_model_category` | `FleetVehicleModelCategoryStockFleet` | stock_fleet (9) | Sidecar, 2 columns |
| `stock_picking_batch` | `StockPickingBatchStockFleet` | stock_fleet (9) | Sidecar, 5 columns |
| `stock_picking_type` | `StockPickingTypeStockFleet` | stock_fleet (9) | Sidecar, 2 columns |

## Historical scope and current omissions

### Historical tier-10+ deferral inventory (17 tables)

Update (S11): migration tiers are zero-padded (`t01_`, `t10_`), resolving the ordering problem. Later-family maps and `docs/DIFF.md` record which items were ported and which remain deferred.

Historical deferral from S7: migration ordering was resolved in S11 with zero-padded directories. Later families
port some listed addons, including S17; this section records the original S7 scope boundary (252 report rows). `hr_holidays`,
`hr_attendance`, `pos_hr`, `sale_timesheet` and the `project_*` bridges are part of this historical S7 inventory.
S17 and other later family maps record the subsequent schema; remaining omissions are tracked in `docs/DIFF.md` and
are not waiting on tier-ordering work.

| Addon (tier) | Tables |
| --- | --- |
| hr_attendance (10) | `hr_attendance` |
| hr_holidays (10) | `hr_department_hr_leave_mandatory_day_rel`, `hr_job_hr_leave_mandatory_day_rel`, `hr_leave`, `hr_leave_accrual_level`, `hr_leave_accrual_plan`, `hr_leave_allocation`, `hr_leave_mandatory_day`, `hr_time_rule_allocation_log` |
| hr_recruitment_skills (10) | `hr_applicant_hr_skill_rel`, `hr_applicant_skill` |
| pos_hr (10) | `hr_employee_pos_session_rel`, `pos_hr_cashier_employee_hr_employee`, `pos_hr_manager_employee_hr_employee`, `pos_hr_restrictive_employee_hr_employee`, `pos_hr_supervised_employee_hr_employee` |
| sale_timesheet (14) | `project_sale_line_employee_map` |

Tableless addons also appeared in this S7 deferral inventory; later-family maps and `docs/DIFF.md` record current port status: `crm_sale_project`, `gamification_sale_crm`, `hr_calendar_google`, `hr_holidays_attendance`, `hr_presence`, `hr_recruitment_sms`, `hr_timesheet_attendance`, `pos_hr_restaurant`, `project_hr_expense`, `project_hr_skills`, `project_mrp`, `project_mrp_account`, `project_mrp_sale`, `project_mrp_stock_landed_costs`, `project_purchase`, `project_purchase_stock`, `project_sale_expense`, `project_stock_account`, `project_stock_landed_costs`, `project_timesheet_holidays`, `sale_expense`, `sale_expense_margin`, `sale_project`, `sale_project_margin`, `sale_project_stock`, `sale_project_stock_account`, `sale_purchase_project`, `sale_timesheet_margin`, `spreadsheet_dashboard_hr_expense`, `spreadsheet_dashboard_hr_timesheet`, `spreadsheet_dashboard_pos_hr`, `spreadsheet_dashboard_pos_restaurant`, `spreadsheet_dashboard_sale_timesheet`.

### Tax-blocked: FK-dependent join table (1)

The tax-configuration rule text was not found, so the rule is not guessed. No S7 table is blocked. One join table is
skipped because its foreign key would point at the blocked `account_tax`:

- `expense_tax` (`hr_expense`).

No S7 column points at a blocked table.

### Listed by the report, absent from the live capture (2)

`hr_employee_category_res_users_rel` and `res_partner_bank_res_users_rel` (`hr`) have no table in the capture
(`c2-columns.csv`). They are not ported.

### Other columns not ported or stored under another name

- Columns of S7 tables declared by addons outside the original S7 scope (`hr_holidays`, `hr_attendance`,
  `sale_project`, `project_mrp` and others): later families ported some; current omissions are listed in `docs/DIFF.md`.
  Tier ordering is resolved.
- Columns that are not stored (computed, related or mixin bookkeeping such as `activity_*`, `message_*`, `display_name`)
  have no column in the capture and are not ported. The 30 `res_users` columns that `hr` declares as related fields to
  the employee are not stored on `res_users`.
- Trigram indexes of `project_project.name`, `project_task.name`, `hr_job.name`, `hr_applicant.email_from` and
  `hr_applicant.email_normalized`: not ported (no `pg_trgm`, S4 decision 9).

## Constraints

- 115 new CHECKs: closed selections, `jsonb` object checks on translated columns, and 17 copied from
  `models.Constraint` (see `s7/overrides.py` (local workflow notes, not committed), `CHECK_SQL`).
- 17 unique keys copied from `models.Constraint`, `models.UniqueIndex` (`fleet_vehicle.license_plate`, tag and state names,
  `project_collaborator`, `hr_employee.barcode` and `(user_id, company_id)`, `hr_job (name, company_id, department_id)`,
  `hr_version (employee_id, date_version) WHERE active`, among others).
- 3 explicit indexes beyond foreign key indexes: `project_task (is_template) WHERE is_template IS TRUE`,
  `hr_applicant (job_id, stage_id) WHERE active IS TRUE`, `lunch_order (user_id, product_id, date)`.
- `@api.constrains` rules are not ported.

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see `docs/DIFF.md` "Port stack: Q4".
