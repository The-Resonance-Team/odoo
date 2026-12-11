// Public entry point: pure ports of Odoo 20 fleet.vehicle, fleet.vehicle.model,
// fleet.vehicle.model.brand, fleet.vehicle.model.category, fleet.vehicle.state,
// fleet.vehicle.tag, fleet.service.type and the fleet mail.activity.type
// override. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, views, security, crons and DML are not ported;
// docs/diff/fleet-vehicle.md maps every method to ported, gap or out of scope.

export type { Co2EmissionUnit, RangeUnit, YearSelection } from './lib/fleet-common';
export { computeCo2EmissionUnit, getYearSelection } from './lib/fleet-common';

export type {
  CountAllValues,
  LicensePlateDefaultValues,
  ModelFieldRecord,
  VehicleCounts,
  VehicleNameValues,
} from './lib/fleet-vehicle';
export {
  computeAnalyticName,
  computeCountAll,
  computeLicensePlateDefault,
  computeModelFieldValues,
  computeServiceActivity,
  computeVehicleName,
} from './lib/fleet-vehicle';

export type { OdometerEntry, OdometerLogWrite, OdometerVehicle } from './lib/fleet-odometer';
export { checkOdometerWrite, computeOdometerValue, planOdometerWrites } from './lib/fleet-odometer';

export type {
  ContractExpirationRow,
  ContractReminder,
  ContractRow,
  DateOnly,
} from './lib/fleet-contract-reminder';
export {
  computeContractReminder,
  matchesContractRenewalDueSoon,
  matchesOverdueContractSearch,
  selectLatestContractExpiration,
} from './lib/fleet-contract-reminder';

export type {
  DriverChangeCleanup,
  DriverChangeCleanupKey,
  DriverChangeCleanupUpdate,
  DriverChangeVehicle,
  DriverChangeWriteValues,
  ExistingDriverVehicle,
  PlanToChangeTargets,
  VehicleCreateValues,
  VehicleStateValues,
} from './lib/fleet-driver-change';
export {
  collectPlanToChangeTargets,
  matchesDriverChangeCleanup,
  planDriverChangeCleanup,
  selectFutureDriverExistingVehicleIds,
  selectFutureDriverVehicleTypes,
  selectPlanToChangeVehicleIds,
} from './lib/fleet-driver-change';

export type {
  AcceptDriverChangePlan,
  AcceptDriverChangeValues,
  AcceptDriverChangeVehicle,
  DriverHistoryData,
} from './lib/fleet-driver-history';
export {
  computeDriverHistoryData,
  planAcceptDriverChange,
  selectTrackLogSubtype,
} from './lib/fleet-driver-history';

export type { ModelDisplayNameDomain, ModelDisplayNameValues } from './lib/fleet-vehicle-model';
export {
  computeModelDisplayName,
  computeVehicleCount,
  searchModelDisplayNameDomain,
} from './lib/fleet-vehicle-model';

export type { BrandModelRow } from './lib/fleet-model-brand';
export { computeModelCount } from './lib/fleet-model-brand';

export {
  checkLicensePlateUnique,
  checkModelCategoryNameUnique,
  checkVehicleStateNameUnique,
  checkVehicleTagNameUnique,
} from './lib/fleet-master-data';

export type { ActivityModelInfo, ActivityModelInfoMap } from './lib/mail-activity-type';
export { computeModelInfoByXmlid } from './lib/mail-activity-type';
