import { describe, expect, test } from 'bun:test';

import { classifyPintAnzImportFileType } from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/account_move.py:7-14.

type ImportFileDescriptor = Parameters<typeof classifyPintAnzImportFileType>[0];

function file(overrides: Partial<ImportFileDescriptor> = {}): ImportFileDescriptor {
  return { isAttachedDocument: false, isCrossIndustryInvoice: false, ...overrides };
}

describe('PINT A-NZ import file identification', () => {
  test('the PINT A-NZ customization id is recognized', () => {
    // expected_xmls/invoice.xml has this CustomizationID.
    expect(
      classifyPintAnzImportFileType(file({ customizationId: 'urn:peppol:pint:billing-1@aunz-1' })),
    ).toBe('account.edi.xml.pint_anz');
  });

  test('other documents fall back on the UBL/CII identification', () => {
    expect(
      classifyPintAnzImportFileType(
        file({
          customizationId:
            'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
        }),
      ),
    ).toBe('account.edi.xml.ubl_bis3');
    expect(
      classifyPintAnzImportFileType(
        file({
          customizationId:
            'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:aunz:3.0',
        }),
      ),
    ).toBe('account.edi.xml.ubl_a_nz');
    expect(classifyPintAnzImportFileType(file({ ublVersionId: '2.0' }))).toBe(
      'account.edi.xml.ubl_20',
    );
    expect(classifyPintAnzImportFileType(file())).toBeNull();
  });

  test('the PINT id wins over the attached-document branch, as in Odoo', () => {
    expect(
      classifyPintAnzImportFileType(
        file({ isAttachedDocument: true, customizationId: 'urn:peppol:pint:billing-1@aunz-1' }),
      ),
    ).toBe('account.edi.xml.pint_anz');
    expect(classifyPintAnzImportFileType(file({ isAttachedDocument: true }))).toBe(
      'account.edi.xml.ubl.attached_document',
    );
    expect(classifyPintAnzImportFileType(file({ isCrossIndustryInvoice: true }))).toBe(
      'account.edi.xml.cii',
    );
  });
});
