import { describe, expect, test } from 'bun:test';

import {
  adjustSerialWarningMessage,
  shouldAdjustSerialWarning,
  shouldSyncSubcontractProductionsOnWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_move_line.py.

describe('subcontract move line triggers', () => {
  // write, stock_move_line.py:22-26.
  test('a quantity or lot write outside the subcontracting context synchronizes productions', () => {
    expect(shouldSyncSubcontractProductionsOnWrite(false, true, false)).toBe(true);
    expect(shouldSyncSubcontractProductionsOnWrite(false, false, true)).toBe(true);
    expect(shouldSyncSubcontractProductionsOnWrite(false, false, false)).toBe(false);
    expect(shouldSyncSubcontractProductionsOnWrite(true, true, true)).toBe(false);
  });

  // _onchange_serial_number, stock_move_line.py:10-19.
  test('the warning is adapted at a subcontracting location without a lot name', () => {
    expect(
      shouldAdjustSerialWarning({ hasWarning: true, lotName: '', locationIsSubcontract: true }),
    ).toBe(true);
    expect(
      shouldAdjustSerialWarning({ hasWarning: false, lotName: '', locationIsSubcontract: true }),
    ).toBe(false);
    expect(
      shouldAdjustSerialWarning({ hasWarning: true, lotName: 'LOT', locationIsSubcontract: true }),
    ).toBe(false);
    expect(
      shouldAdjustSerialWarning({ hasWarning: true, lotName: '', locationIsSubcontract: false }),
    ).toBe(false);
  });

  test('the message keeps its first paragraph and appends the advice', () => {
    expect(adjustSerialWarningMessage('first\n\nsecond', 'advice')).toBe('first\n\nadvice');
    expect(adjustSerialWarningMessage('only', 'advice')).toBe('only\n\nadvice');
  });
});
