import { describe, expect, test } from 'bun:test';

import {
  isKrIssuanceType,
  isKrMoveIssuanceType,
  krCommercialFields,
  krIssuanceChangeNeedsTaxLockCheck,
  krIssuanceLabel,
  krMoveIssuanceType,
  L10N_KR_ISSUANCE_TYPES,
  L10N_KR_MOVE_ISSUANCE_TYPES,
} from '@odoo/addon-l10n-kr';

describe('KR proof of issuance (res_partner.py, account_move.py)', () => {
  test('the shared list has five values in Odoo order; the move list adds the purchaser invoice', () => {
    expect(L10N_KR_ISSUANCE_TYPES.map((entry) => entry.value)).toEqual([
      'tax_invoice',
      'tax_exempt_invoice',
      'card_payment',
      'cash_receipt',
      'other',
    ]);
    expect(L10N_KR_ISSUANCE_TYPES.map((entry) => entry.label)).toEqual([
      'Tax Invoice',
      'Tax-exempt Invoice',
      'Credit Card',
      'Cash Receipt',
      'Other',
    ]);
    expect(L10N_KR_MOVE_ISSUANCE_TYPES.map((entry) => entry.value)).toEqual([
      'tax_invoice',
      'tax_exempt_invoice',
      'card_payment',
      'cash_receipt',
      'other',
      'purchaser_tax_invoice',
    ]);
  });

  test('the purchaser invoice exists on moves only', () => {
    expect(isKrIssuanceType('tax_invoice')).toBe(true);
    expect(isKrIssuanceType('purchaser_tax_invoice')).toBe(false);
    expect(isKrMoveIssuanceType('purchaser_tax_invoice')).toBe(true);
    expect(isKrMoveIssuanceType('nope')).toBe(false);
    expect(krIssuanceLabel('purchaser_tax_invoice')).toBe('Tax Invoice issued by Purchaser');
    expect(krIssuanceLabel('')).toBeNull();
    expect(krIssuanceLabel('nope')).toBeNull();
  });

  test('the move compute copies the partner default only for KR', () => {
    expect(
      krMoveIssuanceType({ countryCode: 'KR', commercialPartnerDefault: 'cash_receipt' }),
    ).toBe('cash_receipt');
    expect(krMoveIssuanceType({ countryCode: 'KR', commercialPartnerDefault: null })).toBeNull();
    expect(
      krMoveIssuanceType({ countryCode: 'US', commercialPartnerDefault: 'cash_receipt' }),
    ).toBeNull();
    expect(krMoveIssuanceType({ countryCode: null, commercialPartnerDefault: 'other' })).toBeNull();
  });

  test('the partner field is a commercial field appended after super()', () => {
    expect(krCommercialFields()).toEqual(['l10n_kr_default_issuance_type']);
    expect(krCommercialFields(['name', 'vat'])).toEqual([
      'name',
      'vat',
      'l10n_kr_default_issuance_type',
    ]);
  });

  test('only a real change of the proof of issuance needs the tax-lock check', () => {
    expect(krIssuanceChangeNeedsTaxLockCheck('tax_invoice', 'card_payment')).toBe(true);
    expect(krIssuanceChangeNeedsTaxLockCheck('tax_invoice', 'tax_invoice')).toBe(false);
    expect(krIssuanceChangeNeedsTaxLockCheck(null, 'other')).toBe(true);
    expect(krIssuanceChangeNeedsTaxLockCheck(null, undefined)).toBe(false);
    expect(krIssuanceChangeNeedsTaxLockCheck('other', null)).toBe(true);
  });
});
