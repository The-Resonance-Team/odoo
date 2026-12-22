// Pure port of the DIN 5008 repair document title.
//
// Source: odoo-old/addons/l10n_din5008_repair/report/
// din5008_repair_templates.xml:23-28 (Odoo 20), consumed by
// odoo-old/addons/l10n_din5008/report/din5008_report.xml. The QWeb span
// stays in the caller.

import { isRepairOrder } from './repair-record';

/** The title of a repair order in draft (a quotation). */
export const REPAIR_QUOTATION_TITLE = 'Repair Quotation';

/** The title of a repair order in any other state. */
export const REPAIR_ORDER_TITLE = 'Repair Order';

/** The fields the title reads. */
export interface RepairTitleInput {
  readonly _name?: string | null;
  readonly state?: string | null;
}

/**
 * The document title (`span t-if="o and o._name == 'repair.order'"`):
 * "Repair Quotation" in draft, "Repair Order" otherwise, and null when the
 * record is not a repair order (QWeb renders nothing).
 */
export function repairDocumentTitle(input: RepairTitleInput | null | undefined): string | null {
  if (!isRepairOrder(input)) return null;
  return input?.state === 'draft' ? REPAIR_QUOTATION_TITLE : REPAIR_ORDER_TITLE;
}
