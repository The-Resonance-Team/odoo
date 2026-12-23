// Odoo 20 source: odoo-old/addons/l10n_kr_sale/models/sale_order.py:10-27
// and odoo-old/addons/l10n_kr/models/res_partner.py:4-10 (the selection).
import { describe, expect, test } from 'bun:test';

import { computeKrSaleIssuanceType, KR_SALE_ISSUANCE_FIELD } from '../index';

describe('computeKrSaleIssuanceType (_compute_l10n_kr_issuance_type, sale_order.py:22-27)', () => {
  test('the field name is the one the localization adds', () => {
    expect(KR_SALE_ISSUANCE_FIELD).toBe('l10n_kr_issuance_type');
  });

  test('a KR order copies the commercial partner default', () => {
    for (const value of [
      'tax_invoice',
      'tax_exempt_invoice',
      'card_payment',
      'cash_receipt',
      'other',
    ]) {
      expect(
        computeKrSaleIssuanceType({
          countryCode: 'KR',
          commercialPartnerDefault: value,
        }),
      ).toBe(value);
    }
  });

  test('a KR order with no partner default is empty (Odoo False)', () => {
    expect(
      computeKrSaleIssuanceType({ countryCode: 'KR', commercialPartnerDefault: null }),
    ).toBeNull();
    expect(
      computeKrSaleIssuanceType({ countryCode: 'KR', commercialPartnerDefault: undefined }),
    ).toBeNull();
  });

  test('another fiscal country clears the value even with a partner default', () => {
    expect(
      computeKrSaleIssuanceType({ countryCode: 'US', commercialPartnerDefault: 'tax_invoice' }),
    ).toBeNull();
    expect(
      computeKrSaleIssuanceType({ countryCode: 'VN', commercialPartnerDefault: 'cash_receipt' }),
    ).toBeNull();
  });

  test('a missing country is not KR', () => {
    expect(
      computeKrSaleIssuanceType({ countryCode: null, commercialPartnerDefault: 'other' }),
    ).toBeNull();
    expect(
      computeKrSaleIssuanceType({ countryCode: undefined, commercialPartnerDefault: 'other' }),
    ).toBeNull();
  });

  test('the country match is exact, like the Odoo comparison', () => {
    expect(
      computeKrSaleIssuanceType({ countryCode: 'kr', commercialPartnerDefault: 'other' }),
    ).toBeNull();
    expect(
      computeKrSaleIssuanceType({ countryCode: ' KR', commercialPartnerDefault: 'other' }),
    ).toBeNull();
  });

  test('the value is passed through, not validated or normalized', () => {
    // The selection constraint is the ORM field's, not the compute's.
    expect(computeKrSaleIssuanceType({ countryCode: 'KR', commercialPartnerDefault: 'nope' })).toBe(
      'nope',
    );
  });
});
