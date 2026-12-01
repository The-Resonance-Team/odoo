# HR time, attendance and skills storage map (slice S17)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S17 is the fourth family of the stack part 2. It ports the 10 addons that slices S7 and S9 deferred because their tier is 10 or above
(`hr_attendance`, `hr_holidays`, `hr_recruitment_skills`, `hr_recruitment_survey`, `hr_skills_event` and `hr_skills_survey` at tier 10;
`hr_holidays_attendance`, `hr_presence` and `project_timesheet_holidays` at tier 11; `sale_timesheet` at tier 14). The slice stores data only.
It does not compute leave balances, accruals, attendance hours, presence, skill expiry or timesheet billing, and a mapped field
does not establish import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6); credential columns hold ciphertext only (ADR 0009).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: the 10 addons of family s17 in `families.json` (local workflow notes, not committed) (tiers 10, 11 and 14).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (12)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `hr_applicant_hr_skill_rel` | `HrApplicantHrSkill` | hr_recruitment_skills (10) | 2 |
| `hr_applicant_skill` | `HrApplicantSkill` | hr_recruitment_skills (10) | 10 |
| `hr_attendance` | `HrAttendance` | hr_attendance (10) | 27 |
| `hr_department_hr_leave_mandatory_day_rel` | `HrDepartmentHrLeaveMandatoryDay` | hr_holidays (10) | 2 |
| `hr_job_hr_leave_mandatory_day_rel` | `HrJobHrLeaveMandatoryDay` | hr_holidays (10) | 2 |
| `hr_leave` | `HrLeave` | hr_holidays (10) | 31 |
| `hr_leave_accrual_level` | `HrLeaveAccrualLevel` | hr_holidays (10) | 30 |
| `hr_leave_accrual_plan` | `HrLeaveAccrualPlan` | hr_holidays (10) | 15 |
| `hr_leave_allocation` | `HrLeaveAllocation` | hr_holidays (10) | 24 |
| `hr_leave_mandatory_day` | `HrLeaveMandatoryDay` | hr_holidays (10) | 9 |
| `hr_time_rule_allocation_log` | `HrTimeRuleAllocationLog` | hr_holidays (10) | 7 |
| `project_sale_line_employee_map` | `ProjectSaleLineEmployeeMap` | sale_timesheet (14) | 10 |

## Sidecars (25, 80 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_analytic_line` | `AccountAnalyticLineProjectTimesheetHolidays` | project_timesheet_holidays (11) | 2 |
| `account_analytic_line` | `AccountAnalyticLineSaleTimesheet` | sale_timesheet (14) | 2 |
| `hr_applicant` | `HrApplicantHrRecruitmentSkills` | hr_recruitment_skills (10) | 3 |
| `hr_employee` | `HrEmployeeHrAttendance` | hr_attendance (10) | 4 |
| `hr_employee` | `HrEmployeeHrHolidays` | hr_holidays (10) | 1 |
| `hr_employee` | `HrEmployeeHrPresence` | hr_presence (11) | 4 |
| `hr_job` | `HrJobHrRecruitmentSurvey` | hr_recruitment_survey (10) | 1 |
| `hr_resume_line` | `HrResumeLineHrSkillsEvent` | hr_skills_event (10) | 1 |
| `hr_resume_line` | `HrResumeLineHrSkillsSurvey` | hr_skills_survey (10) | 2 |
| `hr_time_rule` | `HrTimeRuleHrHolidays` | hr_holidays (10) | 2 |
| `hr_version` | `HrVersionHrAttendance` | hr_attendance (10) | 1 |
| `hr_version` | `HrVersionHrHolidays` | hr_holidays (10) | 1 |
| `hr_work_entry_type` | `HrWorkEntryTypeHrHolidays` | hr_holidays (10) | 19 |
| `product_template` | `ProductTemplateSaleTimesheet` | sale_timesheet (14) | 4 |
| `project_project` | `ProjectProjectSaleTimesheet` | sale_timesheet (14) | 3 |
| `res_company` | `CompanyHrAttendance` | hr_attendance (10) | 19 |
| `res_company` | `CompanyHrHolidaysAttendance` | hr_holidays_attendance (11) | 1 |
| `res_company` | `CompanyHrPresence` | hr_presence (11) | 1 |
| `res_company` | `CompanyProjectTimesheetHolidays` | project_timesheet_holidays (11) | 1 |
| `res_users_log` | `UserLogHrPresence` | hr_presence (11) | 1 |
| `resource_calendar` | `ResourceCalendarHrHolidays` | hr_holidays (10) | 1 |
| `resource_calendar_leaves` | `ResourceCalendarLeavesHrHolidays` | hr_holidays (10) | 2 |
| `sale_order_line` | `SaleOrderLineSaleTimesheet` | sale_timesheet (14) | 2 |
| `survey_survey` | `SurveySurveyHrSkillsSurvey` | hr_skills_survey (10) | 1 |
| `survey_user_input` | `SurveyUserInputHrRecruitmentSurvey` | hr_recruitment_survey (10) | 1 |

## Not ported

- Tax-blocked (Q6): none new in this family. No table or column of the family points at `account_tax`, `account_tax_group`,
  `account_fiscal_position*` or `account_tax_repartition_line`. The 20 blocked tables and 77 columns stay untouched.
- Report rows already stored by an existing model (12): `hr_time_rule.work_entry_type_id`, `hr_version.hr_responsible_id`, `hr_work_entry_type.color` and
  `country_id`, `survey_survey.survey_type`, `hr_resume_line.course_type` and `department_id`, `account_analytic_line.task_id` and `so_line`,
  `project_project.partner_id`, `project_task.sale_order_id`, `sale_order_line.qty_delivered_method`. The addons only change defaults, domains
  or selection values of columns that earlier families already store.
- Report rows not in the live capture (3): `hr_employee.hr_icon_display`, `hr_employee.hr_responsible_id`, `res_users.leave_date_to` (not stored by Odoo).
- Columns of `hr_leave` that localization addons declare (`l10n_fr_date_to_changed`, `l10n_in_contains_sandwich_leaves`): they belong to the l10n families.
- Indexes that span a sidecar column and another table's column are not ported: `project_timesheet_holidays` `_timeoff_timesheet_idx` and
  `_is_timeoff_task_idx` on `account_analytic_line`. `hr_leave (date_to, date_from)` is ported.
- No trigram index and no secret column in this family.

## Constraints

- 46 new CHECKs: closed selections (attendance modes and state, leave state, period and duration, accrual level and plan selections, work entry type
  validation and unit selections, kiosk and barcode company selections, `expiration_status`, `billing_type`) and 11 Odoo `models.Constraint` CHECKs
  (`hr_leave` date, request date and duration checks, `hr_leave_mandatory_day` dates, five accrual level checks, `hr_work_entry_type` negative cap,
  `res_company` auto check-out time range). The last two sit on sidecar columns.
- Unique constraint: `project_sale_line_employee_map (project_id, employee_id)`. Index `hr_leave (date_to, date_from)`.
- Open selections without CHECK: accrual level `frequency` (`hr_holidays_attendance` adds `worked_hours`), the day selections (`first_day`,
  `second_day`, `yearly_day`, `carryover_day`, built in code).
- `@api.constrains` rules are not ported.
