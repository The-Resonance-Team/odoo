import { describe, expect, test } from 'bun:test';

import {
  isCompanyFrench,
  removesShippingFieldGroups,
  showDeliveryDate,
} from '@odoo/addon-l10n-fr-account';

/** odoo-old/addons/l10n_fr_account/models/account_move.py:7-29. */
describe('account.move French decisions', () => {
  test('a move is company-French for France and DOM-TOM country codes', () => {
    expect(isCompanyFrench('FR')).toBe(true);
    expect(isCompanyFrench('GP')).toBe(true);
    expect(isCompanyFrench('YT')).toBe(true);
    expect(isCompanyFrench('MC')).toBe(false);
    expect(isCompanyFrench('DE')).toBe(false);
    expect(isCompanyFrench(null)).toBe(false);
  });

  test('French moves show the delivery date exactly on sale documents', () => {
    expect(showDeliveryDate({ countryCode: 'FR', isSaleDocument: true, baseValue: false })).toBe(
      true,
    );
    expect(showDeliveryDate({ countryCode: 'FR', isSaleDocument: false, baseValue: true })).toBe(
      false,
    );
    expect(showDeliveryDate({ countryCode: 'GP', isSaleDocument: true, baseValue: false })).toBe(
      false,
    );
    expect(showDeliveryDate({ countryCode: 'DE', isSaleDocument: true, baseValue: false })).toBe(
      false,
    );
    expect(showDeliveryDate({ countryCode: 'DE', isSaleDocument: true, baseValue: true })).toBe(
      true,
    );
  });

  test('the shipping field groups are removed only on a French form with that field', () => {
    expect(
      removesShippingFieldGroups({
        viewType: 'form',
        companyCountryCode: 'FR',
        hasShippingField: true,
      }),
    ).toBe(true);
    expect(
      removesShippingFieldGroups({
        viewType: 'form',
        companyCountryCode: 'GP',
        hasShippingField: true,
      }),
    ).toBe(true);
    expect(
      removesShippingFieldGroups({
        viewType: 'list',
        companyCountryCode: 'FR',
        hasShippingField: true,
      }),
    ).toBe(false);
    expect(
      removesShippingFieldGroups({
        viewType: 'form',
        companyCountryCode: 'DE',
        hasShippingField: true,
      }),
    ).toBe(false);
    expect(
      removesShippingFieldGroups({
        viewType: 'form',
        companyCountryCode: 'FR',
        hasShippingField: false,
      }),
    ).toBe(false);
  });
});
