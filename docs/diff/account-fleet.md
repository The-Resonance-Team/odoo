# Account fleet bridge

## Scope

Odoo 20 `account_fleet` is the auto-installed bridge between `fleet` and
`account`: vehicles on journal items and bills, vehicle-linked service logs,
the vehicle flag of accounts, and the vehicle key of the tax computation.

The rewrite's storage already exists: `packages/pkg-db/prisma/models/account_fleet/sidecars.prisma`
carries `AccountAccountAccountFleet.isVehicleAccount`,
`AccountMoveLineAccountFleet.vehicleId` and
`FleetVehicleLogServicesAccountFleet.accountMoveLineId`. Storage is not
behavior. This slice adds the pure behavior in
`packages/addon-account-fleet`: one root entry point,
`packages/addon-account-fleet/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-account-fleet` sits in tier 4, above `addon-account` and
`addon-fleet` (tier 3). It declares and imports `@odoo/addon-account`
(move and account types) and `@odoo/addon-fleet` (the vehicle display name of
the lost-vehicle message).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_fleet/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-account-fleet` and unit-tested; it
does not mean the ORM wiring, views, data or DML around it are ported.

## Method mapping

### `account.account` (`models/account_account.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_vehicle_account` | `7-10` | none | **Storage only** (`AccountAccountAccountFleet`); no behavior of its own. |
| `_onchange_account_type` | `12-17` | `computeIsVehicleAccountOnTypeChange`, `VEHICLE_ACCOUNT_TYPES` | **Ported**: the flag is cleared when the (super-onchange) account type leaves the five allowed types, kept otherwise. The onchange machinery and the `super()` call are the caller's. No Odoo test; the type list is also the view's `invisible` expression (`views/account_account_views.xml:9`). |

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_service_count` | `14-17` | `countVehicleLogServices` | **Ported**: the union of the services of the move lines, counted once each. The `_read` is the caller's. No Odoo test; derived from the source. |
| `_post` | `19-39` | `matchesServiceBillLine`, `prepareFleetLogService`, `planServiceBills` | **Ported** for the decisions: a product line of a posted vendor bill with a vehicle and no existing service becomes one service (type, vehicle, vendor, description, line); without the vendor-bill service type nothing is created. The `create`, the `message_post` and `super()._post` are the caller's. Odoo cases: `tests/test_fleet_vehicle_log_services.py` (`test_service_bill_right_amount`, `test_service_bill_deletion`, `test_service_bill_change_vehicle`, `test_fleet_log_services_amount`). |
| `_link_bill_origin_to_purchase_orders` | `41-67` | `planPurchaseOrderVehiclePropagation`, `formatLostVehiclesMessage` | **Ported** as a plan: after the super matching replaced bill lines by purchase order lines, the vehicles of the replaced product lines go back to the new lines of the same product when that product's vehicles are unambiguous, and the vehicles no new line carries are reported. The purchase order matching itself (`purchase`) and the writes are the caller's. Odoo cases (cross-addon): `purchase_edi_ubl_bis3/tests/test_account_move_import.py` `test_po_total_match_keeps_imported_vehicles`, `test_po_total_match_keeps_single_vehicle`, `test_po_total_match_ambiguous_vehicle_not_set`. |
| `action_show_services` | `69-79` | none | **Out of scope**: window action and views. |

### `account.move.line` (`models/account_move.py`, `AccountMoveLine`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `vehicle_id` | `85` | none | **Storage only** (`AccountMoveLineAccountFleet`). |
| `need_vehicle` compute | `87`, `91-94` | `computeNeedVehicle` | **Ported**: the line account's `is_vehicle_account`, False when unset. The account read is the caller's. No Odoo test; the view requires the vehicle from it (`views/account_move_views.xml`). |
| `vehicle_log_service_ids` | `88-89` | none | **Storage only** (one2many on the service sidecar). |
| `_get_extra_query_base_tax_line_mapping` | `96-105` | `matchesBaseTaxLineVehicle` | **Ported** as the predicate of the SQL condition: a tax line without a vehicle matches every base line; otherwise both vehicles must be equal (SQL three-valued logic: a NULL base vehicle matches nothing). The query assembly is the caller's. Odoo case: `tests/test_account_fleet_tax_report.py` `test_tax_report_with_mixed_vehicle_lines`. |
| `_get_query_tax_details_aml_fields` | `107-109` | `getQueryTaxDetailsAmlFields` | **Ported**: `vehicle_id` appended to the super fields. Odoo case: the same tax report test class reads the query details. |
| `_prepare_fleet_log_service` | `111-119` | `prepareFleetLogService` | **Ported**: the service values of a line. The create is the caller's. |
| `write` | `121-124` | `selectServicesToUnlinkOnWrite` | **Ported** for the decision: clearing the vehicle deletes the linked services (with `ignore_linked_bill_constraint`). The unlink and the write are the caller's. Odoo case: `test_fleet_vehicle_log_services.py` `test_service_bill_change_vehicle`. |
| `unlink` | `126-128` | `selectServicesToUnlinkOnUnlink` | **Ported** for the decision: unlinking a line deletes its linked services first. The unlink is the caller's. |

### `account.tax` (`models/account_tax.py`)

Every method extends `super()`; the port takes the super result as an input.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_base_line_for_taxes_computation` | `7-11` | `prepareBaseLineVehicleId`, `computeBaseLineFieldVehicleId` | **Ported**: the base line gains the vehicle of the record or of the extra values, read with `extra_values[field] or fallback` semantics (`account/models/account_tax.py:1563-1585`). `_origin` is the caller's. |
| `_prepare_tax_line_for_taxes_computation` | `13-17` | `prepareTaxLineVehicleId` | **Ported**: the same vehicle read for tax lines. |
| `_prepare_base_line_grouping_key` | `19-23` | `prepareBaseLineGroupingKeyVehicle` | **Ported**: the vehicle id joins the key (False when unset). Odoo case: `tests/test_account_fleet_tax_report.py` `test_tax_report_with_vehicle_split_repartition`. |
| `_prepare_base_line_tax_repartition_grouping_key` | `25-29` | `prepareTaxRepartitionGroupingKeyVehicle` | **Ported**: the base line vehicle, dropped to False when the repartition line is used in the tax closing. Odoo case: `test_tax_report_with_mixed_vehicle_lines`. |
| `_prepare_tax_line_repartition_grouping_key` | `31-35` | `prepareTaxLineRepartitionGroupingKeyVehicle` | **Ported**: the tax line's own vehicle. |

### `fleet.vehicle` (`models/fleet_vehicle.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_move_ids` | `13-31` | `computeVehicleMoves`, `PURCHASE_MOVE_TYPES` | **Ported**: without an accounting group there is no bill; otherwise the moves of the vehicle's non-cancelled purchase lines (the `_read_group` rows are an input), deduplicated by the recordset, and their count. No Odoo test; derived from the source. |
| `action_view_bills` | `33-44` | none | **Out of scope**: window action and views. |

### `fleet.vehicle.log.services` (`models/fleet_vehicle_log_services.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account_move_line_id` | `10` | none | **Storage only** (`FleetVehicleLogServicesAccountFleet`). |
| `account_move_state` related | `11` | none | **Out of scope**: a related read, no decision. |
| `amount` compute `_compute_amount` | `12-13`, `29-32` | `computeServiceAmount` | **Ported**: the debit of the linked line, 0 without a link. Odoo case: `test_fleet_log_services_amount` (the amount follows the debit, not the subtotal). |
| `_inverse_amount` | `25-27` | `checkServiceAmountInverse`, `SERVICE_AMOUNT_LINKED_MESSAGE` | **Ported**: returns the UserError message when a linked service would change its amount; the write is the caller's. |
| `_compute_vehicle_id` | `14-15`, `17-23` | `computeServiceVehicleId` | **Ported**: the bill line vehicle is copied, an empty one never empties the required field. Odoo case: `test_service_bill_change_vehicle`. |
| `action_open_account_move`, `action_create_account_move` | `34-43`, `45-72` | none | **Out of scope**: window actions; the second creates an `account.move` (DML). |
| `_unlink_if_no_linked_bill` | `74-79` | `checkServiceUnlink`, `SERVICE_DELETE_LINKED_MESSAGE` | **Ported**: returns the UserError message unless the `ignore_linked_bill_constraint` context is set; the unlink is the caller's. Odoo case: `test_service_log_deletion`. |

### `account.automatic.entry.wizard` (`wizard/account_automatic_entry_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_move_line_dict_vals_change_period` | `9-14` | `planAutomaticEntryVehiclePropagation` | **Ported**: the generated lines on the source line's account gain its vehicle; the super method and the command tuples are the caller's. Odoo case: `tests/test_account_fleet.py` `test_transfer_wizard_vehicle_info_propagation`. |

## Intentional differences

- Ids are `bigint`; Odoo many2ones are recordsets. An unset id is `null`
  (Odoo False), and the grouping keys keep null rather than the Python 0.
- Constraint and inverse functions return Odoo's message instead of raising
  `UserError`; the caller decides how to report it.
- `_post` and `_link_bill_origin_to_purchase_orders` are plans, not side
  effects: the creates, writes, chatter messages and the `super()` chain stay
  in the caller.
- The tax prep/extend functions take and return the super result object; the
  ORM cache, `_origin` conversion and the `frozendict` grouping key stay in
  the caller (pkg-tax encodes the key fields).
- `formatLostVehiclesMessage` reproduces babel's English `format_list`
  standard pattern; Odoo formats the list in the user language.

## Unknown

- ORM compute/store/`depends` wiring, recompute triggers and the cache;
  the ported functions decide values only.
- Translations: every message is English, while Odoo runs it through `_`.
- The exact SQL row order of the `_read_group` rows feeding
  `computeVehicleMoves` and the arbitrary set order Odoo iterates in
  `_link_bill_origin_to_purchase_orders`: the port keeps first occurrence
  order of its input.
- Locale-dependent list formatting: only the English pattern is reproduced.
- The purchase order matching itself (`purchase`) and the mail/chatter
  rendering of the lost-vehicle message.
- The related field `account_move_state` and the window actions.
