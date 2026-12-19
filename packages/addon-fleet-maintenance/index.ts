// Public entry point: pure ports of the Odoo 20 fleet_maintenance bridge
// between fleet and maintenance. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, views, security and DML are not ported;
// docs/diff/fleet-maintenance.md maps every method to ported, gap or out of
// scope.

export type { EquipmentCountValues } from './lib/fleet-vehicle';
export { computeEquipmentCount } from './lib/fleet-vehicle';

export type { AssignmentHandlerValues, OwnerMethodValues } from './lib/maintenance-equipment';
export {
  DEFAULT_EQUIPMENT_ASSIGN_TO,
  computeAssignmentHandlerValues,
  computeIsAssignedFromFields,
  computeOwnerUserId,
  getAssignFields,
  searchIsAssignedDomain,
} from './lib/maintenance-equipment';
