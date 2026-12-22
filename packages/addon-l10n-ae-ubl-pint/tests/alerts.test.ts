import { describe, expect, test } from 'bun:test';

import { getAeAlerts, isUnregisteredAePartner, type AeError } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_move_send.py
// :100-118 and account_move.py:124-126 (Odoo 20 @ 67611077d3ee).

interface Record {
  readonly id: string;
  readonly errors: readonly AeError[];
}

const errorX: AeError = { message: 'X', errorCode: 'x', level: 'danger' };
const errorY: AeError = { message: 'Y', errorCode: 'y', level: 'warning' };

const getErrors = (record: Record) => record.errors;

describe('alert aggregation (account_move_send.py:100-118)', () => {
  test('one alert per error code, with every record breaking it', () => {
    const records: Record[] = [
      { id: 'a', errors: [errorX] },
      { id: 'b', errors: [errorX, errorY] },
    ];
    const alerts = getAeAlerts(records, { actionText: 'View Invoice(s)', getErrors });
    expect(Object.keys(alerts)).toEqual(['x', 'y']);
    expect(alerts.x).toEqual({
      message: 'X',
      level: 'danger',
      actionRecords: [records[0], records[1]],
      actionText: 'View Invoice(s)',
    });
    expect(alerts.y.actionRecords).toEqual([records[1]]);
  });

  test('the same record is not repeated for the same error', () => {
    const record: Record = { id: 'a', errors: [errorX, errorX] };
    expect(getAeAlerts([record], { actionText: '', getErrors }).x.actionRecords).toEqual([record]);
  });

  test('a later error code overwrites the alert, as the Odoo dict does', () => {
    const records: Record[] = [
      { id: 'a', errors: [{ message: 'first', errorCode: 'same', level: 'danger' }] },
      { id: 'b', errors: [{ message: 'second', errorCode: 'same', level: 'danger' }] },
    ];
    const alerts = getAeAlerts(records, { actionText: '', getErrors });
    expect(alerts.same.message).toBe('second');
    expect(alerts.same.actionRecords).toEqual([records[1]]);
  });

  test('a custom action record mapping is applied to the offending records', () => {
    const lineA = { id: 'line-a', errors: [errorX], move: 'move-1' };
    const lineB = { id: 'line-b', errors: [errorX], move: 'move-1' };
    const alerts = getAeAlerts([lineA, lineB], {
      actionText: 'View Invoice(s)',
      getErrors,
      getActionRecords: (records) => [...new Set(records.map((record) => record.move))],
    });
    expect(alerts.x.actionRecords).toEqual(['move-1']);
  });
});

describe('unregistered partner (account_move.py:124-126)', () => {
  test('a type and an identifier are both needed', () => {
    expect(isUnregisteredAePartner({})).toBe(true);
    expect(isUnregisteredAePartner({ registrationIdentifierType: 'TL' })).toBe(true);
    expect(isUnregisteredAePartner({ registrationIdentifier: '1' })).toBe(true);
    expect(
      isUnregisteredAePartner({ registrationIdentifierType: 'TL', registrationIdentifier: '1' }),
    ).toBe(false);
  });
});
