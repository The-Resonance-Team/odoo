import { describe, expect, test } from 'bun:test';

import { carrierFilterEnabled, checkBatchConsistency, validateCarrier } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:425-446 and
// stock_picking_batch.py:169-188.

describe('carrier filter (stock_picking.py:436-446)', () => {
  test('without the batch group only enabled pickings are validated', () => {
    expect(
      carrierFilterEnabled({
        userHasBatchGroup: false,
        enable: true,
        validateCarrierContext: false,
        companyFiscalCountryCode: 'RO',
      }),
    ).toBe(true);
    expect(
      carrierFilterEnabled({
        userHasBatchGroup: false,
        enable: false,
        validateCarrierContext: true,
        companyFiscalCountryCode: 'RO',
      }),
    ).toBe(false);
  });

  test('with the batch group every Romanian picking is validated', () => {
    const base = {
      userHasBatchGroup: true,
      enable: false,
      validateCarrierContext: false,
      companyFiscalCountryCode: 'RO',
    };
    expect(carrierFilterEnabled(base)).toBe(false);
    expect(carrierFilterEnabled({ ...base, enable: true })).toBe(true);
    expect(carrierFilterEnabled({ ...base, validateCarrierContext: true })).toBe(true);
    expect(carrierFilterEnabled({ ...base, companyFiscalCountryCode: 'VN', enable: true })).toBe(
      false,
    );
  });
});

describe('carrier validation (stock_picking.py:425-434)', () => {
  const pickingName = 'WH/OUT/00001';

  test('a picking needs a carrier', () => {
    expect(validateCarrier({ carrier: null, pickingName })).toBe(
      'The picking WH/OUT/00001 is missing a delivery carrier.',
    );
  });

  test('the carrier needs its partner', () => {
    expect(validateCarrier({ carrier: {}, pickingName })).toBe(
      'The delivery carrier of WH/OUT/00001 is missing the partner field value.',
    );
  });

  test('a complete carrier passes', () => {
    expect(
      validateCarrier({
        carrier: { partner: { name: 'RO Shipping Partner' } },
        pickingName,
      }),
    ).toBeNull();
  });
});

describe('batch consistency (stock_picking_batch.py:169-188)', () => {
  test('all pickings share the carrier and the commercial partner', () => {
    expect(checkBatchConsistency({ carrierIds: [1, 1], commercialPartnerIds: [7, 7] })).toBeNull();
    expect(
      checkBatchConsistency({ carrierIds: [false, false], commercialPartnerIds: [7, 7] }),
    ).toBeNull();
  });

  test('the carrier is checked before the commercial partner', () => {
    expect(checkBatchConsistency({ carrierIds: [1, 2], commercialPartnerIds: [7, 8] })).toBe(
      'All Pickings in a Batch Transfer should have the same Carrier',
    );
    expect(checkBatchConsistency({ carrierIds: [1, 1], commercialPartnerIds: [7, 8] })).toBe(
      'All Pickings in a Batch Transfer should have the same Commercial Partner',
    );
  });
});
