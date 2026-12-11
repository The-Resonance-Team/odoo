# Fleet vehicle core

## Scope

Odoo 20 `fleet` carries vehicle master data in `addons/fleet/models/`. This
slice ports the pure computes and checks of `fleet_vehicle.py`,
`fleet_vehicle_model.py`, `fleet_vehicle_model_brand.py`,
`fleet_vehicle_model_category.py`, `fleet_vehicle_state.py`,
`fleet_vehicle_tag.py`, `fleet_service_type.py` and the fleet override in
`mail_activity_type.py`. The rewrite's package is `packages/addon-fleet`: one
root entry point, `packages/addon-fleet/index.ts`, with `lib/` private and
tests importing only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-fleet` sits in tier 3, above
`addon-mail` (tier 2) and `addon-base`/`addon-uom` (tier 1).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-fleet` and unit-tested; it does not
mean the ORM wiring, access rules, views, crons or DML around it are ported.

## Method mapping

### `fleet.vehicle` (`fleet_vehicle.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_state` | `30-32` | none | **Out of scope** (trivial): the xmlid lookup is ORM and a missing state is simply False; there is no pure behavior beyond returning the input. |
| `_get_year_selection` | `34-36` | `getYearSelection` | **Ported**, shared with the model. |
| `default_get` | `38-44` | `computeLicensePlateDefault` | **Ported** for the license-plate branch; the rest is ORM defaults. |
| `_unique_license_plate` | `159-162` | `checkLicensePlateUnique` | **Ported** as a pure comparator; the SQL `UNIQUE` constraint is the caller's. |
| `_compute_service_activity` | `164-168` | `computeServiceActivity` | **Ported**. |
| `_load_fields_from_model` | `170-186` | `computeModelFieldValues` | **Ported**; the per-model cache and `vehicle.update` are DML. |
| `_compute_category`, `_compute_range_unit`, `_compute_vehicle_range`, `_compute_electric_assistance`, `_compute_co2_standard`, `_compute_co2`, `_compute_power`, `_compute_horsepower`, `_compute_fuel_type`, `_compute_transmission`, `_compute_doors`, `_compute_model_year`, `_compute_seats` | `188-238` | `computeModelFieldValues` | **Ported** through the shared loader; each compute loads one field. |
| `_compute_vehicle_name` | `240-249` | `computeVehicleName` | **Ported**. |
| `_compute_co2_emission_unit` | `251-257` | `computeCo2EmissionUnit` | **Ported**, shared with the model. |
| `_get_odometer` | `259-266` | `computeOdometerValue` | **Ported** for the value; the ordered search is an input. |
| `_set_odometer` | `268-276` | `planOdometerWrites` | **Ported**; the create is DML. |
| `_compute_count_all` | `278-306` | `computeCountAll` | **Ported** for the per-record mapping; the four `_read_group` results are inputs. |
| `_compute_contract_reminder` | `308-343` | `computeContractReminder`, `selectLatestContractExpiration` | **Ported**; the `_read_group` rows and `hr_fleet.delay_alert_contract` are inputs. |
| `_get_analytic_name` | `345-347` | `computeAnalyticName` | **Ported**. |
| `_search_contract_renewal_due_soon` | `349-361` | `matchesContractRenewalDueSoon` | **Ported** as a predicate; building the domain is the caller's. |
| `_search_get_overdue_contract_reminder` | `363-381` | `matchesOverdueContractSearch` | **Ported** as a predicate. |
| `create` | `383-413` | `collectPlanToChangeTargets`, `selectPlanToChangeVehicleIds` | **Ported** for the plan-to-change decisions; the searches, writes and driver-history create are DML. |
| `write` | `415-482` | `checkOdometerWrite`, `selectFutureDriverVehicleTypes`, `selectFutureDriverExistingVehicleIds`, `planDriverChangeCleanup`, `matchesDriverChangeCleanup` | **Ported** for the odometer and driver decisions; activity cleanup and log archiving are DML. |
| `_get_driver_history_data` | `484-490` | `computeDriverHistoryData` | **Ported**. |
| `create_driver_history` | `492-498` | none | **Out of scope**: context guard and create. |
| `action_accept_driver_change` | `500-512` | `planAcceptDriverChange` | **Ported** for one record; on a multi-record set Odoo raises `ensure_one` when reading `self.vehicle_type`. |
| `_track_log_get_default_subtype` | `544-548` | `selectTrackLogSubtype` | **Ported** for the decision; the subtype xmlid is a string. |
| `return_action_to_open`, `act_show_log_cost`, `open_assignation_logs`, `action_send_email`, `action_open_odometer_report` | `514-580` | none | **Out of scope**: window actions. |

There are no cost computes in the pinned source: `car_value`,
`net_car_value` and `residual_value` (`:138-140`) are plain stored fields, so
the ticket's "cost computes" have nothing to port in this slice.

### `fleet.vehicle.model` (`fleet_vehicle_model.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_year_selection` | `28-30` | `getYearSelection` | **Ported**. |
| `_search_display_name` | `73-77` | `searchModelDisplayNameDomain` | **Ported** for the domain; negative operators return null (NotImplemented). |
| `_compute_display_name` | `79-85` | `computeModelDisplayName` | **Ported**. |
| `_compute_vehicle_count` | `87-93` | `computeVehicleCount` | **Ported** for the lookup; the read group is an input. |
| `_compute_co2_emission_unit` | `95-101` | `computeCo2EmissionUnit` | **Ported**. |
| `_search_vehicle_count` | `103-107` | none | **Gap**: filtering every model by an arbitrary operator over the computed count is not ported. |
| `action_model_vehicle` | `109-127` | none | **Out of scope**: window action. |

### `fleet.vehicle.model.brand` (`fleet_vehicle_model_brand.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_model_count` | `18-26` | `computeModelCount` | **Ported**; the read group is an input. |
| `action_brand_model`, `action_open_brand_form` | `28-48` | none | **Out of scope**: window actions. |

### `fleet.vehicle.model.category` (`fleet_vehicle_model_category.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_name_uniq` | `12-15` | `checkModelCategoryNameUnique` | **Ported** as a pure comparator; the SQL constraint is the caller's. |

### `fleet.vehicle.state` (`fleet_vehicle_state.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_fleet_state_name_unique` | `16-19` | `checkVehicleStateNameUnique` | **Ported** as a pure comparator. |

### `fleet.vehicle.tag` (`fleet_vehicle_tag.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_name_uniq` | `14-17` | `checkVehicleTagNameUnique` | **Ported** as a pure comparator. |

### `fleet.service.type` (`fleet_service_type.py`)

Fields only (`name`, the `contract`/`service` category selection and the
company default, `:12-21`): there is no compute or check to port. The
selection validation and storage are **out of scope**.

### `mail.activity.type` override (`mail_activity_type.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_model_info_by_xmlid` | `7-14` | `computeModelInfoByXmlid` | **Ported**: the inherited map is an input and the fleet entry is set unconditionally. |

## Verified

Evidence: `packages/addon-fleet/tests/` imports only `../index` and runs with
`bun test` in the package (91 tests, 7 files, all passing on the pinned
source). Each test names the Odoo method and line range it covers.

- Vehicle name joins, including the `brand/name` strip and the
  "Unnamed Vehicle" fallback, and the license-plate default.
- The model-to-vehicle field copy (`MODEL_FIELDS_TO_VEHICLE`), including the
  `default_co2 -> co2` and `default_fuel_type -> fuel_type` renames and the
  truthiness filter. Odoo case: `addons/fleet/tests/test_vehicle_model_fields.py`
  (`vehicle_range` 450 from the model).
- License plate uniqueness as a comparator: equal plates conflict, different
  plates pass, unset plates never conflict. Odoo cases:
  `addons/fleet/tests/test_unique_license_plate.py`.
- Plan-to-change: create targets by vehicle type and waiting-list state,
  future-driver propagation to existing vehicles, the cancellation cleanup
  (including the source's `vals` mutation across a multi-record write) and
  accept-driver-change. Odoo cases:
  `addons/fleet/tests/test_plan_to_change.py` and
  `addons/fleet/tests/test_access_rights.py` (`test_change_future_driver`,
  `test_change_car_with_bike_future_driver`).
- Overdue decisions: latest contract selection, due-soon/overdue flag
  computation, done contracts, and the two search predicates including the
  resolved-by-a-newer-contract case. Odoo cases:
  `addons/fleet/tests/test_overdue.py`.
- Odometer value/write planning and the decreasing-odometer check.
- Service activity, analytic name, count mapping, model/brand counts, display
  names, year selection, CO2 unit and the mail activity model-info map.

## Unknown

- ORM compute/store/`depends` wiring, recompute triggers and cache behavior;
  the ported functions decide values only.
- Translations: messages and the "Unnamed Vehicle"/"No plate" fallbacks are
  English, while Odoo runs them through `_`.
- The SQL `UNIQUE` semantics beyond the pure comparator: collation, case
  sensitivity and how PostgreSQL stores a given Char value. The port assumes
  Odoo's False-to-NULL conversion and treats an empty string as a value.
- `_read_group` ordering and tie behavior: `selectLatestContractExpiration`
  keeps the first row on equal expiration dates, matching the strict `<` in
  the source but not any SQL row order guarantee.
- Multi-record `action_accept_driver_change` (the source raises `ensure_one`)
  and multi-record context effects in `default_get`.
- `_search_vehicle_count` operator semantics and the window actions.
- A create with a future driver but no `model_id`: the source indexes
  `vals['model_id']` and raises `KeyError`; the port treats a missing model as
  no vehicle type.
- `addons/hr_fleet` employee propagation (`driver_employee_id`,
  `future_driver_employee_id`, assignation-log overlap and company-car
  unassignment) is a separate addon outside this slice.