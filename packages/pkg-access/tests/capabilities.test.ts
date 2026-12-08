import { describe, expect, it } from 'bun:test';

import { CAPABILITIES } from '../index';

describe('capability catalog', () => {
  it('is exactly the catalog from ADR 0016, without duplicates', () => {
    expect(CAPABILITIES).toEqual([
      'accounting.createInvoice',
      'accounting.readLedger',
      'accounting.postEntry',
      'accounting.registerPayment',
      'accounting.reverseEntry',
      'accounting.resetToDraft',
      'accounting.lockDates',
      'accounting.manageSettings',
    ]);
    expect(new Set(CAPABILITIES).size).toBe(CAPABILITIES.length);
  });
});
