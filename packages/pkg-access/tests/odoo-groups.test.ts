import { describe, expect, it } from 'bun:test';

import { CAPABILITIES, ODOO_ACCOUNTING_GROUP_CAPABILITIES } from '../index';

describe('Odoo accounting group mapping (ADR 0016)', () => {
  it('maps each group to exactly the capabilities the ADR grants it', () => {
    expect(ODOO_ACCOUNTING_GROUP_CAPABILITIES).toEqual({
      group_account_invoice: ['accounting.createInvoice', 'accounting.registerPayment'],
      group_account_readonly: ['accounting.readLedger'],
      group_account_user: ['accounting.postEntry'],
      group_account_manager: [
        'accounting.reverseEntry',
        'accounting.resetToDraft',
        'accounting.lockDates',
        'accounting.manageSettings',
      ],
    });
  });

  it('only maps capabilities from the catalog', () => {
    for (const capabilities of Object.values(ODOO_ACCOUNTING_GROUP_CAPABILITIES)) {
      for (const capability of capabilities) {
        expect(CAPABILITIES).toContain(capability);
      }
    }
  });

  it('grants every catalog capability to some group', () => {
    const mapped = new Set(Object.values(ODOO_ACCOUNTING_GROUP_CAPABILITIES).flat());
    expect([...mapped].sort()).toEqual([...CAPABILITIES].sort());
  });
});
