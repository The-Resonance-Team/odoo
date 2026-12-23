import { describe, expect, test } from 'bun:test';

import { l10nInWarehouseAddress, type SaleInvoiceLine } from '../index';

// Ported from odoo-old/addons/l10n_in_sale_stock/models/account_move.py:10-16
// on top of l10n_in/models/account_invoice.py:459-463 (Odoo 20 @ 67611077d3ee).

interface Partner {
  readonly id: bigint;
  readonly name: string;
}

const warehouseA: Partner = { id: 1n, name: 'Warehouse A' };
const warehouseB: Partner = { id: 2n, name: 'Warehouse B' };
const base: Partner = { id: 9n, name: 'Company' };

const line = (partners: (Partner | null)[]): SaleInvoiceLine<Partner> => ({
  saleLines: partners.map((warehousePartner) => ({ warehousePartner })),
});

describe('l10nInWarehouseAddress (account_move.py:10-16)', () => {
  test('no sale line keeps the base address', () => {
    expect(l10nInWarehouseAddress([line([]), line([])], base)).toBe(base);
  });

  test('one sale line with one warehouse returns that partner', () => {
    expect(l10nInWarehouseAddress([line([warehouseA])], base)).toBe(warehouseA);
  });

  test('mapped partners are deduplicated by id before the length test', () => {
    expect(l10nInWarehouseAddress([line([warehouseA]), line([warehouseA, warehouseA])], base)).toBe(
      warehouseA,
    );
  });

  test('two distinct warehouse partners fall back to the base address', () => {
    expect(l10nInWarehouseAddress([line([warehouseA, warehouseB])], base)).toBe(base);
  });

  test('a sale line without a warehouse partner maps nothing and keeps the base', () => {
    expect(l10nInWarehouseAddress([line([null])], base)).toBe(base);
  });

  test('invoice lines without a sale line add nothing to the mapping', () => {
    expect(l10nInWarehouseAddress([line([]), line([warehouseB])], base)).toBe(warehouseB);
  });

  test('several sale lines of one invoice line all contribute', () => {
    expect(l10nInWarehouseAddress([line([warehouseA, warehouseB]), line([warehouseA])], base)).toBe(
      base,
    );
    expect(l10nInWarehouseAddress([line([warehouseA, warehouseA, null])], base)).toBe(warehouseA);
  });

  test('the base address may itself be empty', () => {
    expect(l10nInWarehouseAddress([line([warehouseA, warehouseB])], null)).toBeNull();
    expect(l10nInWarehouseAddress([line([])], null)).toBeNull();
  });
});
