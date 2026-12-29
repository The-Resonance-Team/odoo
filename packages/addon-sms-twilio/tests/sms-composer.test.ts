import { describe, expect, test } from 'bun:test';

import { planMassSmsRecordCompanies } from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/models/sms_composer.py:7-16.

describe('planMassSmsRecordCompanies (_prepare_mass_sms_values, :7-16)', () => {
  test('company_id wins when the model has it', () => {
    const result = planMassSmsRecordCompanies(
      [{ id: 1n, fields: ['company_id', 'record_company_id'], companyId: 5n, recordCompanyId: 9n }],
      1n,
    );
    expect(result).toEqual(new Map([[1n, 5n]]));
  });

  test('record_company_id is the second choice', () => {
    expect(
      planMassSmsRecordCompanies(
        [{ id: 1n, fields: ['record_company_id'], recordCompanyId: 9n }],
        1n,
      ),
    ).toEqual(new Map([[1n, 9n]]));
  });

  test('the current company is the fallback', () => {
    expect(planMassSmsRecordCompanies([{ id: 1n, fields: ['name'] }], 1n)).toEqual(
      new Map([[1n, 1n]]),
    );
  });

  test('an unset company field stays empty (Odoo False)', () => {
    expect(
      planMassSmsRecordCompanies([{ id: 1n, fields: ['company_id'], companyId: null }], 1n),
    ).toEqual(new Map([[1n, null]]));
  });

  test('one entry per record, in record order', () => {
    expect(
      planMassSmsRecordCompanies(
        [
          { id: 2n, fields: [], companyId: null },
          { id: 1n, fields: ['company_id'], companyId: 4n },
        ],
        7n,
      ),
    ).toEqual(
      new Map([
        [2n, 7n],
        [1n, 4n],
      ]),
    );
  });
});
