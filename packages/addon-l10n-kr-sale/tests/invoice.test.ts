// Odoo 20 source: odoo-old/addons/l10n_kr_sale/models/sale_order.py:29-39 and
// the sale super keys at odoo-old/addons/sale/models/sale_order.py:1938-1948.
import { describe, expect, test } from 'bun:test';

import { krSaleInvoiceGroupingKeys, krSalePrepareInvoiceValues } from '../index';

// _get_invoice_grouping_keys of sale (sale_order.py:1939-1948).
const SALE_GROUPING_KEYS = [
  'company_id',
  'partner_id',
  'partner_shipping_id',
  'currency_id',
  'fiscal_position_id',
  'invoice_incoterm_id',
  'incoterm_location',
  'document_tax_mode',
] as const;

describe('krSaleInvoiceGroupingKeys (_get_invoice_grouping_keys, sale_order.py:29-32)', () => {
  test('the proof of issuance is appended after the sale keys', () => {
    expect(krSaleInvoiceGroupingKeys(SALE_GROUPING_KEYS)).toEqual([
      ...SALE_GROUPING_KEYS,
      'l10n_kr_issuance_type',
    ]);
  });

  test('an empty super list still gets the key', () => {
    expect(krSaleInvoiceGroupingKeys([])).toEqual(['l10n_kr_issuance_type']);
  });

  test('the input is not mutated', () => {
    const base = ['partner_id'];
    krSaleInvoiceGroupingKeys(base);
    expect(base).toEqual(['partner_id']);
  });

  test('the key is appended without deduplication, like Odoo list concatenation', () => {
    expect(krSaleInvoiceGroupingKeys(['l10n_kr_issuance_type'])).toEqual([
      'l10n_kr_issuance_type',
      'l10n_kr_issuance_type',
    ]);
  });
});

describe('krSalePrepareInvoiceValues (_prepare_invoice, sale_order.py:34-39)', () => {
  const values = { partner_id: 7, move_type: 'out_invoice' };

  test('a KR company copies the order proof of issuance onto the invoice values', () => {
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: 'KR',
        issuanceType: 'tax_invoice',
        values,
      }),
    ).toEqual({ ...values, l10n_kr_issuance_type: 'tax_invoice' });
  });

  test('an empty proof of issuance is written as null (Odoo False)', () => {
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: 'KR',
        issuanceType: null,
        values,
      }),
    ).toEqual({ ...values, l10n_kr_issuance_type: null });
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: 'KR',
        issuanceType: undefined,
        values,
      }),
    ).toEqual({ ...values, l10n_kr_issuance_type: null });
  });

  test('the KR value overwrites a key already present in the super values', () => {
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: 'KR',
        issuanceType: 'card_payment',
        values: { ...values, l10n_kr_issuance_type: 'other' },
      }),
    ).toEqual({ ...values, l10n_kr_issuance_type: 'card_payment' });
  });

  test('another fiscal country leaves the super values unchanged', () => {
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: 'US',
        issuanceType: 'tax_invoice',
        values,
      }),
    ).toEqual(values);
  });

  test('a missing fiscal country leaves the super values unchanged', () => {
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: null,
        issuanceType: 'tax_invoice',
        values,
      }),
    ).toEqual(values);
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: undefined,
        issuanceType: 'tax_invoice',
        values,
      }),
    ).toEqual(values);
  });

  test('a non-KR company keeps a key the super values already carry', () => {
    const withKey = { ...values, l10n_kr_issuance_type: 'other' };
    expect(
      krSalePrepareInvoiceValues({
        fiscalCountryCode: 'VN',
        issuanceType: 'tax_invoice',
        values: withKey,
      }),
    ).toEqual(withKey);
  });

  test('the input values are not mutated', () => {
    const input = { ...values };
    krSalePrepareInvoiceValues({
      fiscalCountryCode: 'KR',
      issuanceType: 'tax_invoice',
      values: input,
    });
    expect(input).toEqual(values);
  });
});
