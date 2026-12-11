# Fleet vehicle logs, partner and settings

Status of the fleet log slice (#290, part of the Fleet epic #288): the pure
behavior of `fleet.vehicle.log.contract`, `fleet.vehicle.log.services`,
`fleet.vehicle.odometer`, `fleet.vehicle.assignation.log`, the fleet
extension of `res.partner` and `res.config.settings`, plus the contract
reminder and odometer value read of `fleet.vehicle`.

The behavior lives in `packages/addon-fleet` (entry point `index.ts`,
implementation private under `lib/`). The package declares no addon
dependency; its tier-3 entry in `.dependency-cruiser.cjs` is declared for
future imports (the vehicle-core slice #289).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Ported" means the pure body is in `addon-fleet` and unit-tested from the
package entry point; it does not mean the ORM wiring, the searches, the mail
or the cron are ported. "Verified" means the listed unit tests assert the
behavior derived from the cited source; it is not a differential claim
against a running Odoo. Odoo's `addons/fleet/tests/test_send_mail.py` is not
cited: it only tests the "Mail to Driver" wizard (`fleet.vehicle.send.mail`),
which the epic keeps out of scope.

## Method mapping

### `fleet.vehicle.log.contract` (`fleet_vehicle_log_contract.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order = 'state desc,expiration_date'` | `13` | `compareContractOrder` | **Ported** as a comparator: state DESC (NULL first), then expiration ASC (NULL last). No Odoo test asserts it. |
| `compute_next_year_date` | `15-18` | `computeNextYearDate` | **Ported**: `relativedelta(years=1)`, clamping a leap day to February 28. No Odoo test; derived from the source. |
| `_compute_contract_name` | `68-74` | `computeContractName` | **Ported**: the contract type name prefixes the vehicle name; an empty vehicle name stays empty. No Odoo test; derived from the source. |
| `_compute_has_open_contract` | `76-85` | `computeHasOpenContract` | **Ported**: the (vehicle, contract type) key membership against the open contracts expiring today or later. The search and the 'today' domain value stay in the caller. No Odoo test; derived from the source. |
| `_compute_days_left` | `87-103` | `computeDaysLeft` | **Ported**: for open or expired contracts the days to expiration (0 once overdue) and whether it expires today; -1 otherwise. Evidence: `tests/fleet-log-contract.test.ts`; Odoo case `test_overdue.py:80-109` asserts a done contract has -1. |
| `_update_state` | `105-118` | `computeContractState` | **Ported**: the state a contract should have today (futur before the start, open between the bounds or open-ended, expired after), leaving done and closed alone. The `action_*` writes are the caller's. Evidence: `tests/fleet-log-contract.test.ts`; exercised by `test_overdue.py:10-109` through create. |
| `write` | `120-126` | none | **Out of scope**: ORM write, state refresh and activity rescheduling. |
| `create` | `128-133` | none | **Out of scope**: ORM create. |
| `action_close`, `action_draft`, `action_open`, `action_expire` | `135-145` | none | **Out of scope**: state writes (the state names are returned by `computeContractState`). |
| `action_done` | `147-151` | none | **Out of scope**: state write and activity unlink. |
| `action_reactivate` | `153-155` | none | **Out of scope**: state write. |
| `scheduler_manage_contract_expiration` | `157-189` | none | **Out of scope**: the cron (activity scheduling, searches and state writes). The state decision it shares with `_update_state` is ported; its search filters are not. |
| `run_scheduler` | `191-192` | none | **Out of scope**: cron entry point. |

The ticket names "cost" and "invoice counts" for this file. In the pinned Odoo
20 source neither is a compute of the contract: `amount` (`:22`),
`cost_generated` (`:58`) and `cost_frequency` (`:59-65`) are plain fields,
and no invoice or cost count field exists on the model. The only cost
arithmetic is the `fleet.vehicle.cost.report` SQL view
(`report/fleet_report.py:68-115`), **out of scope** for this slice (a SQL
view in another file). The invoice count of the fleet stack is
`account_fleet`'s `bill_count` on `fleet.vehicle`
(`addons/account_fleet/models/fleet_vehicle.py:9-31`), **out of scope**
(another addon). The count ported in this slice is the partner cars count
below.

### `fleet.vehicle` contract reminder and odometer read (`fleet_vehicle.py`)

The rest of `fleet_vehicle.py` belongs to the vehicle-core slice (#289).

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_odometer` | `259-266` | `selectLatestOdometerValue` | **Ported**: the `order='value desc', limit=1` search reads the highest value (NaN included, as PostgreSQL orders it), 0 without a log. The search stays in the caller. No Odoo test; derived from the source. |
| `_compute_contract_reminder` | `308-343` | `computeContractReminders` | **Ported**: the latest expiration of the non-closed contracts decides overdue and due soon per vehicle; done contracts warn no more but keep their state. The `_read_group` stays in the caller. Evidence: `tests/fleet-contract-reminder.test.ts`; Odoo cases `test_overdue.py:10-46`, `:48-78`, `:80-109`. |
| `_search_contract_renewal_due_soon` | `349-361` | `matchesContractRenewalDueSoon` | **Ported** as the predicate of the domain body: expiration strictly between today and today + delay, state open or expired. The operator protocol and the search stay in the caller. Evidence: `test_overdue.py:10-46`. |
| `_search_get_overdue_contract_reminder` | `363-381` | `matchesContractRenewalOverdue` | **Ported** as the predicate: an overdue contract (expired before today, open or expired) and no contract still running or coming (expiration today or later, open or futur). Evidence: `test_overdue.py` all three cases. |

### `fleet.vehicle.log.services` (`fleet_vehicle_log_services.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_service_dates` | `46-53` | `checkServiceDates` | **Ported**: the SQL CHECK `date_to IS NULL OR (date_from IS NOT NULL AND date_to >= date_from)`, with SQL NULL semantics, returns the constraint message. The rewrite migration declares no such CHECK, so only the port enforces it. No Odoo test; derived from the source. |
| `_get_odometer` | `55-59` | `computeServiceOdometer` | **Ported**: the linked odometer value, 0 without a link. No Odoo test; derived from the source. |
| `_set_odometer` | `61-70` | `planServiceOdometerCreate` | **Ported**: the odometer log values (value, service date or today, vehicle) or the UserError message when the value is emptied. The create and the assignment stay in the caller. No Odoo test; derived from the source. |
| `create` | `72-80` | `normalizeServiceOdometerValues` | **Ported**: an empty odometer is dropped from the values; Odoo mutates in place, the port returns a copy. No Odoo test; derived from the source. |
| `_compute_purchaser_id` | `82-85` | none | **Out of scope**: the body only copies `vehicle_id.driver_id`, there is no decision to port; the `hr_fleet` override that prefers the employee contact belongs to #291. |

### `fleet.vehicle.odometer` (`fleet_vehicle_odometer.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order = 'date desc'` | `10` | `compareOdometerOrder` | **Ported** as a comparator: date DESC with NULL first (PostgreSQL). No Odoo test asserts it. |
| `_compute_driver_id` | `19-23` | `computeOdometerDriverId` | **Ported**: a set driver is kept, an empty one takes the vehicle driver. No Odoo test; derived from the source. |
| `_compute_vehicle_log_name` | `25-33` | `computeOdometerLogName` | **Ported**: "vehicle / date", the date alone without a vehicle name, `str(False)` for missing parts. No Odoo test; derived from the source. |
| `_onchange_vehicle` | `35-38` | none | **Out of scope**: onchange of a related field with no decision (the unit is already related to the vehicle). |

### `fleet.vehicle.assignation.log` (`fleet_vehicle_assignation_log.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order = "create_date desc, date_start desc"` | `10` | `compareAssignationLogOrder` | **Ported** as a comparator: create_date DESC then date_start DESC, NULL first. No Odoo test asserts it. |
| `_compute_display_name` | `17-20` | `computeAssignationDisplayName` | **Ported**: "vehicle - driver", unset names rendering as 'False'. No Odoo test; derived from the source. |

The `hr_fleet` extensions of the model (driver employee, attachments, driver
history write, overlap constraint) are **out of scope**, #291.

### `res.partner` (`res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_partner_cars_count` | `14-20` | `computePartnerCarsCount` | **Ported**: the assignment-log count per driver, 0 without a row. The `_read_group` stays in the caller. No Odoo test; derived from the source. |
| `action_open_partner_cars` | `22-32` | none | **Out of scope**: UI action (views and context). |

### `res.config.settings` (`res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `delay_alert_contract` (`Integer`, default 30, `config_parameter='hr_fleet.delay_alert_contract'`) | `10` | `DELAY_ALERT_CONTRACT_PARAM`, `DELAY_ALERT_CONTRACT_DEFAULT`, `getDelayAlertContract` | **Ported**: the parameter key, the default and the `get_int` read (`ir_config_parameter.py:108-113`, `:132-161`) of a stored string. An unset or invalid value falls back to 30; Odoo logs a warning, the port has no logger. No Odoo test; derived from the source. |

## Intentional differences

- Dates are ISO `YYYY-MM-DD` strings, the addon-hr/addon-account convention;
  Odoo values are `datetime.date`. Open bounds are `null` where Odoo uses
  `False`, and unset many2one names render as the Python `'False'` where the
  Odoo f-string does.
- Constraint and check functions return Odoo's message instead of raising
  `UserError`/`ValidationError`; the caller decides how to report it.
- The search methods are predicates over supplied contract rows, not domain
  builders: the caller keeps the operator protocol, the `any` traversal and
  the `today` domain value (the user's timezone).
- The rewrite has no activity or mail tables for this model, so the reminder
  compute decides flags only; the activity scheduling of the scheduler is not
  ported.
- `config_parameter` int parsing reproduces Python `int()` for decimal ASCII
  strings (sign, surrounding whitespace, digit underscores) only; unicode
  digits are not reproduced.

## Unknowns

- `computeContractReminders`: a `_read_group` returns one row per
  (vehicle, state); when two states share the maximum expiration, Odoo keeps
  whichever row the database returns first. The port keeps the first input
  row. The real tie order is **unknown**.
- `selectLatestOdometerValue`: a SQL tie on `value desc` returns an arbitrary
  row. The port keeps the first input value. The real tie order is
  **unknown**.
- No behavior here was checked against a running Odoo (no differential test);
  the Odoo unit tests cited are read as source, not executed.
