import { describe, expect, test } from 'bun:test';

import { shouldClearSameVatPartner } from '@odoo/addon-l10n-re';

describe('same-VAT partner compute (l10n_fr_account/models/res_partner.py:29-37)', () => {
  const base = {
    isFrench: true,
    sameVatPartnerExists: true,
    siret: '78467169500087',
    sameVatPartnerSiret: '71204961800739',
  };

  test('clears the candidate when both SIRETs differ', () => {
    expect(shouldClearSameVatPartner(base)).toBe(true);
  });

  test('keeps the candidate when the SIRETs are equal or one is missing', () => {
    expect(shouldClearSameVatPartner({ ...base, sameVatPartnerSiret: base.siret })).toBe(false);
    expect(shouldClearSameVatPartner({ ...base, sameVatPartnerSiret: null })).toBe(false);
    expect(shouldClearSameVatPartner({ ...base, siret: '' })).toBe(false);
  });

  test('keeps the candidate for non-French partners or without a candidate', () => {
    expect(shouldClearSameVatPartner({ ...base, isFrench: false })).toBe(false);
    expect(shouldClearSameVatPartner({ ...base, sameVatPartnerExists: false })).toBe(false);
  });
});
