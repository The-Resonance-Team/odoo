// Public entry point: pure ports of Odoo 20 hr_maintenance.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, views, security and DML are not ported; docs/diff/hr-maintenance.md
// maps every method to ported, gap or out of scope.

export type { AssignDomainElement } from './lib/equipment';
export type {
  AssignmentHandlerValues,
  OwnerMethodValues,
  TrackLogSubtypeValues,
} from './lib/equipment';
export {
  computeAssignmentHandlerValues,
  computeIsAssignedFromFields,
  computeOwnerUserId,
  getAssignFields,
  getTrackLogDefaultSubtypeId,
  searchIsAssignedDomain,
} from './lib/equipment';

export type { MessageNewEmployeeValues, RequestOwnerValues } from './lib/maintenance-request';
export {
  computeRequestOwnerUserId,
  getDefaultEmployeeId,
  getMessageNewEmployeeId,
  getSubscribedPartnerIds,
} from './lib/maintenance-request';

export { computeEquipmentCount } from './lib/hr-employee';

export type { DepartureCleanupPlan, DepartureEquipment } from './lib/departure';
export { planDepartureEquipmentCleanup } from './lib/departure';
