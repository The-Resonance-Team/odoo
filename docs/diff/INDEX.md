# Odoo compatibility ledger

This index points to the canonical, evidence-backed differences and current implementation status. Storage maps document schema only; they do not establish import or behavioral parity. Update the focused ledger file for a change, and keep unknown behavior explicitly marked unknown.

## Ledger files

| File | Scope |
| --- | --- |
| [Foundation storage](foundation-storage.md) | Base, UI, mail, sales-team, UTM, stock, product and metadata storage |
| [Mail activity core](mail-activity.md) | `mail.activity` state, deadline, assignment, phone and display-name computes; `mail.activity.type` delay helpers and model-change flag |
| [Phone validation](phone-validation.md) | Phone number parse/format decisions, blacklist plans, `mail.thread.phone` computes and search decisions, activity phone helpers |
| [SMS core](sms-core.md) | `sms.sms` state mappings, tracker and send plans, queue, resend and garbage-collection decisions; `sms.template` defaults, render model, unrestricted rendering and access checks; `_message_sms` recipient resolution |
| [Base partner](base-partner.md) | Partner display name, commercial entity, address formatting and validators |
| [Base address extended](base-address-extended.md) | Street split/join helpers, `res.city` display name and `res.partner` city/country onchange decisions |
| [Calendar event core](calendar-event.md) | `calendar.event` pure computes: start/stop dates, duration, stop, date inverse, display name and privacy check, default alarm links, weekday occurrence |
| [Analytic behavior](base-analytic.md) | Analytic distribution format, parsing, normalization, validation and plan columns |
| [Currency and units](currency-uom.md) | Currency rate selection, rounding and unit conversion |
| [Vietnam localization](l10n-vn.md) | VietQR payload builder, proxy types, QR error messages and the Form 01/GTGT report structure |
| [Product master data](base-product.md) | Product template/variant fields, UoM selection, price fields and pure pricelist arithmetic |
| [Stock master data](stock-master.md) | Location hierarchy and constraints, warehouse assignment, group/resupply rules, picking move/state/date and availability |
| [Sale order behavior](sale-order.md) | Sale order and line amounts, tax totals, invoice status, name, UoM, tax ids and price unit computes |
| [Purchase order behavior](purchase-order.md) | Purchase order and line amounts, company-currency total, invoice status, bill matching, tax ids, UoM and price unit computes |
| [Account master data](account-master.md) | Account and journal codes, constraints, placeholder and parent paths, accounting date |
| [Account move line](account-move-line.md) | Currency, name, account, balance and amount-currency computes, tax lines and tax totals |
| [Account ledger](account-ledger.md) | Partner ledger opening balance, running balance and per-partner/account totals |
| [Account reports](account-reports.md) | P&L and balance-sheet aggregation, account-type split, periods and previous-period comparison |
| [Modern schema](modern-schema-rewrite.md) | Identity, timestamps, selections, schema migrations and PostgreSQL features |
| [Port stack S1–S10](schema-port-stack-s01-s10.md) | Initial port slices |
| [Port stack S11–S24](schema-port-stack-s11-s24.md) | Later port slices and cross-cutting decisions |
| [Tax storage and behavior](tax.md) | Tax schema, computation, fiscal positions, formulas, and remaining gaps |
| [Account move behavior](account-move.md) | `account.move` core fields, totals, sequences and accounting dates |
| [Account posting behavior](account-posting.md) | Posting state machine, immutable posted moves and service-layer authorization |
| [Account payment behavior](account-payments.md) | `account.payment` name, journal, company, method-line, state and signed amount computes |
| [Stock move and quant behavior](stock-move-quant.md) | `stock.move` quantity and availability computes, `stock.quant` available and inventory computes |
| [Stock reservation](stock-reservation.md) | Reservation quantities: available/reserved on gathered quants, per-quant allocation, move-line grouping and assignment decisions |
| [MRP workorder](mrp-workorder.md) | Workorder expected duration (cycle/capacity), state, remaining time, progress and time-tracking totals |
| [MRP production](mrp-production.md) | `mrp.production` core computes: product quantity, state decision, dates, components availability and raw/finished move generation |
| [MRP master data](mrp-master.md) | BoM counts, cycle and validation, workcenter capacity/load/OEE, routing durations and dependencies |
| [MRP explosion](mrp-explosion.md) | `mrp.bom` quantity explosion: phantom BoM (kit) expansion, UoM conversion and flattened component quantities |
| [MRP read service](mrp-read.md) | apps/api MRP production aggregate: applied, partial and unapplied computes, stored fields and unknowns |
| [HR master data](hr-master.md) | Department complete/display names, hierarchy and company propagation, member counts; job employee counts, recruiter, company and recruitment checks |
| [HR skills master data](hr-skills-master.md) | Skill type color/order/display/count/content check/default-level onchange/copy; skill sequence/order/display/color; skill level order/progress/default selection/exclusivity; job skill linked field, defaults and display; `hr.job` current skills, search domain and skill ids |
| [HR fleet extensions](hr-fleet.md) | Employee car count and license plates, vehicle/assignation driver employee computes and writes, purchaser employee relations, attachment preview and departure car cleanup |
| [HR recruitment master data](hr-recruitment-master.md) | Recruitment stage sequence, warning visibility, default context and defaults; refuse reason template domain, active link and defaults; category color draw and unique name; degree score range and unique name; source has-domain, alias name, defaults and domain |
| [HR recruitment applicant core](hr-recruitment-applicant.md) | `hr.applicant` contact, talent-pool, application-count, day/delay, meeting-display, status, company/department/stage/recruiter and display-name computes |
| [HR recruitment job and talent pool](hr-recruitment-job.md) | `hr.job` recruitment applicant and employee counts, extended interviewers, favorites and recruiter defaults, company partner, alias defaults, first stage and salary onchange; `hr.talent.pool` talent count, color and required-title check |
| [HR recruitment skills](hr-recruitment-skills.md) | `hr.applicant.skill` current-skills selection; `hr.applicant` skill-id union, matching/missing skills, matching scores, display name and name-search ranking, employee-skill values and the talent-pool command mapping; `hr.job` applicant matching score, display name, name-search ordering and matching-applicant/move contexts |
| [HR recruitment SMS](hr-recruitment-sms.md) | `hr.applicant` SMS composer action: the mass-send context (`default_res_ids`, `default_composition_mode`, `default_mass_keep_log`) and the action dict it returns |
| [Resource master data](resource-master.md) | Calendar full-time target, days/hours per week/day, work time rate, hours checks and attendance computes/validations |
| [HR version](hr-version.md) | `hr.version` date start/end computes, contract date and overlap checks, wage helpers and company/employee consistency |
| [HR address extended](hr-address-extended.md) | `hr_address_extended` extensions: `hr.version` private city compute and inverse plan, and the `hr.employee` private-city onchange delegation |
| [HR skills employee skills and resume lines](hr-skills-employee-resume.md) | `hr.employee.skill` current-skills selection; `hr.employee` skill, certification and current-skill computes, certification page flag and internal resume-line intervals with the access guard; `hr.resume.line` date check, URL-derived name, external URL and course color, and `_order`; `hr.resume.line.type` `_order`; `resource.resource` first-employee skill visibility; the active skill-type domain shared by `hr.employee` and `hr.employee.public` |
| [HR work entry version generation](hr-work-entry-version.md) | `hr.version` work entry values generation: default/interval/leave types, real attendances and leaves, static/flexible/attendance-based branches, date periods, merge keys and work days data by period |
| [HR work entry master data](hr-work-entry-master.md) | Work entry type code unicity and country checks, copy code, selectable flag; company default attendance type and allowed types; calendar reference hours and absence removal; attendance allowed types, display name and duration format, country check, work period; leave type defaults and copy; employee generate work entries entry point |
| [HR attendance](hr-attendance.md) | `hr.attendance` record computes and checks: day/date/color/display name, manager and own rights, allowed time types and domain, worked hours, break duration, check-in/check-out order, overlap validity and localized break proration |
| [HR presence](hr-presence.md) | `hr_presence` pure behavior: the IP/email presence check flags, the employee and public presence state, the state values and labels, the manual presence access check and write values, and the settings check trigger |
| [HR holidays attendance bridge](hr-holidays-attendance.md) | `hr_holidays_attendance` extensions: attendance write credit reversal and work entry type domains; employee month-to-date overtime and attendance-data overtime; `worked_hours` accrual frequency check/fallback/yearly gain and attendance prorata; time-rule leave display name; attendance output credit plan; version attendance interval mapping, sequence resolution, attendance work entry plan, real attendances and valid leave cuts; menu blacklist; company attendance type domain; public holiday time-rule affected employees |
| [HR expense](hr-expense.md) | `hr.expense` record computes and behavior: currency and rate, tax-included totals and tax parts through pkg-tax, job-position limits, payment method and journal, product-derived UoM/taxes/account, state, employee and approver, duplicate and same-receipt grouping, attachments, security flags, required-field and payment checks, and the submit/approve/refuse/pay/reset/cap action plans |
| [HR timesheet line](hr-timesheet-line.md) | `account.analytic.line` timesheet computes: display name, calendar display name, readonly flag, encoding UoM, partner/project/task/user/department propagation, message partners, and the hours-to-days, hourly cost, default user and amount split helpers |
| [HR timesheet applicability and helpers](hr-timesheet-applicability.md) | `account.analytic.applicability` score and plan relevance with the timesheet domain; `hr.employee` timesheet flag, display name, unlink check and action create flag; `project.project` timesheet UoM, allow flag, internal flag, remaining hours, stat values, total time, display name, analytic account selection, allow check and template toggle; calendar employee filter defaults |
| [Project timesheet holidays bridge](project-timesheet-holidays.md) | `project_timesheet_holidays` extensions: public holiday and time off timesheet values, calendar leave merging and work time per day, leave/global/employee timesheet generation plans, the timesheet readonly and protected write/unlink/create checks, the time off task computes and search, and the company time off task with its settings onchanges |
| [HR Holidays leave request core](hr-holidays-leave.md) | `hr.leave` request date bounds, duration in worked days/hours, working schedule, company/department, timezone fields and pure contract/absence/date checks |
| [Resource mixin and resource core](resource-mixin.md) | `resource.mixin` field, create and copy values, calendar reads and batch grouping; `resource.resource` defaults, timezone, calendar, flexibility and pure checks; `resource.calendar` hour computes |
| [Fleet vehicle core](fleet-vehicle.md) | `fleet.vehicle` name, odometer, service activity, model-field copy, contract reminder and search decisions, count mapping and driver plan-to-change; `fleet.vehicle.model` display name, vehicle count and CO2 unit; brand model count; category/state/tag unique-name checks; fleet `mail.activity.type` model-info override |
| [Account fleet bridge](account-fleet.md) | `account_fleet` extensions: account vehicle flag onchange, move service count and vendor-bill service plan, bill-line vehicle propagation after purchase order matching, need-vehicle and vehicle tax-matching helpers, service vehicle/amount/unlink checks, vehicle bill count, tax grouping-key vehicle fields and the automatic entry wizard vehicle propagation |
| [IAP account and service core](iap.md) | `iap.account` balance, warning threshold and alerts, account info, create name/token, domain/selection, credits fallback and config URL; `iap.service` and `iap.service.pack` display and unique checks; token hashing, server-info params/matching and service-pack values |
| [IAP mail](iap-mail.md) | `iap_mail` iap.account extension: success/error/status/no-credit bus notification payload builders; the tracked fields are storage only, and bus delivery, views, data and assets are out of scope |
| [SMS misc](sms-misc.md) | `sms` tracker state mapping, provider-error and notification update plans, SMS write; company SMS API provider; server-action name, available model, template reset, warnings and run plan; `ir.model` SMS-capable compute/search; IAP account wizard actions and account-info sender name |
| [Maintenance core](maintenance-core.md) | `maintenance.equipment.category` fold/counts/unlink, `maintenance.mixin` team/MTTR/MTBF/counts, `maintenance.equipment` display name/owner/assignment/serial/search, `maintenance.request` schedule/duration/checks/team/users/stage/recurrence/close dates/followers, `maintenance.team` dashboard counts and alias defaults |
| [HR read service](hr-read.md) | apps/api HR employee aggregate: display name, department complete/display name, job title, version company, dates, period state and contract wage |
| [HR Work Entry time rule](hr-work-entry-time-rule.md) | `hr.time.rule` computes and checks, timing windows, work intervals, period and rule evaluation, output resolution and application planning; the pure parts of `hr.time.rule.source.mixin` |
| [HR Holidays time rule and work entry type](hr-holidays-time.md) | `hr.time.rule` output merging/values and allocation credit planning; `hr.work.entry.type` fields, constraints, valid allocations, display names, balances, search helpers and expiration; the work-entry-type helpers of `hr.leave` |
| [CRM probability](crm-probability.md) | Lead probability (naive Bayes core, stage and manual override), won status, expected and recurring revenue and their date computes |
| [Mail message behavior](mail-message.md) | `mail.message` preview, author fields and resolution, tracking-values domain, notification recipient computes and message construction helpers |
| [Mail followers](mail-followers.md) | Follower display name, subscribe access decision and active filter, default/customer subtypes, subscription data filter, follower add/update diff and unsubscribe rows |
| [Mail thread posting](mail-thread.md) | `mail.thread` message computes (author, subject, parent, real author, tracking body) and the pure posting decisions: To/Cc split, subtype, author subscription and notification recipients |
| [SMS mail integration](sms-mail.md) | SMS parts of `mail.message`, `mail.notification`, `mail.thread`, `mail.followers` and `mail.scheduled.message`, plus `sms_content_to_rendered_html`: SMS error flags, sms_id resolution, recipient notif rewrite, SMS body rendering, recipient/number planning, notification plans and scheduled SMS send/edit plans |
| [Mail template](mail-template.md) | Placeholder parsing and static rendering, partner list parsing and conversion, category compute/search, field defaults, render plan and the QWeb boundary |
| [Mail read service](mail-read.md) | apps/api mail aggregate of one record: message preview and notification flags, follower display name, activity state, done date, summary, display name and delay label |
| [Calendar attendee and mail integration](calendar-attendee.md) | `calendar.attendee` state, invitation and notification decisions; `calendar.event` attendee computes and mailing helpers; `mail.activity` meeting integration; attendee details |
| [CRM master data](crm-master.md) | Stage ordering, folding and visibility; team capacity, members, alias and company checks |
| [CRM read service](crm-read.md) | apps/api CRM lead aggregate: stage/team, probability and won status, expected and prorated revenue, stored fields and unknowns |
| [CRM lead behavior](crm-lead.md) | `crm.lead` core computes: allowed companies, company currency and coherency, sales team, stage, assignment and day dates, name/contact/company fields, language, partner address, email_from and phone |
| [CRM lead conversion](crm-convert.md) | Conversion values, partner creation inputs, salesman assignment, won-stage forcing, lost reason and stage probability reset |
| [Project master data](project-master.md) | Task counters, favorite flag, milestone selection and progress, company/team-member/working-time computes, status, rating, collaborator, feature-group, stage and tag pure behavior |
| [Resource intervals](resource-intervals.md) | Interval engine, attendance date selection, days data, closest work time, unusual days and default attendances |
| [Project task behavior](project-task.md) | `project.task` core computes: project propagation and display, dependency-driven state and is-closed, personal stage, task dependencies, recurrence, elapsed working time and sub-task allocated hours |
| [HR timesheet task](hr-timesheet-task.md) | `project.task` timesheet computes: effective, remaining, total and sub-task hours, progress and overtime, allow-timesheets and allocated-hours parsing; the shared project encode UoM |
| [Resource intervals](resource-intervals.md) | Interval engine (union, intersection, difference, inversion), attendance date matching and selection, days data, closest work time and unusual days |
| [Resource intervals](resource-intervals.md) | Interval engine (union, intersection, difference, inversion), attendance date matching and selection, days data, closest work time and unusual days |
| [Calendar recurrence, alarms and user/partner extensions](calendar.md) | `calendar.recurrence` names, RRULE parse/serialize checks, rrule parameters and period starts; `calendar.alarm` duration/template/search/onchange; `calendar.alarm_manager` alert selection and notification formatting; `res.users` calendar sets, primary calendar values, selected partner ids and systray domain; `res.partner` meeting aggregation/display, attendee details and busy events |
| [Approved target differences](approved-targets.md) | Deliberate target differences |
| [Database design decisions](db-design.md) | Database architecture decisions and their status |
| [Open points and scope](open-points.md) | Unresolved questions and compatibility goals |

## Related references

- [External contract map](../CONTRACT-MAP.md)
- [Database documentation and storage maps](../../packages/pkg-db/docs/README.md)
- [Domain terminology](../../GLOSSARY-MAP.md)
- [Architecture decisions](../adr/)

`docs/DIFF.md` remains as an anchor-preserving compatibility index for older links. Add current content to the focused files above, not to that compatibility page.
| [Project miscellaneous](project-misc.md) | Milestone ordering, deadline status, task counts, completion, display name and search domain; recurrence period, next-occurrence predicate and checks; task type defaults, ordering, rating deadline, owner compute and personal-stage check; role color and user domain |
| [HR holidays allocation](hr-holidays-allocation.md) | `hr.leave.allocation` duration, dates, employee/company/department propagation, negative and state checks; `hr.leave.accrual.plan` and `hr.leave.accrual.level` pure computes, accrual dates, boundaries, caps and carry-over |
| [HR skills individual skill mixin](hr-skills-mixin.md) | `hr.individual.skill.mixin` related computes (level progress, color, level count, certification), default skill type and level selection, display name, validity warning and certification onchange, `_order` comparator, date/skill-type/skill-level checks, overlap matching and message, expire planning and create dedupe/archive selection |
| [Fleet vehicle logs, partner and settings](fleet-logs.md) | `fleet.vehicle.log.contract` name, days left, state and order; contract reminder and renewal searches; `fleet.vehicle.log.services` date check, odometer get/set and normalization; `fleet.vehicle.odometer` order, driver and log name; assignment-log order and display name; partner cars count; the `delay_alert_contract` setting |
| [HR maintenance](hr-maintenance.md) | `hr_maintenance` extensions: equipment assign fields, assigned compute and search, owner methods and handlers, track-log subtype; request employee default, owner, subscriptions and message_new; employee equipment count; departure equipment cleanup plan; the update wizard activity filter is out of scope |
| [HR skills e-learning bridge](hr-skills-slides.md) | `hr_skills_slides` extensions: employee courses completion text and courses URL action with the public delegation; resume-line course duration, channel name onchange, channel clearing and elearning color; completion hook resume-line plan; completed/subscribed/left course chatter messages, member plans and the partner employee selection |
| [HR timesheet attendance](hr-timesheet-attendance.md) | `hr_timesheet_attendance`: the attendance report menu blacklist for users without the timesheet group; the report SQL view is out of scope |
