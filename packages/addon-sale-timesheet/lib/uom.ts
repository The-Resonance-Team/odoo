// Unit of measure helpers for the sale_timesheet ports.
// Odoo compares UoMs by `_has_common_reference`, which walks the parent path
// of the UoM hierarchy (odoo-old/addons/uom/models/uom_uom.py:100-110). This
// repo's addon-uom takes the two paths; the caller resolves them from the DB.

import { hasCommonReference, type UnitOfMeasure } from '@odoo/addon-uom';

export interface TimesheetUom extends UnitOfMeasure {
  /** The UoM's `parent_path`, when the caller resolved it. */
  readonly parentPath?: string;
}

/**
 * `_has_common_reference` for two resolved units: the same unit, or two units
 * with a shared parent path. Without a resolved path only identity matches.
 */
export function sharesUomReference(left: TimesheetUom, right: TimesheetUom): boolean {
  if (left.id === right.id) return true;
  if (left.parentPath === undefined || right.parentPath === undefined) return false;
  return hasCommonReference(left.parentPath, right.parentPath);
}
