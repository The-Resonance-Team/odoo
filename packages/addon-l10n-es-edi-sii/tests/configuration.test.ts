import { describe, expect, test } from 'bun:test';

import { bePartner, company, esPartner, line, tax } from './fixtures';

import { checkMoveConfiguration } from '../index';
import type { SiiConfigurationInput } from '../index';

const sujeto10 = tax({ id: 1, amount: 10, l10nEsType: 'sujeto', name: 'VAT 10%' });
const sujeto21 = tax({ id: 2, amount: 21, l10nEsType: 'sujeto', name: 'VAT 21%' });
const noSujeto = tax({ id: 3, amount: 0, l10nEsType: 'no_sujeto', name: 'No subject' });

const input = (overrides: Partial<SiiConfigurationInput> = {}): SiiConfigurationInput => ({
  company: company(),
  isPurchaseDocument: false,
  isOutbound: false,
  ref: null,
  lines: [line(1, 100, [sujeto10], { displayName: 'Line 1' })],
  commercialPartner: esPartner(),
  ...overrides,
});

describe('checkMoveConfiguration', () => {
  test('a complete Spanish invoice has no error', () => {
    expect(checkMoveConfiguration(input())).toEqual([]);
  });

  test('reports company, certificate, agency and vendor reference errors in Odoo order', () => {
    const errors = checkMoveConfiguration(
      input({
        company: company({ vat: null, hasVat: false, hasSiiCertificate: false, taxAgency: null }),
        isPurchaseDocument: true,
        ref: null,
      }),
    );
    expect(errors).toEqual([
      'VAT number is missing on company Test company.',
      'Please configure the certificate for SII.',
      'Please specify a tax agency on your company for SII.',
      'You must set a Vendor Reference for this vendor bill.',
    ]);
  });

  test('duplicate tax types on one line are reported', () => {
    const errors = checkMoveConfiguration(
      input({ lines: [line(1, 100, [sujeto10, sujeto21], { displayName: 'Line 1' })] }),
    );
    expect(errors).toEqual([
      'Line Line 1 has duplicate tax types: sujeto',
      'Line Line 1 should only have one main tax type.',
    ]);
  });

  test('more than one main tax type on one line is reported', () => {
    const errors = checkMoveConfiguration(
      input({ lines: [line(1, 100, [sujeto10, noSujeto], { displayName: 'Line 1' })] }),
    );
    expect(errors).toEqual(['Line Line 1 should only have one main tax type.']);
  });

  test('foreign outbound invoice without tax scope on taxes is blocked', () => {
    const errors = checkMoveConfiguration(
      input({
        isOutbound: true,
        commercialPartner: bePartner(),
        lines: [line(1, 100, [tax({ id: 5, amount: 21, l10nEsType: 'sujeto', name: 'VAT 21%' })])],
      }),
    );
    expect(errors).toEqual([
      'In case of a foreign customer, you need to configure the tax scope on taxes. ' +
        'Please configure tax scope on taxes: VAT 21%',
    ]);
  });

  test('foreign outbound invoice with a tax scope passes', () => {
    expect(
      checkMoveConfiguration(
        input({
          isOutbound: true,
          commercialPartner: bePartner(),
          lines: [line(1, 100, [{ ...sujeto21, taxScope: 'consu' }], { displayName: 'Line 1' })],
        }),
      ),
    ).toEqual([]);
  });

  test('section and note lines are not checked', () => {
    expect(
      checkMoveConfiguration(
        input({
          lines: [
            line(1, 0, [sujeto10, sujeto21], { displayType: 'line_section' }),
            line(2, 0, [sujeto10, noSujeto], { displayType: 'line_note' }),
          ],
        }),
      ),
    ).toEqual([]);
  });
});
