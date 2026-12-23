import { describe, expect, test } from 'bun:test';

import {
  isEcpayEnabled,
  limitedPartnerRows,
  posConfigReadValues,
  posDataFields,
  xmlIdsToLoad,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

describe('ECPay POS configuration and data loading', () => {
  test('isEcpayEnabled requires the merchant id, hash key and hash IV', () => {
    expect(isEcpayEnabled({ merchantId: '1234', hashKey: 'key', hashIv: 'iv' })).toBe(true);
    expect(isEcpayEnabled({ merchantId: '', hashKey: 'key', hashIv: 'iv' })).toBe(false);
    expect(isEcpayEnabled({ merchantId: '1234', hashKey: null, hashIv: 'iv' })).toBe(false);
    expect(isEcpayEnabled({ merchantId: '1234', hashKey: 'key' })).toBe(false);
    expect(isEcpayEnabled({})).toBe(false);
  });

  test('posDataFields adds the tax type only for TW and does not mutate the input', () => {
    const fields = ['id', 'name'];
    expect(posDataFields(fields, 'TW')).toEqual(['id', 'name', 'l10n_tw_edi_tax_type']);
    expect(posDataFields(fields, 'VN')).toEqual(['id', 'name']);
    expect(posDataFields(fields, null)).toEqual(['id', 'name']);
    expect(fields).toEqual(['id', 'name']);
  });

  test('limitedPartnerRows appends the walk-in customer as a one-column row', () => {
    expect(
      limitedPartnerRows([[1], [2]], { fiscalCountryCode: 'TW', walkInCustomerId: 7 }),
    ).toEqual([[1], [2], [7]]);
    expect(
      limitedPartnerRows([[1], [7]], { fiscalCountryCode: 'TW', walkInCustomerId: 7 }),
    ).toEqual([[1], [7]]);
    // Odoo compares SQL row tuples: (7, "Walk In") is not (7,).
    expect(
      limitedPartnerRows([[7, 'Walk In']], { fiscalCountryCode: 'TW', walkInCustomerId: 7 }),
    ).toEqual([[7, 'Walk In'], [7]]);
    expect(limitedPartnerRows([[1]], { fiscalCountryCode: 'VN', walkInCustomerId: 7 })).toEqual([
      [1],
    ]);
    expect(limitedPartnerRows([[1]], { fiscalCountryCode: 'TW', walkInCustomerId: null })).toEqual([
      [1],
    ]);
  });

  test('limitedPartnerRows returns new rows', () => {
    const rows = [[1]];
    const result = limitedPartnerRows(rows, { fiscalCountryCode: 'TW', walkInCustomerId: 2 });
    result[0]!.push(9);
    expect(rows).toEqual([[1]]);
  });

  test('xmlIdsToLoad appends the two ECPay receipt templates', () => {
    const base = ['point_of_sale.receipt'];
    expect(xmlIdsToLoad(base)).toEqual([
      'point_of_sale.receipt',
      'l10n_tw_edi_ecpay_pos.ecpay_certificate_receipt',
      'l10n_tw_edi_ecpay_pos.ecpay_transaction_receipt',
    ]);
    expect(base).toEqual(['point_of_sale.receipt']);
  });

  test('posConfigReadValues sets _tw_walk_in_customer on the first record', () => {
    const records = [{ id: 1 }, { id: 2 }];
    expect(posConfigReadValues(records, { fiscalCountryCode: 'TW', walkInCustomerId: 7 })).toEqual([
      { id: 1, _tw_walk_in_customer: 7 },
      { id: 2 },
    ]);
    expect(
      posConfigReadValues(records, { fiscalCountryCode: 'TW', walkInCustomerId: null }),
    ).toEqual([{ id: 1, _tw_walk_in_customer: null }, { id: 2 }]);
    expect(posConfigReadValues(records, { fiscalCountryCode: 'VN', walkInCustomerId: 7 })).toEqual(
      records,
    );
    expect(posConfigReadValues([], { fiscalCountryCode: 'TW', walkInCustomerId: 7 })).toEqual([]);
    expect(records).toEqual([{ id: 1 }, { id: 2 }]);
  });
});
