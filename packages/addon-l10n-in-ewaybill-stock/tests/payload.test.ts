import { describe, expect, test } from 'bun:test';

import { prepareBaseJsonPayloadForStock } from '@odoo/addon-l10n-in-ewaybill-stock';

const base = { supplyType: 'O', subSupplyType: '8', docType: 'CHL' };

describe('prepareBaseJsonPayloadForStock', () => {
  test("sub supply type '8' on a picking adds the description", () => {
    expect(
      prepareBaseJsonPayloadForStock(base, {
        hasPicking: true,
        subTypeCode: '8',
        typeDescription: 'Other reasons',
      }),
    ).toEqual({ ...base, subSupplyDesc: 'Other reasons' });
  });

  test('an empty description is kept as a null key', () => {
    expect(
      prepareBaseJsonPayloadForStock(base, {
        hasPicking: true,
        subTypeCode: '8',
        typeDescription: null,
      }),
    ).toEqual({ ...base, subSupplyDesc: null });
  });

  test('another sub supply type or no picking leaves the payload unchanged', () => {
    expect(
      prepareBaseJsonPayloadForStock(base, {
        hasPicking: true,
        subTypeCode: '10',
        typeDescription: 'Other reasons',
      }),
    ).toEqual(base);
    expect(
      prepareBaseJsonPayloadForStock(base, {
        hasPicking: false,
        subTypeCode: '8',
        typeDescription: 'Other reasons',
      }),
    ).toEqual(base);
  });
});
