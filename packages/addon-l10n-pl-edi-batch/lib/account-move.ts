// The "import from KSeF" button decision of the KSeF batch download, ported
// from Odoo 20's l10n_pl_edi_batch/models/account_move.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/account_move.py
//   action_l10n_pl_edi_import_from_ksef (:9-36)
//
// The client action wrapper, the recordset, the cron lock and the batch
// creation stay with the caller: this module decides the notification.

export interface KsefBatchNotification {
  readonly type: 'info' | 'success';
  readonly message: string;
}

/** The notification when a request is already running or too recent (account_move.py:23). */
export const KSEF_BATCH_BUSY_NOTIFICATION: KsefBatchNotification = {
  type: 'info',
  message: 'Bills were just requested from KSeF.',
};

/** The notification once the request is made (account_move.py:36). */
export const KSEF_BATCH_REQUESTED_NOTIFICATION: KsefBatchNotification = {
  type: 'success',
  message: 'Bills requested from KSeF.',
};

export interface ImportFromKsefInput {
  /** The "request recent bills" cron row lock was taken (account_move.py:24-26). */
  readonly lockAcquired: boolean;
  /** A batch was requested within TODAY_REQUEST_DELAY (account_move.py:28-31). */
  readonly recentlyRequested: boolean;
  /** A today batch is still in progress (account_move.py:32). */
  readonly todayInProgress: boolean;
}

/**
 * action_l10n_pl_edi_import_from_ksef (account_move.py:9-36): without the
 * lock, within the cooldown, or while a today batch is in progress, nothing is
 * requested and the user is told the bills were just requested; otherwise the
 * request is made and the user is told so.
 */
export function importFromKsefNotification(input: ImportFromKsefInput): KsefBatchNotification {
  if (!input.lockAcquired || input.recentlyRequested || input.todayInProgress) {
    return KSEF_BATCH_BUSY_NOTIFICATION;
  }
  return KSEF_BATCH_REQUESTED_NOTIFICATION;
}
