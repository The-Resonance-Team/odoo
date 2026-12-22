// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_move_send.py
//   _l10n_ae_pint_get_alerts :100-118
// and account_move.py:124-126 (the unregistered predicate of
// _l10n_ae_pint_get_moves_alerts).
//
// Records and recordsets are plain values; `_get_records_action()` is ORM/UI
// and stays the caller's, so the alert carries the records it would open.

import type { AeError, AeErrorLevel } from './errors';

export interface AeAlert<A> {
  readonly message: string;
  readonly level: AeErrorLevel;
  /** The records the alert's button opens (`_get_records_action()`). */
  readonly actionRecords: readonly A[];
  readonly actionText: string;
}

export interface AeAlertsOptions<T, A = T> {
  readonly actionText: string;
  readonly getErrors: (record: T) => readonly AeError[];
  /** The records the button opens for the offending ones, these by default. */
  readonly getActionRecords?: (records: readonly T[]) => readonly A[];
}

/**
 * _l10n_ae_pint_get_alerts (account_move_send.py:100-118): group the records
 * by the error they break (the whole message/code/level value, in insertion
 * order), then one alert per error code, keyed by code, with all the records
 * breaking it. A later code overwrites an earlier alert, as the Odoo dict does.
 */
export function getAeAlerts<T, A = T>(
  records: readonly T[],
  options: AeAlertsOptions<T, A>,
): Record<string, AeAlert<A>> {
  const recordsByError = new Map<string, { error: AeError; records: T[] }>();
  for (const record of records) {
    for (const error of options.getErrors(record)) {
      const key = `${error.errorCode}\u0000${error.message}\u0000${error.level}`;
      const grouped = recordsByError.get(key);
      if (grouped) {
        if (!grouped.records.includes(record)) {
          grouped.records.push(record);
        }
      } else {
        recordsByError.set(key, { error, records: [record] });
      }
    }
  }
  const alertVals: Record<string, AeAlert<A>> = {};
  for (const { error, records: invalidRecords } of recordsByError.values()) {
    const actionRecords: readonly A[] = options.getActionRecords
      ? options.getActionRecords(invalidRecords)
      : (invalidRecords as unknown as readonly A[]);
    alertVals[error.errorCode] = {
      message: error.message,
      level: error.level,
      actionRecords,
      actionText: options.actionText,
    };
  }
  return alertVals;
}

/**
 * `is_unregistered` of _l10n_ae_pint_get_moves_alerts (account_move.py:124-126):
 * a partner without a registration identifier type or value.
 */
export function isUnregisteredAePartner(partner: {
  readonly registrationIdentifierType?: string | null;
  readonly registrationIdentifier?: string | null;
}): boolean {
  return !partner.registrationIdentifierType || !partner.registrationIdentifier;
}
