import { describe, expect, test } from 'bun:test';

import { GSTR_TAG_REFS, panEntityPartnerDomain, resellerPartnerDomain } from '@odoo/addon-l10n-in';

describe('Odoo domains', () => {
  test('PAN entity partners are unlinked, VAT-less or matching the PAN', () => {
    expect(panEntityPartnerDomain('ABCDE1234F')).toEqual([
      ['l10n_in_pan_entity_id', '=', false],
      '|',
      ['has_vat', '=', false],
      ['vat', 'like', 'ABCDE1234F'],
    ]);
  });

  test('resellers must have a VAT', () => {
    expect(resellerPartnerDomain()).toEqual([['has_vat', '=', true]]);
  });
});

describe('GSTR tag xmlids', () => {
  test('every category maps its base and tax tag', () => {
    expect(GSTR_TAG_REFS).toEqual({
      sgst: ['l10n_in.tax_tag_base_sgst', 'l10n_in.tax_tag_sgst'],
      cgst: ['l10n_in.tax_tag_base_cgst', 'l10n_in.tax_tag_cgst'],
      igst: ['l10n_in.tax_tag_base_igst', 'l10n_in.tax_tag_igst'],
      cess: ['l10n_in.tax_tag_base_cess', 'l10n_in.tax_tag_cess'],
      eco_9_5: ['l10n_in.tax_tag_eco_9_5'],
    });
  });
});
