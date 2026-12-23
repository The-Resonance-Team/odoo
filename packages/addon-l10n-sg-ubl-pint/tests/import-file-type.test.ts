import { describe, expect, test } from 'bun:test';

import { classifyPintSgImportFileType } from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/account_move.py:17-24.

const EMPTY = {
  isAttachedDocument: false,
  isCrossIndustryInvoice: false,
};

describe('PINT SG import file type', () => {
  test('the PINT SG customization id is recognized first', () => {
    expect(
      classifyPintSgImportFileType({
        ...EMPTY,
        customizationId: 'urn:peppol:pint:billing-1@sg-1',
        ublVersionId: '2.1',
      }),
    ).toBe('account.edi.xml.pint_sg');
  });

  test('the customization id wins over the CII branch', () => {
    expect(
      classifyPintSgImportFileType({
        ...EMPTY,
        isCrossIndustryInvoice: true,
        customizationId: 'urn:peppol:pint:billing-1@sg-1',
      }),
    ).toBe('account.edi.xml.pint_sg');
  });

  test('other documents fall back on the UBL/CII identification', () => {
    expect(
      classifyPintSgImportFileType({
        ...EMPTY,
        customizationId:
          'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0',
      }),
    ).toBe('account.edi.xml.ubl_sg');
    expect(
      classifyPintSgImportFileType({
        ...EMPTY,
        customizationId:
          'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      }),
    ).toBe('account.edi.xml.ubl_bis3');
    expect(classifyPintSgImportFileType({ ...EMPTY, ublVersionId: '2.0' })).toBe(
      'account.edi.xml.ubl_20',
    );
    expect(classifyPintSgImportFileType(EMPTY)).toBeNull();
  });
});
