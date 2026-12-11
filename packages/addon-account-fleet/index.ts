// Public entry point: pure ports of the Odoo 20 account_fleet bridge between
// account and fleet. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, views, data and DML are not ported;
// docs/diff/account-fleet.md maps every method to ported, gap or out of scope.

export { computeIsVehicleAccountOnTypeChange, VEHICLE_ACCOUNT_TYPES } from './lib/account-account';

export type {
  FleetLogServiceValues,
  LostVehicles,
  PurchaseOrderVehiclePlan,
  ServiceBillLine,
  ServiceBillPlan,
  VehicleUpdate,
  BillLineAfterMatch,
  BillLineVehicleValues,
} from './lib/account-move';
export {
  countVehicleLogServices,
  formatLostVehiclesMessage,
  matchesServiceBillLine,
  planPurchaseOrderVehiclePropagation,
  planServiceBills,
  prepareFleetLogService,
} from './lib/account-move';

export type { VehicleMoveGroupRow, VehicleMoves, VehicleMovesValues } from './lib/fleet-vehicle';
export { computeVehicleMoves, PURCHASE_MOVE_TYPES } from './lib/fleet-vehicle';

export type { GeneratedMoveLineDict } from './lib/account-automatic-entry-wizard';
export { planAutomaticEntryVehiclePropagation } from './lib/account-automatic-entry-wizard';

export {
  computeNeedVehicle,
  getQueryTaxDetailsAmlFields,
  matchesBaseTaxLineVehicle,
  selectServicesToUnlinkOnUnlink,
  selectServicesToUnlinkOnWrite,
} from './lib/account-move-line';

export {
  computeBaseLineFieldVehicleId,
  prepareBaseLineGroupingKeyVehicle,
  prepareBaseLineVehicleId,
  prepareTaxLineRepartitionGroupingKeyVehicle,
  prepareTaxLineVehicleId,
  prepareTaxRepartitionGroupingKeyVehicle,
} from './lib/account-tax';

export {
  checkServiceAmountInverse,
  checkServiceUnlink,
  computeServiceAmount,
  computeServiceVehicleId,
  SERVICE_AMOUNT_LINKED_MESSAGE,
  SERVICE_DELETE_LINKED_MESSAGE,
} from './lib/fleet-vehicle-log-services';
