// The lunch.supplier ir.cron plan of _sync_cron
// (addons/lunch/models/lunch_supplier.py:94-119, pinned 67611077d3ee).
// The cron record and its writes are the caller's.

import { planCronSync, type CronSyncValues } from './cron';
import type { SupplierSendBy } from './lunch-supplier';

export const AUTOMATIC_EMAIL_TIME_RANGE_MESSAGE =
  'Automatic Email Sending Time should be between 0 and 24';

/** The cron name of _sync_cron. */
export function supplierCronName(supplierName: string): string {
  return `Lunch: send automatic email to ${supplierName}`;
}

/** The cron code of _sync_cron. */
export function supplierCronCode(supplierId: number): string {
  return [
    '# This cron is dynamically controlled by Lunch Supplier.',
    '# Do NOT modify this cron, modify the related record instead.',
    `env['lunch.supplier'].browse([${supplierId}])._send_auto_email()`,
  ].join('\n');
}

export interface SupplierCronSyncInput {
  readonly now: Date;
  readonly lastCall: Date | null;
  readonly timeZone: string;
  readonly automaticEmailTime: number;
  readonly active: boolean;
  readonly sendBy: SupplierSendBy;
  readonly supplierName: string;
  readonly supplierId: number;
}

/** _sync_cron, with the cron record reduced to its lastcall. */
export function planSupplierCronSync(input: SupplierCronSyncInput): CronSyncValues {
  return planCronSync({
    now: input.now,
    lastCall: input.lastCall,
    timeZone: input.timeZone,
    time: input.automaticEmailTime,
    active: input.active && input.sendBy === 'mail',
    name: supplierCronName(input.supplierName),
    code: supplierCronCode(input.supplierId),
  });
}

/** The automatic_email_time range constraint, as a message or null. */
export function checkAutomaticEmailTime(value: number): string | null {
  return value >= 0 && value <= 24 ? null : AUTOMATIC_EMAIL_TIME_RANGE_MESSAGE;
}
