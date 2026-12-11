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

export type {
  OdometerEntry,
  OdometerLogWrite,
  OdometerVehicle,
  OdometerDriverValues,
  OdometerLogNameValues,
  OdometerOrder,
} from './lib/fleet-odometer';

export {
  checkOdometerWrite,
  computeOdometerValue,
  planOdometerWrites,
  compareOdometerOrder,
  computeOdometerDriverId,
  computeOdometerLogName,
  selectLatestOdometerValue,
} from './lib/fleet-odometer';

export type {
  ContractReminder,
  ContractReminderInput,
  ContractReminderRow,
  RenewalContract,
} from './lib/fleet-contract-reminder';

export {
  matchesContractRenewalDueSoon,
  computeContractReminders,
  matchesContractRenewalOverdue,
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

export type { CalendarDate } from './lib/dates';

export type { AssignationDisplayValues, AssignationOrder } from './lib/fleet-assignation-log';

export {
  compareAssignationLogOrder,
  computeAssignationDisplayName,
} from './lib/fleet-assignation-log';

export type {
  ContractKey,
  ContractNameValues,
  ContractOrder,
  ContractState,
  ContractStateValues,
  DaysLeft,
  DaysLeftValues,
} from './lib/fleet-log-contract';

export {
  compareContractOrder,
  computeContractName,
  computeContractState,
  computeDaysLeft,
  computeHasOpenContract,
  computeNextYearDate,
} from './lib/fleet-log-contract';

export type {
  ServiceDateValues,
  ServiceOdometerCreateInput,
  ServiceOdometerCreatePlan,
  ServiceOdometerCreateValues,
  ServiceValuesWithOdometer,
} from './lib/fleet-log-services';

export {
  checkServiceDates,
  computeServiceOdometer,
  EMPTY_ODOMETER_MESSAGE,
  normalizeServiceOdometerValues,
  planServiceOdometerCreate,
  SERVICE_DATE_RANGE_MESSAGE,
} from './lib/fleet-log-services';

export { computePartnerCarsCount, PARTNER_CARS_COUNT_FIELD } from './lib/res-partner';

export {
  DELAY_ALERT_CONTRACT_DEFAULT,
  DELAY_ALERT_CONTRACT_PARAM,
  getDelayAlertContract,
} from './lib/res-config-settings';
