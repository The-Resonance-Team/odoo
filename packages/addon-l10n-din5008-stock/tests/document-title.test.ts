import { describe, expect, test } from 'bun:test';

import { stockDocumentTitle } from '../index';

function picking(overrides: Record<string, unknown> = {}) {
  return {
    model: 'stock.picking',
    pickingTypeCode: 'outgoing',
    pickingName: 'WH/OUT/00001',
    ...overrides,
  };
}

describe('stock document title', () => {
  test('the report name precedes the picking name', () => {
    expect(stockDocumentTitle(picking())).toEqual({
      reportName: 'Delivery Note',
      pickingName: 'WH/OUT/00001',
      text: 'Delivery Note WH/OUT/00001',
    });
  });

  test('each stock operation code has its title', () => {
    expect(stockDocumentTitle(picking({ pickingTypeCode: 'incoming' }))?.text).toBe(
      'Goods Receipt Note WH/OUT/00001',
    );
    expect(stockDocumentTitle(picking({ pickingTypeCode: 'internal' }))?.text).toBe(
      'Internal Move WH/OUT/00001',
    );
  });

  test('an unlisted code renders only the picking name', () => {
    expect(stockDocumentTitle(picking({ pickingTypeCode: 'mrp_operation' }))).toEqual({
      reportName: null,
      pickingName: 'WH/OUT/00001',
      text: 'WH/OUT/00001',
    });
  });

  test('a missing code renders only the picking name', () => {
    expect(stockDocumentTitle(picking({ pickingTypeCode: null }))?.text).toBe('WH/OUT/00001');
  });

  test('a missing name renders only the report name', () => {
    expect(stockDocumentTitle(picking({ pickingName: null }))).toEqual({
      reportName: 'Delivery Note',
      pickingName: '',
      text: 'Delivery Note',
    });
  });

  test('both parts empty renders nothing', () => {
    expect(stockDocumentTitle(picking({ pickingTypeCode: 'unknown', pickingName: '' }))?.text).toBe(
      '',
    );
  });

  test('another model has no title, so the base layout fallback stays in charge', () => {
    expect(stockDocumentTitle({ model: 'sale.order', pickingName: 'S0001' })).toBeNull();
  });

  test('no record has no title', () => {
    expect(stockDocumentTitle(null)).toBeNull();
    expect(stockDocumentTitle(undefined)).toBeNull();
  });
});
