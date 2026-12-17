// Public entry point: pure ports of Odoo 20 stock_maintenance
// (maintenance.equipment serial matching and matched-serial action, and
// stock.location equipment counts and equipment action). Implementation lives
// in lib/ and is private (packages/README.md). Views and ORM/DML are not
// ported; docs/diff/stock-maintenance.md maps every method to ported, unknown
// or out of scope.

export type { MatchSerialInput, OpenMatchedSerialActionInput } from './lib/maintenance-equipment';
export { buildOpenMatchedSerialAction, computeMatchSerial } from './lib/maintenance-equipment';

export type { LocationEquipmentCount } from './lib/stock-location';
export { buildEquipmentAction, computeEquipmentCounts } from './lib/stock-location';
