import { describe, expect, test } from 'bun:test';

import { preErrorDict, type PreErrorInput } from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move.py:533-631 and
// the error messages asserted by tests/test_mydata_invoice.py (Odoo 20).

function input(overrides: Partial<PreErrorInput> = {}): PreErrorInput {
  return {
    state: 'posted',
    company: {
      hasAadeId: true,
      hasAadeKey: true,
      countryCode: 'GR',
      city: null,
      zip: null,
      vat: 'EL047747270',
      name: 'My Greece Company',
    },
    invType: '1.1',
    partner: { vat: 'EL047747210', countryCode: 'GR', zip: null, city: null, name: 'Partner A' },
    isPurchase: false,
    lines: [
      {
        lineNo: 1,
        clsCategory: 'category1_1',
        availableClsCategory: 'category1_1',
        clsType: 'E3_561_001',
        availableClsType: 'E3_561_001',
        taxAmounts: [24],
        taxExemptionCategory: null,
      },
    ],
    ...overrides,
  };
}

describe('preErrorDict (account_move.py:533-631)', () => {
  test('a ready Greek invoice has no error', () => {
    expect(preErrorDict(input())).toEqual({});
  });

  test('the move must be posted', () => {
    expect(preErrorDict(input({ state: 'draft' }))).toEqual({
      l10n_gr_edi_move_not_posted: {
        message: 'You can only send to myDATA from a posted invoice.',
      },
    });
  });

  test('AADE credentials are required (Odoo test)', () => {
    expect(
      preErrorDict(input({ company: { ...input().company, hasAadeId: false, hasAadeKey: false } })),
    ).toEqual({
      l10n_gr_edi_company_no_cred: {
        message: 'You need to set AADE ID and Key in the company settings.',
        target: 'gr_settings',
      },
    });
  });

  test('a non-Greek company needs a city and ZIP', () => {
    expect(preErrorDict(input({ company: { ...input().company, countryCode: 'FR' } }))).toEqual({
      l10n_gr_edi_company_no_zip_street: {
        message: 'Missing city and/or ZIP code on company My Greece Company.',
        target: 'company',
      },
    });
  });

  test('the company needs a VAT', () => {
    expect(preErrorDict(input({ company: { ...input().company, vat: null } }))).toEqual({
      l10n_gr_edi_company_no_vat: {
        message: 'Missing VAT on company My Greece Company.',
        target: 'company',
      },
    });
  });

  test('the invoice type is required (Odoo test)', () => {
    expect(preErrorDict(input({ invType: null }))).toEqual({
      l10n_gr_edi_no_inv_type: { message: 'Missing myDATA Invoice Type.' },
    });
  });

  test('the partner is required', () => {
    expect(preErrorDict(input({ partner: null }))).toEqual({
      l10n_gr_edi_no_partner: {
        message: 'Partner must be filled to be able to send to myDATA.',
      },
    });
  });

  test('the partner needs a VAT', () => {
    expect(preErrorDict(input({ partner: { ...input().partner, vat: null } }))).toEqual({
      l10n_gr_edi_partner_no_vat: {
        message: 'Missing VAT on partner Partner A.',
        target: 'partner',
      },
    });
  });

  test('a non-Greek partner needs a city and ZIP', () => {
    expect(preErrorDict(input({ partner: { ...input().partner, countryCode: 'FR' } }))).toEqual({
      l10n_gr_edi_partner_no_zip_street: {
        message: 'Missing city and/or ZIP code on partner Partner A.',
        target: 'partner',
      },
    });
  });

  test('a mandatory-counterpart type needs the partner city and ZIP', () => {
    expect(preErrorDict(input({ invType: '7.1' }))).toEqual({
      l10n_gr_edi_partner_no_zip_street: {
        message: 'Missing city and/or ZIP code on partner Partner A.',
        target: 'partner',
      },
    });
  });

  test('purchase type 3.2 forbids a classification', () => {
    expect(
      preErrorDict(
        input({
          invType: '3.2',
          isPurchase: true,
          lines: [{ ...input().lines[0], clsCategory: 'category1_1' }],
        }),
      ),
    ).toEqual({
      l10n_gr_edi_1_forbidden_classification: {
        message: 'myDATA classification is not allowed on line 1.',
      },
    });
  });

  test('a missing classification category is reported (Odoo test)', () => {
    expect(preErrorDict(input({ lines: [{ ...input().lines[0], clsCategory: null }] }))).toEqual({
      l10n_gr_edi_line_1_missing_cls_category: {
        message: 'Missing myDATA classification category on line 1.',
      },
    });
  });

  test('a missing classification type is reported (Odoo test)', () => {
    expect(preErrorDict(input({ lines: [{ ...input().lines[0], clsType: null }] }))).toEqual({
      l10n_gr_edi_line_1_missing_cls_type: {
        message: 'Missing myDATA classification type on line 1.',
      },
    });
  });

  test('an allowed empty type is not reported (Odoo test)', () => {
    for (const invType of ['1.1', '3.2', '5.1']) {
      expect(
        preErrorDict(
          input({
            invType,
            lines: [
              {
                ...input().lines[0],
                clsCategory: 'category1_95',
                clsType: null,
                availableClsType: 'E3_596,E3_597',
              },
            ],
          }),
        ),
      ).toEqual({});
    }
  });

  test('multiple taxes are reported (Odoo test)', () => {
    expect(preErrorDict(input({ lines: [{ ...input().lines[0], taxAmounts: [24, 0] }] }))).toEqual({
      l10n_gr_edi_line_1_multi_tax: {
        message: 'myDATA does not support multiple taxes on line 1.',
      },
    });
  });

  test('a missing tax is reported unless the type allows category 8 (Odoo test)', () => {
    expect(preErrorDict(input({ lines: [{ ...input().lines[0], taxAmounts: [] }] }))).toEqual({
      l10n_gr_edi_line_1_missing_tax: { message: 'Missing tax on line 1.' },
    });
    expect(
      preErrorDict(input({ invType: '8.1', lines: [{ ...input().lines[0], taxAmounts: [] }] })),
    ).toEqual({});
  });

  test('a zero tax needs an exemption category (Odoo test)', () => {
    expect(preErrorDict(input({ lines: [{ ...input().lines[0], taxAmounts: [0] }] }))).toEqual({
      l10n_gr_edi_line_1_missing_tax_exempt: {
        message: 'Missing myDATA Tax Exemption Category for line 1.',
      },
    });
  });

  test('an invalid tax amount lists the valid values (Odoo test)', () => {
    expect(preErrorDict(input({ lines: [{ ...input().lines[0], taxAmounts: [12] }] }))).toEqual({
      l10n_gr_edi_line_1_invalid_tax_amount: {
        message: 'Invalid tax amount for line 1. The valid values are 24, 13, 6, 17, 9, 4, 3, 0.',
      },
    });
  });

  test('section and note lines are skipped', () => {
    expect(
      preErrorDict(
        input({
          lines: [
            { lineNo: 1, displayType: 'line_section', taxAmounts: [] },
            { lineNo: 2, displayType: 'line_note', taxAmounts: [12] },
          ],
        }),
      ),
    ).toEqual({});
  });
});
