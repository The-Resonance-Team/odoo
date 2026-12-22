// Public entry point: pure ports of Odoo 20 l10n_din5008_repair report
// behavior (the repair-order information block, document title, address block
// plan and the printing-date default). Implementation lives in lib/ and is
// private (packages/README.md). ORM loading, views, QWeb reports and
// translations are not ported.

export type { RepairRecord } from './lib/repair-record';
export { REPAIR_ORDER_MODEL, isRepairOrder } from './lib/repair-record';

export type { CalendarDate, DateParts } from './lib/calendar-date';
export { formatDdMmYyyy, parseCalendarDate } from './lib/calendar-date';

export { printingDateDefault } from './lib/printing-date';

export type { RepairInformationInput, RepairInformationRow } from './lib/document-information';
export { PRINTING_DATE_LABEL, repairInformationRows } from './lib/document-information';

export type { RepairTitleInput } from './lib/document-title';
export {
  REPAIR_ORDER_TITLE,
  REPAIR_QUOTATION_TITLE,
  repairDocumentTitle,
} from './lib/document-title';

export type { RepairAddressBlockInput, RepairAddressBlockPlan } from './lib/address-block';
export { ADDRESS_CONTACT_FIELDS, repairAddressBlockPlan, taxIdLabel } from './lib/address-block';
