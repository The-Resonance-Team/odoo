import { describe, expect, test } from 'bun:test';

import { classifyPintAeImportFileType } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_move.py:140-150
// (Odoo 20 @ 67611077d3ee).

const descriptor = (overrides = {}) => ({
  isAttachedDocument: false,
  isCrossIndustryInvoice: false,
  ...overrides,
});

describe('import file type (account_move.py:140-150)', () => {
  test('the billing and self-billing customization ids are PINT AE', () => {
    expect(
      classifyPintAeImportFileType(
        descriptor({ customizationId: 'urn:peppol:pint:billing-1@ae-1' }),
      ),
    ).toBe('account.edi.xml.pint_ae');
    expect(
      classifyPintAeImportFileType(
        descriptor({ customizationId: 'urn:peppol:pint:selfbilling-1@ae-1' }),
      ),
    ).toBe('account.edi.xml.pint_ae');
  });

  test('the PINT AE check comes before the parent identification', () => {
    expect(
      classifyPintAeImportFileType(
        descriptor({
          isAttachedDocument: true,
          customizationId: 'urn:peppol:pint:billing-1@ae-1',
        }),
      ),
    ).toBe('account.edi.xml.pint_ae');
  });

  test('another customization id falls back on the UBL/CII identification', () => {
    expect(
      classifyPintAeImportFileType(
        descriptor({
          customizationId:
            'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
        }),
      ),
    ).toBe('account.edi.xml.ubl_bis3');
    expect(classifyPintAeImportFileType(descriptor({ ublVersionId: '2.0' }))).toBe(
      'account.edi.xml.ubl_20',
    );
    expect(classifyPintAeImportFileType(descriptor())).toBeNull();
  });
});
