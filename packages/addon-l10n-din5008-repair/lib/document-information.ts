// Pure port of the DIN 5008 repair information block.
//
// Source: odoo-old/addons/l10n_din5008_repair/report/
// din5008_repair_templates.xml:5-21 (Odoo 20); the variable is consumed by
// odoo-old/addons/l10n_din5008/report/din5008_report.xml. The QWeb table and
// record access stay in the caller.

import { formatDdMmYyyy } from './calendar-date';
import { isRepairOrder, type RepairRecord } from './repair-record';

/** The label of the printing-date row (the only always-rendered row). */
export const PRINTING_DATE_LABEL = 'Printing Date:';

/** One row of the information table. */
export interface RepairInformationRow {
  readonly label: string;
  readonly value: string;
}

/** The record fields the information block reads. */
export type RepairInformationInput = RepairRecord;

/**
 * The rows of the repair information block (din5008_repair_templates.xml:5-21),
 * in QWeb order: the product to repair and the lot/serial number when the
 * record has them, then the printing date (always rendered; empty when unset).
 */
export function repairInformationRows(
  input: RepairInformationInput | null | undefined,
): RepairInformationRow[] {
  if (!isRepairOrder(input)) return [];
  const rows: RepairInformationRow[] = [];
  if (input?.productName) {
    rows.push({ label: 'Product to Repair:', value: input.productName });
  }
  if (input?.lotName) {
    rows.push({ label: 'Lot/Serial Number:', value: input.lotName });
  }
  rows.push({
    label: PRINTING_DATE_LABEL,
    value: input?.printingDate ? formatDdMmYyyy(input.printingDate) : '',
  });
  return rows;
}
