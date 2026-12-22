import { describe, expect, test } from 'bun:test';

import { PRINTING_DATE_LABEL, repairInformationRows } from '../index';

describe('repair information block', () => {
  test('lists product, lot and printing date in QWeb order', () => {
    expect(
      repairInformationRows({
        _name: 'repair.order',
        productName: 'Laptop',
        lotName: 'SN-001',
        printingDate: '2026-02-09',
      }),
    ).toEqual([
      { label: 'Product to Repair:', value: 'Laptop' },
      { label: 'Lot/Serial Number:', value: 'SN-001' },
      { label: PRINTING_DATE_LABEL, value: '09.02.2026' },
    ]);
  });

  test('the printing date row always renders, empty when unset', () => {
    expect(repairInformationRows({ _name: 'repair.order' })).toEqual([
      { label: PRINTING_DATE_LABEL, value: '' },
    ]);
  });

  test('no rows for another model', () => {
    expect(repairInformationRows({ _name: 'sale.order', printingDate: '2026-02-09' })).toEqual([]);
    expect(repairInformationRows(null)).toEqual([]);
  });
});
