// Public entry point: pure ports of the Odoo 20 hr_fleet extensions.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, views, security and DML are not ported; docs/diff/hr-fleet.md maps
// every method to ported, gap or out of scope.

export type {
  EmployeeCar,
  EmployeeCarsCount,
  EmployeeCarsCountRow,
  LicensePlateDomain,
  LicensePlateDomainLeaf,
  WorkContactCarSyncInput,
  WorkContactCarWrite,
  WorkContactEmployee,
} from './lib/hr-employee';
export {
  checkWorkContactId,
  computeEmployeeCarsCount,
  computeLicensePlate,
  planWorkContactCarSync,
  searchLicensePlateDomain,
  WORK_CONTACT_CAR_MESSAGE,
} from './lib/hr-employee';

export type {
  DriverUnassignInput,
  DriverUnassignLogClose,
  DriverUnassignVehicle,
  DriverUnsubscribe,
  DriverUnsubscribeInput,
  DriverUnsubscribeVehicle,
  DriverWriteLookups,
  DriverWriteVals,
  EmployeeGroupRow,
  SelectDriverEmployeeInput,
} from './lib/fleet-vehicle';
export {
  computeUnsubscribePartnerIds,
  planDriverUnassignLogClose,
  planDriverWriteVals,
  selectDriverEmployee,
} from './lib/fleet-vehicle';

export type {
  AssignationDriverInput,
  AssignationLogDriverSource,
  AssignationPeriod,
  AttachmentCount,
  AttachmentCountRow,
  VehicleDriverAssignment,
} from './lib/fleet-vehicle-assignation-log';
export {
  assignationOverlaps,
  computeAttachmentNumber,
  formatAssignationOverlapMessage,
  planVehicleDriverFromAssignation,
} from './lib/fleet-vehicle-assignation-log';

export { computeContractPurchaserEmployeeId } from './lib/fleet-vehicle-log-contract';

export type {
  ServicePurchaserPlan,
  ServicePurchaserValues,
} from './lib/fleet-vehicle-log-services';
export {
  computeServicePurchaserEmployeeId,
  planServicePurchaserId,
} from './lib/fleet-vehicle-log-services';

export { computeOdometerDriverEmployeeId } from './lib/fleet-vehicle-odometer';

export type { AttachmentPreviewAction } from './lib/ir-attachment';
export { computeAttachmentPreview } from './lib/ir-attachment';

export type {
  DepartureAssignation,
  DepartureAssignationEnd,
  DepartureEmployee,
  DepartureMessage,
  DepartureMessageRecipient,
  DepartureUnassignInput,
  DepartureUnassignPlan,
  DepartureVehicle,
} from './lib/hr-employee-departure';
export { planDepartureUnassign } from './lib/hr-employee-departure';
