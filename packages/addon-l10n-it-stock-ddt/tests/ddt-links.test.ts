import { describe, expect, test } from 'bun:test';

import {
  computeDdtIds,
  ediTemplateValues,
  getDdtValues,
  linkedDdtsAction,
  type DdtInvoiceLineRef,
  type DdtMoveRef,
  type DdtRelatedInvoiceLineRef,
  type DdtSaleLineRef,
  type DdtValuesInput,
} from '@odoo/addon-l10n-it-stock-ddt';

// Source: odoo-old/addons/l10n_it_stock_ddt/models/account_invoice.py
// (Odoo 20 @ 67611077d3ee) and its tests. Odoo runs these through the ORM;
// the rewrite supplies the same field values.

const UNIT = { id: 1n, factor: 1 };
const DOZEN = { id: 2n, factor: 12 };
const DIGITS = 2;

function move(overrides: Partial<DdtMoveRef> & { id: number; pickingId: number }): DdtMoveRef {
  return {
    state: 'done',
    locationDestUsage: 'customer',
    pickingTypeCode: 'outgoing',
    date: '2024-01-01 10:00:00',
    productQty: 1,
    uom: UNIT,
    saleLineId: 10,
    ...overrides,
  };
}

function relatedLine(
  overrides: Partial<DdtRelatedInvoiceLineRef> & { id: number },
): DdtRelatedInvoiceLineRef {
  return {
    moveId: 1000 + overrides.id,
    moveState: 'posted',
    moveType: 'out_invoice',
    invoiceDate: '2024-01-01',
    quantity: 1,
    uom: UNIT,
    productUom: UNIT,
    ...overrides,
  };
}

function invoiceLine(overrides: Partial<DdtInvoiceLineRef> & { id: number }): DdtInvoiceLineRef {
  return { saleLineIds: [10], ...overrides };
}

function saleLine(overrides: Partial<DdtSaleLineRef> & { id: number }): DdtSaleLineRef {
  return { moveIds: [], invoiceLineIds: [], ...overrides };
}

function values(overrides: Partial<DdtValuesInput> = {}): DdtValuesInput {
  return {
    moveType: 'out_invoice',
    state: 'posted',
    invoiceLines: [],
    saleLines: [saleLine({ id: 10 })],
    moves: [],
    relatedInvoiceLines: [],
    productUnitDigits: DIGITS,
    ...overrides,
  };
}

describe('_get_ddt_values only for posted customer invoices (:36-45)', () => {
  test('a non-customer-invoice or unposted move returns no link', () => {
    const linked = values({
      invoiceLines: [invoiceLine({ id: 101 })],
      saleLines: [saleLine({ id: 10, moveIds: [1] })],
      moves: [move({ id: 1, pickingId: 201 })],
    });
    expect(getDdtValues({ ...linked, moveType: 'out_refund' }).size).toBe(0);
    expect(getDdtValues({ ...linked, state: 'draft' }).size).toBe(0);
  });
});

describe('_get_ddt_values single-move branch (:52-54)', () => {
  test('a line with one done outgoing move claims its picking', () => {
    const result = getDdtValues(
      values({
        invoiceLines: [invoiceLine({ id: 101 })],
        saleLines: [saleLine({ id: 10, moveIds: [1] })],
        moves: [move({ id: 1, pickingId: 201 })],
      }),
    );
    expect([...result]).toEqual([[201, [1]]]);
  });

  test('moves must be done, to a customer location, from an outgoing type', () => {
    const rejected: Partial<DdtMoveRef>[] = [
      { state: 'assigned' },
      { locationDestUsage: 'internal' },
      { pickingTypeCode: 'internal' },
    ];
    for (const overrides of rejected) {
      const result = getDdtValues(
        values({
          invoiceLines: [invoiceLine({ id: 101 })],
          saleLines: [saleLine({ id: 10, moveIds: [1] })],
          moves: [move({ id: 1, pickingId: 201, ...overrides })],
        }),
      );
      expect(result.size).toBe(0);
    }
  });

  test('the same move through two sale lines is still one move', () => {
    const result = getDdtValues(
      values({
        invoiceLines: [invoiceLine({ id: 101, saleLineIds: [10, 11] })],
        saleLines: [saleLine({ id: 10, moveIds: [1] }), saleLine({ id: 11, moveIds: [1] })],
        moves: [move({ id: 1, pickingId: 201 })],
      }),
    );
    expect([...result]).toEqual([[201, [1]]]);
  });
});

describe('_get_ddt_values line numbering (:46-49, :53-54)', () => {
  test('sections and notes are skipped and do not count', () => {
    const result = getDdtValues(
      values({
        invoiceLines: [
          invoiceLine({ id: 100, displayType: 'line_section' }),
          invoiceLine({ id: 101 }),
          invoiceLine({ id: 102, displayType: 'line_note' }),
          invoiceLine({ id: 103 }),
        ],
        saleLines: [saleLine({ id: 10, moveIds: [1] })],
        moves: [move({ id: 1, pickingId: 201 })],
      }),
    );
    expect([...result]).toEqual([[201, [1, 2]]]);
  });
});

describe('_get_ddt_values FIFO branch (:55-80)', () => {
  test('each invoice maps to the delivery it covers (test_ddt_flow_2)', () => {
    const flow = values({
      saleLines: [saleLine({ id: 10, moveIds: [1, 2], invoiceLineIds: [101, 102] })],
      moves: [
        move({ id: 1, pickingId: 201, date: '2024-01-01 10:00:00', productQty: 1 }),
        move({ id: 2, pickingId: 202, date: '2024-01-02 10:00:00', productQty: 2 }),
      ],
      relatedInvoiceLines: [
        relatedLine({ id: 101, moveId: 301, invoiceDate: '2024-01-01', quantity: 1 }),
        relatedLine({ id: 102, moveId: 302, invoiceDate: '2024-01-02', quantity: 2 }),
      ],
    });
    expect([...getDdtValues({ ...flow, invoiceLines: [invoiceLine({ id: 101 })] })]).toEqual([
      [201, [1]],
    ]);
    expect([...getDdtValues({ ...flow, invoiceLines: [invoiceLine({ id: 102 })] })]).toEqual([
      [202, [1]],
    ]);
  });

  test('an invoice only claims what its quantity covers (test_ddt_invoice_links_only_covered_pickings)', () => {
    const result = getDdtValues(
      values({
        invoiceLines: [invoiceLine({ id: 101 })],
        saleLines: [saleLine({ id: 10, moveIds: [1, 2, 3], invoiceLineIds: [101] })],
        moves: [
          move({ id: 1, pickingId: 201, date: '2024-01-01 10:00:00' }),
          move({ id: 2, pickingId: 202, date: '2024-01-02 10:00:00' }),
          move({ id: 3, pickingId: 203, date: '2024-01-03 10:00:00' }),
        ],
        relatedInvoiceLines: [relatedLine({ id: 101, quantity: 2 })],
      }),
    );
    expect([...result.keys()]).toEqual([201, 202]);
  });

  test('the invoice line quantity is converted to the product UoM', () => {
    const input = values({
      invoiceLines: [invoiceLine({ id: 101 })],
      saleLines: [saleLine({ id: 10, moveIds: [1, 2], invoiceLineIds: [101] })],
      moves: [
        move({ id: 1, pickingId: 201, date: '2024-01-01 10:00:00', productQty: 6 }),
        move({ id: 2, pickingId: 202, date: '2024-01-02 10:00:00', productQty: 6 }),
      ],
      relatedInvoiceLines: [relatedLine({ id: 101, quantity: 1, uom: DOZEN, productUom: UNIT })],
    });
    // One dozen on the invoice covers both 6-unit deliveries; without the
    // conversion only the first would be covered.
    expect([...getDdtValues(input).keys()]).toEqual([201, 202]);
  });

  test('invoice lines are consumed by invoice date, not supply order', () => {
    const flow = values({
      saleLines: [saleLine({ id: 10, moveIds: [1, 2], invoiceLineIds: [101, 102] })],
      moves: [
        move({ id: 1, pickingId: 201, date: '2024-01-01 10:00:00', productQty: 1 }),
        move({ id: 2, pickingId: 202, date: '2024-01-02 10:00:00', productQty: 2 }),
      ],
      // Supplied in reverse: the FIFO sort must put the earlier invoice first.
      relatedInvoiceLines: [
        relatedLine({ id: 102, moveId: 302, invoiceDate: '2024-01-02', quantity: 2 }),
        relatedLine({ id: 101, moveId: 301, invoiceDate: '2024-01-01', quantity: 1 }),
      ],
    });
    expect([...getDdtValues({ ...flow, invoiceLines: [invoiceLine({ id: 101 })] })]).toEqual([
      [201, [1]],
    ]);
    expect([...getDdtValues({ ...flow, invoiceLines: [invoiceLine({ id: 102 })] })]).toEqual([
      [202, [1]],
    ]);
  });

  test('without any posted customer invoice line Odoo would crash; the port throws', () => {
    const input = values({
      invoiceLines: [invoiceLine({ id: 101 })],
      saleLines: [saleLine({ id: 10, moveIds: [1, 2], invoiceLineIds: [] })],
      moves: [move({ id: 1, pickingId: 201 }), move({ id: 2, pickingId: 202 })],
    });
    expect(() => getDdtValues(input)).toThrow('no posted customer invoice line');
  });

  test('a dangling reference is reported instead of silently skipped', () => {
    const input = values({
      invoiceLines: [invoiceLine({ id: 101 })],
      saleLines: [saleLine({ id: 10, moveIds: [9] })],
    });
    expect(() => getDdtValues(input)).toThrow('stock.move 9 is not supplied');
  });
});

describe('_compute_ddt_ids (:83-95)', () => {
  const linked = values({
    invoiceLines: [invoiceLine({ id: 101 })],
    saleLines: [saleLine({ id: 10, moveIds: [1] })],
    moves: [move({ id: 1, pickingId: 201 })],
  });

  test('an Italian customer invoice links its DDTs and counts them', () => {
    expect(computeDdtIds({ ...linked, fiscalCountryCode: 'IT' })).toEqual({
      ddtIds: [201],
      ddtCount: 1,
    });
  });

  test('another fiscal country or move type links nothing', () => {
    expect(computeDdtIds({ ...linked, fiscalCountryCode: 'US' })).toEqual({
      ddtIds: [],
      ddtCount: 0,
    });
    expect(computeDdtIds({ ...linked, moveType: 'out_refund', fiscalCountryCode: 'IT' })).toEqual({
      ddtIds: [],
      ddtCount: 0,
    });
  });

  test('a draft invoice links nothing even in Italy', () => {
    expect(computeDdtIds({ ...linked, state: 'draft', fiscalCountryCode: 'IT' })).toEqual({
      ddtIds: [],
      ddtCount: 0,
    });
  });
});

describe('get_linked_ddts (:97-105)', () => {
  test('opens the linked deliveries with an id-in domain', () => {
    expect(linkedDdtsAction([3, 1])).toEqual({
      type: 'ir.actions.act_window',
      view_mode: 'list,form',
      name: 'Linked deliveries',
      res_model: 'stock.picking',
      domain: [['id', 'in', [3, 1]]],
    });
  });
});

describe('_l10n_it_edi_get_values (:107-110)', () => {
  test('adds ddt_dict without mutating the base values', () => {
    const base = { other: 1, ddt_dict: null };
    const ddtDict = new Map([[201, [1]]]);
    expect(ediTemplateValues(base, ddtDict)).toEqual({ other: 1, ddt_dict: ddtDict });
    expect(base).toEqual({ other: 1, ddt_dict: null });
  });
});
