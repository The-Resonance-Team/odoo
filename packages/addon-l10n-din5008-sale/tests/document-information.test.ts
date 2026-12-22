import { describe, expect, test } from 'bun:test';

import { formatDdMmYyyy, saleInformationRows, type SaleInformationInput } from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_sale/report/din5008_sale_templates.xml:5-50.

const order = (overrides: Partial<SaleInformationInput> = {}): SaleInformationInput => ({
  model: 'sale.order',
  state: 'sale',
  ...overrides,
});

describe('formatDdMmYyyy', () => {
  test('formats the QWeb dd.MM.yyyy pattern (:15,19,29,33)', () => {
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

describe('saleInformationRows', () => {
  test('a quotation lists its own rows (:8-21)', () => {
    expect(
      saleInformationRows(
        order({
          state: 'draft',
          name: 'S00001',
          dateOrder: '2026-12-22',
          validityDate: '2026-12-31',
          commitmentDate: '2026-12-28',
          clientOrderRef: 'REF-1',
          salespersonName: 'Mitchell Admin',
          hasIncotermField: true,
          incotermCode: 'FCA',
        }),
      ),
    ).toEqual([
      { label: 'Quotation No.:', value: 'S00001' },
      { label: 'Quotation Date:', value: '22.12.2026' },
      { label: 'Expiration:', value: '31.12.2026' },
      { label: 'Customer Reference:', value: 'REF-1' },
      { label: 'Salesperson:', value: 'Mitchell Admin' },
      { label: 'Incoterm:', value: 'FCA' },
    ]);
  });

  test('sent is still a quotation (:8, :96)', () => {
    expect(saleInformationRows(order({ state: 'sent', name: 'S00002' }))).toEqual([
      { label: 'Quotation No.:', value: 'S00002' },
    ]);
  });

  test('a confirmed order lists order rows and no expiration (:22-35)', () => {
    expect(
      saleInformationRows(
        order({
          state: 'sale',
          name: 'S00001',
          dateOrder: '2026-12-22',
          validityDate: '2026-12-31',
          commitmentDate: '2026-12-28',
        }),
      ),
    ).toEqual([
      { label: 'Order No.:', value: 'S00001' },
      { label: 'Order Date:', value: '22.12.2026' },
      { label: 'Delivery Date:', value: '28.12.2026' },
    ]);
  });

  test('unset fields render no row', () => {
    expect(
      saleInformationRows(
        order({
          name: '',
          dateOrder: null,
          validityDate: null,
          commitmentDate: null,
          clientOrderRef: '',
          salespersonName: null,
          hasIncotermField: true,
          incotermCode: null,
        }),
      ),
    ).toEqual([]);
  });

  test('a set user_id renders the salesperson row even with an empty name (:40-43)', () => {
    expect(saleInformationRows(order({ salespersonName: '' }))).toEqual([
      { label: 'Salesperson:', value: '' },
    ]);
  });

  test('the incoterm row needs the field and the incoterm (:44-47)', () => {
    expect(saleInformationRows(order({ hasIncotermField: false, incotermCode: 'FCA' }))).toEqual(
      [],
    );
    expect(saleInformationRows(order({ hasIncotermField: true, incotermCode: null }))).toEqual([]);
    expect(saleInformationRows(order({ hasIncotermField: true, incotermCode: '' }))).toEqual([
      { label: 'Incoterm:', value: '' },
    ]);
  });

  test('another model or no record renders no block (:6)', () => {
    expect(saleInformationRows({ model: 'sale.order.line', name: 'S00001' })).toEqual([]);
    expect(saleInformationRows({ model: 'account.move', name: 'INV/1' })).toEqual([]);
    expect(saleInformationRows(null)).toEqual([]);
    expect(saleInformationRows(undefined)).toEqual([]);
  });
});
