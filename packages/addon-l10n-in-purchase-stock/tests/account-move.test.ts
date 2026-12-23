import { describe, expect, test } from 'bun:test';

import {
  l10nInWarehouseAddress,
  type PurchaseInvoiceLine,
} from '@odoo/addon-l10n-in-purchase-stock';

// Ported from odoo-old/addons/l10n_in_purchase_stock/models/account_move.py:10-17
// on top of l10n_in/models/account_invoice.py:459-463 (Odoo 20 @ 67611077d3ee).

interface Partner {
  readonly id: bigint;
  readonly name: string;
}

const warehouseA: Partner = { id: 1n, name: 'Warehouse A' };
const warehouseB: Partner = { id: 2n, name: 'Warehouse B' };
const base: Partner = { id: 9n, name: 'Company' };

const line = (partners: Partner[] | null): PurchaseInvoiceLine<Partner> => ({
  purchaseLine: partners === null ? null : { moveWarehousePartners: partners },
});

describe('l10nInWarehouseAddress (account_move.py:10-17)', () => {
  test('no purchase line keeps the base address', () => {
    expect(l10nInWarehouseAddress([line(null), line(null)], base)).toBe(base);
  });

  test('one purchase line with one warehouse move returns that partner', () => {
    expect(l10nInWarehouseAddress([line([warehouseA])], base)).toBe(warehouseA);
  });

  test('mapped partners are deduplicated by id before the length test', () => {
    expect(l10nInWarehouseAddress([line([warehouseA]), line([warehouseA])], base)).toBe(warehouseA);
  });

  test('two distinct warehouse partners fall back to the base address', () => {
    expect(l10nInWarehouseAddress([line([warehouseA, warehouseB])], base)).toBe(base);
  });

  test('a purchase line without moves maps nothing and keeps the base', () => {
    expect(l10nInWarehouseAddress([line([])], base)).toBe(base);
  });

  test('lines without a purchase line add nothing to the mapping', () => {
    expect(l10nInWarehouseAddress([line(null), line([warehouseB])], base)).toBe(warehouseB);
  });

  test('the base address may itself be empty', () => {
    expect(l10nInWarehouseAddress([line([warehouseA, warehouseB])], null)).toBeNull();
  });
});
