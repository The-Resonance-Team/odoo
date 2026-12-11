# HR fleet extensions

## Scope

Odoo 20 `hr_fleet` extends the fleet addon with employee drivers: the
employee's car count and license plates, the driver employee computes and
writes on vehicles and assignation logs, the purchaser employee of contracts
and services, the odometer driver employee, the attachment preview action,
and the car cleanup when an employee departs.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/fleet/`
and `packages/pkg-db/prisma/models/hr_fleet/sidecars.prisma`): the
`FleetVehicleHrFleet`, `FleetVehicleAssignationLogHrFleet` and
`FleetVehicleLogServicesHrFleet` sidecars carry `driver_employee_id`,
`future_driver_employee_id` and `purchaser_employee_id`. Storage is not
behavior. This slice adds the pure behavior in `packages/addon-hr-fleet`:
one root entry point, `packages/addon-hr-fleet/index.ts`, with `lib/`
private. Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-hr-fleet` sits in tier 4, above `addon-hr` (tier 2) and `addon-fleet`
(tier 3). The ticket describes this package as importing `addon-fleet` as
well, but the code does not import it yet: `packages/addon-fleet` exists on
this branch, while `addon-hr-fleet` currently declares and imports only
`@odoo/addon-hr`. The `addon-fleet` integration is **deferred and tracked**,
not a missing package. The ports here take plain vehicle and employee values
instead of addon types, so they do not depend on where the fleet package
lands.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_fleet/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-hr-fleet` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

### `hr.employee` (`hr_employee.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_license_plate` | `40-43` | `computeLicensePlate` | **Ported**: the plates of the employee's cars, falsy plates filtered, space-joined; no plates give the empty string Odoo stores as False. |
| `_search_license_plate` | `45-51` | `searchLicensePlateDomain` | **Ported** as a prefix-notation domain: a negative operator returns null (Odoo's `NotImplemented`); `in` with a falsy value OR-s `car_ids = False`. Python's `False in value` equality (0 counts as False) is reproduced. The search is the caller's. |
| `_compute_employee_cars_count` | `53-59` | `computeEmployeeCarsCount` | **Ported**: the assignation-log `_read_group` rows are an input; an employee without a row counts 0. |
| `_check_work_contact_id` | `61-69` | `checkWorkContactId` | **Ported**: returns Odoo's ValidationError message when an employee without a work contact keeps a car as driver employee, else null. |
| `write` (car partner sync) | `71-93` | `planWorkContactCarSync` | **Ported** as a write plan: on a work-contact change, cars whose driver employee is the employee get the new partner as driver, then cars whose future driver employee is the employee get it as future driver. The `super().write` and searches are the caller's. |
| `action_open_employee_cars` | `18-38` | none | **Out of scope**: window action and views. |
| `HrEmployeePublic` fields and delegation | `96-106` | none | **Out of scope**: ORM `_compute_from_employee` delegation; the count compute itself is ported for `hr.employee`. |

### `fleet.vehicle` (`fleet_vehicle.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_driver_employee_id` | `26-45` | `selectDriverEmployee` | **Ported**: from the `_read_group` rows, the employee of the vehicle company wins, then the partner-only match (last group per partner, first employee). Odoo cases: `test_driver_employee_multi_company`, `test_driver_employee_other_company`. |
| `_compute_future_driver_employee_id` | `47-66` | `selectDriverEmployee` | **Ported** by the same function with the future driver partner. |
| `_update_create_write_vals` | `68-104` | `planDriverWriteVals` | **Ported** as a vals plan: an employee value copies its work contact to the partner field; a partner value copies back only when exactly one employee (search limit 2) has it. Browse and search results are inputs. |
| `write` (close assignation log) | `112-122` | `planDriverUnassignLogClose` | **Ported** as a plan: clearing the driver employee closes every open assignation log of each vehicle that had a driver, on the context today. Odoo case: `test_change_driver_in_user_timezone`. |
| `write` (unsubscribe) | `124-131` | `computeUnsubscribePartnerIds` | **Ported**: when the driver employee changes, the old driver partner and the old employee's user partner are unsubscribed, without deduplication. |
| `action_open_employee`, `open_assignation_logs` | `134-147` | none | **Out of scope**: window actions and views. |

### `fleet.vehicle.assignation.log` (`fleet_vehicle_assignation_log.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_driver_employee_id` | `14-33` | `selectDriverEmployee` | **Ported**: same matching as the vehicle compute, with the vehicle's company. Odoo cases: `test_driver_employee_multi_company`, `test_driver_employee_other_company`. |
| `_compute_attachment_number` | `35-41` | `computeAttachmentNumber` | **Ported**: the ir.attachment `_read_group` rows are an input; a record without a row counts 0. |
| `create` / `_update_vehicle_driver` | `51-74` | `planVehicleDriverFromAssignation` | **Ported** as a plan: a vehicle without driver gets the assignation driver when today is in the period, and `plan_to_change_vehicle` is cleared; the `skip_driver_history` context is an input. Odoo case: `test_assignation_log_create_sets_vehicle_driver`. |
| `_check_date_overlap` (domain) | `76-97` | `assignationOverlaps` | **Ported** as the overlap predicate with SQL three-valued logic (NULL comparisons do not match), including the base domain `vehicle_id = rec.vehicle_id AND id != rec.id`. Odoo case: `test_assignation_overlap_validation`. |
| `_check_date_overlap` (message) | `99-106` | `formatAssignationOverlapMessage` | **Ported**: the ValidationError message with the vehicle, overlapping driver and period; an open end is "Ongoing". The search and raise are the caller's. |
| `action_get_attachment_view` | `43-49` | none | **Out of scope**: window action and views. |

### `fleet.vehicle.log.contract` (`fleet_vehicle_log_contract.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `purchaser_employee_id` related | `10-13` | `computeContractPurchaserEmployeeId` | **Ported**: the vehicle driver employee passes through. The related read is the caller's. |
| `action_open_employee` | `15-23` | none | **Out of scope**: window action. |

### `fleet.vehicle.log.services` (`fleet_vehicle_log_services.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_purchaser_id` | `15-20` | `planServicePurchaserId` | **Ported** as a plan: services with a purchaser employee take its work contact as purchaser; the others are delegated to the base compute. |
| `_compute_purchaser_employee_id` | `22-25` | `computeServicePurchaserEmployeeId` | **Ported**: the vehicle driver employee passes through. |

### `fleet.vehicle.odometer` (`fleet_vehicle_odometer.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `driver_employee_id` related | `10-13` | `computeOdometerDriverEmployeeId` | **Ported**: the vehicle driver employee passes through. The related read is the caller's. |

### `ir.attachment` (`ir_attachment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_preview_attachment` | `9-14` | `computeAttachmentPreview` | **Ported**: the `ir.actions.act_url` URL action `/web/content/<id>/<name>` with target `new`; a False name renders as 'False'. |

### `hr.employee.departure` (`hr_employee_departure.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_register` | `9-12` | none | **Out of scope**: the super action and ORM call; `_unassign_company_car` is ported. |
| `_unassign_company_car` | `14-53` | `planDepartureUnassign` | **Ported** as a plan: assignation logs of the employee's partners that are open or end after the departure are closed on the departure date, sequentially so later departures see earlier writes; then driven and future vehicles are freed with their chatter messages. Odoo case: `test_employee_departure_fleet`. |

## Verified versus unknown

**Verified** by `packages/addon-hr-fleet/tests/` (48 tests across six files):
license plate join and search domains (negative operators, `in` with a
falsy value, Python False equality), car counts, work-contact car check and
sync plan; driver employee selection (company preference, partner fallback,
first employee), driver vals sync, assignation log closing and unsubscribe
partners; attachment counts, vehicle driver assignment from an assignation,
the overlap predicate (Odoo's four overlap cases plus SQL NULL comparisons)
and the overlap message; the related purchaser/odometer fields and service
purchaser plan; the attachment preview action; and the departure plan
(assignation endings, freed vehicles, messages, sequential departures). Odoo
test cases cited: `test_hr_fleet_driver.py` (`test_driver_sync_with_employee`,
`test_driver_sync_with_employee_without_contact`,
`test_driver_employee_multi_company`, `test_driver_employee_other_company`,
`test_assignation_log_create_sets_vehicle_driver`,
`test_assignation_overlap_validation`, `test_change_driver_in_user_timezone`,
`test_employee_departure_fleet`). Every other expected value is transcribed
from the Odoo source. No differential run against a live Odoo is included in
this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, the exact
serialization of Odoo's Domain AST (the port returns prefix notation), the
SQL search itself (the overlap predicate is evaluated with three-valued logic
in the port), database collation, translation resolution, access rules,
views, data files and DML.
The `addon-fleet` integration is deferred: `packages/addon-fleet` exists
(tier 3), but `addon-hr-fleet` does not import it yet, so how the HR package
will consume its vehicle types is tracked and not decided.
`planVehicleDriverFromAssignation` also differs on multi-record batches:
Odoo writes each vehicle's driver as it loops, so a second assignation for
the same still-driverless vehicle in one batch is skipped by Odoo (the
vehicle now has a driver) but planned by the port from its input snapshot.

Evidence: `odoo-old/addons/hr_fleet/models/{hr_employee,hr_employee_departure,
fleet_vehicle,fleet_vehicle_assignation_log,fleet_vehicle_log_contract,
fleet_vehicle_log_services,fleet_vehicle_odometer,ir_attachment}.py`,
`odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py`,
`odoo-old/odoo/orm/domains.py:126-135` (negative operators),
`packages/pkg-db/prisma/models/fleet/fleet.prisma`,
`packages/pkg-db/prisma/models/hr_fleet/sidecars.prisma` and the tests under
`packages/addon-hr-fleet/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return Odoo's message or `null` instead of raising
  `ValidationError`; the messages are the Odoo constraint messages.
- `_read_group` results, browse/search results, the context today and the
  `skip_driver_history` context are inputs, not ORM calls.
- Write methods return plans (`{carId, field, partnerId}`,
  `{assignationLogId, dateEnd}`, freed vehicle ids and message rows) instead
  of mutating recordsets.
- Domains are returned in prefix notation; `NotImplemented` is `null`.
- Date comparisons use ISO `YYYY-MM-DD` strings; SQL NULL comparison in the
  overlap check is reproduced as three-valued logic.
- The overlap message is the English source string; Odoo translates it.
- `_unassign_company_car` posts the driver-employee message unconditionally
  (`hr_employee_departure.py:32`, `:45`); `mail_thread.message_post` calls
  `ensure_one()` (`addons/mail/models/mail_thread.py:2323`), so Odoo raises
  when `driver_employee_id`/`future_driver_employee_id` is empty. The port
  skips that message and still posts the vehicle message.
