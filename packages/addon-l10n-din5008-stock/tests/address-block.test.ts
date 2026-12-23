import { describe, expect, test } from 'bun:test';

import { STOCK_ADDRESS_CELL_LABELS, stockAddressBlockPlan } from '../index';

function picking(overrides: Record<string, unknown> = {}) {
  return {
    model: 'stock.picking',
    pickingTypeCode: 'incoming',
    partnerId: 7,
    commercialPartnerId: 7,
    ...overrides,
  };
}

describe('stock address block row', () => {
  test('a picking with a partner shows the row', () => {
    expect(stockAddressBlockPlan(picking()).showRow).toBe(true);
  });

  test('a picking without a partner hides the row', () => {
    expect(stockAddressBlockPlan(picking({ partnerId: null }))).toEqual({
      showRow: false,
      cells: [],
    });
  });

  test('another model hides the row', () => {
    expect(stockAddressBlockPlan({ model: 'sale.order', partnerId: 7 }).showRow).toBe(false);
  });

  test('no record hides the row', () => {
    expect(stockAddressBlockPlan(null).showRow).toBe(false);
    expect(stockAddressBlockPlan(undefined).showRow).toBe(false);
  });

  test('an unlisted operation code keeps the row and adds no cell', () => {
    expect(stockAddressBlockPlan(picking({ pickingTypeCode: 'mrp_operation' }))).toEqual({
      showRow: true,
      cells: [],
    });
  });
});

describe('stock address block cells', () => {
  test('an incoming operation shows the vendor address of the picking partner', () => {
    expect(stockAddressBlockPlan(picking()).cells).toEqual([
      {
        kind: 'vendor',
        label: STOCK_ADDRESS_CELL_LABELS.vendor,
        partnerId: 7,
        taxIdentifier: null,
      },
    ]);
  });

  test('an internal operation shows the warehouse address of the picking partner', () => {
    expect(stockAddressBlockPlan(picking({ pickingTypeCode: 'internal' })).cells).toEqual([
      {
        kind: 'warehouse',
        label: STOCK_ADDRESS_CELL_LABELS.warehouse,
        partnerId: 7,
        taxIdentifier: null,
      },
    ]);
  });

  test('an outgoing operation with three different partners shows beneficiary and customer', () => {
    const plan = stockAddressBlockPlan(
      picking({
        pickingTypeCode: 'outgoing',
        partnerId: 7,
        commercialPartnerId: 5,
        movePartnerIds: [12],
      }),
    );
    expect(plan.cells.map((cell) => cell.kind)).toEqual(['beneficiary', 'customer']);
    expect(plan.cells.map((cell) => cell.partnerId)).toEqual([5, 5]);
  });

  test('a main address equal to the commercial partner hides the beneficiary cell', () => {
    const plan = stockAddressBlockPlan(
      picking({
        pickingTypeCode: 'outgoing',
        partnerId: 7,
        commercialPartnerId: 12,
        movePartnerIds: [12],
      }),
    );
    expect(plan.cells.map((cell) => cell.kind)).toEqual(['customer']);
  });

  test('a main address equal to the picking partner hides the customer cell', () => {
    const plan = stockAddressBlockPlan(
      picking({
        pickingTypeCode: 'outgoing',
        partnerId: 12,
        commercialPartnerId: 5,
        movePartnerIds: [12],
      }),
    );
    expect(plan.cells.map((cell) => cell.kind)).toEqual(['beneficiary']);
  });

  test('all three equal hides both cells but keeps the row', () => {
    expect(
      stockAddressBlockPlan(
        picking({
          pickingTypeCode: 'outgoing',
          partnerId: 7,
          commercialPartnerId: 7,
          movePartnerIds: [7],
        }),
      ),
    ).toEqual({ showRow: true, cells: [] });
  });

  test('an empty main address differs from both partners', () => {
    const plan = stockAddressBlockPlan(
      picking({ pickingTypeCode: 'outgoing', movePartnerIds: [null] }),
    );
    expect(plan.cells.map((cell) => cell.kind)).toEqual(['beneficiary', 'customer']);
  });

  test('no moves falls back to the picking partner as main address', () => {
    const plan = stockAddressBlockPlan(
      picking({ pickingTypeCode: 'outgoing', movePartnerIds: [] }),
    );
    expect(plan.cells).toEqual([]);
  });

  test('an outgoing beneficiary carries the VAT line', () => {
    const plan = stockAddressBlockPlan(
      picking({
        pickingTypeCode: 'outgoing',
        partnerId: 7,
        commercialPartnerId: 5,
        movePartnerIds: [12],
        partnerVat: 'DE123456789',
        partnerCompanyVatLabel: 'USt-IdNr.',
        companyVatLabel: 'USt-IdNr.',
      }),
    );
    expect(plan.cells[0]?.taxIdentifier).toEqual({
      label: 'USt-IdNr.',
      value: 'DE123456789',
    });
  });

  test('a beneficiary without VAT has no VAT line', () => {
    const plan = stockAddressBlockPlan(
      picking({ pickingTypeCode: 'outgoing', commercialPartnerId: 5, movePartnerIds: [12] }),
    );
    expect(plan.cells[0]?.taxIdentifier).toBeNull();
  });

  test('the other cells never carry a VAT line', () => {
    const incoming = stockAddressBlockPlan(picking({ partnerVat: 'DE123' }));
    expect(incoming.cells[0]?.taxIdentifier).toBeNull();
    const customerOnly = stockAddressBlockPlan(
      picking({
        pickingTypeCode: 'outgoing',
        partnerId: 7,
        commercialPartnerId: 12,
        movePartnerIds: [12],
        partnerVat: 'DE123',
        partnerCompanyVatLabel: 'VAT',
        companyVatLabel: 'VAT',
      }),
    );
    expect(customerOnly.cells[0]?.kind).toBe('customer');
    expect(customerOnly.cells[0]?.taxIdentifier).toBeNull();
  });
});
