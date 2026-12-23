import { describe, expect, test } from 'bun:test';

import { classifyPintMyImportFileType } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_move.py:7-14.

const EMPTY = {
  isAttachedDocument: false,
  isCrossIndustryInvoice: false,
};

describe('PINT MY import file type', () => {
  test('the PINT MY customization id is recognized first', () => {
    expect(
      classifyPintMyImportFileType({
        ...EMPTY,
        customizationId: 'urn:peppol:pint:billing-1@my-1',
        ublVersionId: '2.1',
      }),
    ).toBe('account.edi.xml.pint_my');
  });

  test('other documents fall back on the UBL/CII identification', () => {
    expect(
      classifyPintMyImportFileType({
        ...EMPTY,
        customizationId:
          'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      }),
    ).toBe('account.edi.xml.ubl_bis3');
    // The customization id is checked before the parent's CII branch (Odoo's
    // override returns before super()), so a CII root with it is still PINT MY.
    expect(
      classifyPintMyImportFileType({
        ...EMPTY,
        isCrossIndustryInvoice: true,
        customizationId: 'urn:peppol:pint:billing-1@my-1',
      }),
    ).toBe('account.edi.xml.pint_my');
    expect(classifyPintMyImportFileType({ ...EMPTY, ublVersionId: '2.0' })).toBe(
      'account.edi.xml.ubl_20',
    );
    expect(classifyPintMyImportFileType(EMPTY)).toBeNull();
  });
});
