import { describe, expect, test } from 'bun:test';

import {
  formatDdMmYyyy,
  purchaseInformationRows,
  purchaseNameLabel,
  type PurchaseInformationInput,
} from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_purchase/report/din5008_purchase_order_templates.xml:3-38.

const order = (overrides: Partial<PurchaseInformationInput> = {}): PurchaseInformationInput => ({
  model: 'purchase.order',
  state: 'purchase',
  ...overrides,
});

describe('formatDdMmYyyy', () => {
  test('formats the QWeb dd.MM.yyyy pattern (din5008_purchase_order_templates.xml:22,26,30)', () => {
    expect(formatDdMmYyyy('2026-12-22')).toBe('22.12.2026');
    expect(formatDdMmYyyy('2026-01-05')).toBe('05.01.2026');
    expect(formatDdMmYyyy('2024-02-29')).toBe('29.02.2024');
  });

  test('rejects malformed and impossible calendar days', () => {
    expect(() => formatDdMmYyyy('22.12.2026')).toThrow();
    expect(() => formatDdMmYyyy('2026-02-30')).toThrow();
    expect(() => formatDdMmYyyy('2023-02-29')).toThrow();
  });
});

describe('purchaseNameLabel', () => {
  test('labels the order name by state (din5008_purchase_order_templates.xml:7-9)', () => {
    expect(purchaseNameLabel('draft')).toBe('Request for Quotation No.:');
    expect(purchaseNameLabel('sent')).toBe('Purchase Order No.:');
    expect(purchaseNameLabel('to approve')).toBe('Purchase Order No.:');
    expect(purchaseNameLabel('purchase')).toBe('Purchase Order No.:');
    expect(purchaseNameLabel('cancel')).toBe('Cancelled Purchase Order No.:');
  });

  test('an unlisted state has no label cell', () => {
    expect(purchaseNameLabel('done')).toBeNull();
    expect(purchaseNameLabel(null)).toBeNull();
    expect(purchaseNameLabel(undefined)).toBeNull();
  });
});

describe('purchaseInformationRows', () => {
  test('every set field becomes a row in QWeb order (din5008_purchase_order_templates.xml:6-35)', () => {
    expect(
      purchaseInformationRows(
        order({
          name: 'P00001',
          representativeName: 'Mitchell Admin',
          partnerReference: 'REF-1',
          orderDate: '2026-12-22',
          orderDeadline: '2026-12-20',
          expectedArrival: '2026-12-28',
          incotermCode: 'FCA',
        }),
      ),
    ).toEqual([
      { label: 'Purchase Order No.:', value: 'P00001' },
      { label: 'Purchase Representative:', value: 'Mitchell Admin' },
      { label: 'Order Reference:', value: 'REF-1' },
      { label: 'Order Date:', value: '22.12.2026' },
      { label: 'Order Deadline:', value: '20.12.2026' },
      { label: 'Expected Arrival:', value: '28.12.2026' },
      { label: 'Incoterm:', value: 'FCA' },
    ]);
  });

  test('the name row label follows the state', () => {
    expect(purchaseInformationRows(order({ state: 'draft', name: 'RFQ-1' }))).toEqual([
      { label: 'Request for Quotation No.:', value: 'RFQ-1' },
    ]);
    expect(purchaseInformationRows(order({ state: 'cancel', name: 'P00001' }))).toEqual([
      { label: 'Cancelled Purchase Order No.:', value: 'P00001' },
    ]);
    expect(purchaseInformationRows(order({ state: 'done', name: 'P00001' }))).toEqual([
      { label: null, value: 'P00001' },
    ]);
  });

  test('unset fields render no row', () => {
    expect(
      purchaseInformationRows(
        order({
          name: '',
          representativeName: null,
          partnerReference: '',
          orderDate: null,
          orderDeadline: null,
          expectedArrival: null,
          incotermCode: null,
        }),
      ),
    ).toEqual([]);
    expect(purchaseInformationRows(order({ name: null }))).toEqual([]);
  });

  test('a set representative or incoterm renders even with an empty value', () => {
    expect(purchaseInformationRows(order({ representativeName: '' }))).toEqual([
      { label: 'Purchase Representative:', value: '' },
    ]);
    expect(purchaseInformationRows(order({ incotermCode: '' }))).toEqual([
      { label: 'Incoterm:', value: '' },
    ]);
  });

  test('another model or no record renders no information block', () => {
    expect(purchaseInformationRows({ model: 'purchase.order.line', name: 'P00001' })).toEqual([]);
    expect(purchaseInformationRows({ model: 'account.move', name: 'INV/1' })).toEqual([]);
    expect(purchaseInformationRows(null)).toEqual([]);
    expect(purchaseInformationRows(undefined)).toEqual([]);
  });
});
