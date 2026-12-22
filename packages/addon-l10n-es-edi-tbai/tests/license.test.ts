import { describe, expect, test } from 'bun:test';
import { getL10nEsTbaiLicenseDict } from '@odoo/addon-l10n-es-edi-tbai';

// Values transcribed from odoo-old/addons/l10n_es_edi_tbai/models/res_company.py:13-46.
describe('getL10nEsTbaiLicenseDict (res_company.py:147-157)', () => {
  test('no licence when TicketBAI is not enabled', () => {
    expect(
      getL10nEsTbaiLicenseDict({
        isEnabled: false,
        isTestEnv: true,
        taxAgency: 'gipuzkoa',
        odooVersion: '20.0',
      }),
    ).toEqual({});
  });

  test('one production licence for every agency outside the test environment', () => {
    for (const taxAgency of ['araba', 'bizkaia', 'gipuzkoa'] as const) {
      expect(
        getL10nEsTbaiLicenseDict({
          isEnabled: true,
          isTestEnv: false,
          taxAgency,
          odooVersion: '20.0',
        }),
      ).toEqual({
        licenseName: 'Production license',
        licenseNumber: 'TBAIGI5A266A7CCDE1EC',
        licenseNif: 'N0251909H',
        softwareName: 'Odoo SA',
        softwareVersion: '20.0',
      });
    }
  });

  test('each agency has its own test licence', () => {
    const common = { isEnabled: true, isTestEnv: true, odooVersion: '20.0' };
    expect(getL10nEsTbaiLicenseDict({ ...common, taxAgency: 'gipuzkoa' })).toMatchObject({
      licenseName: 'Test license (Gipuzkoa)',
      licenseNumber: 'TBAIGIPRE00000000965',
      licenseNif: 'N0251909H',
      softwareName: 'Odoo SA',
    });
    expect(getL10nEsTbaiLicenseDict({ ...common, taxAgency: 'araba' })).toMatchObject({
      licenseName: 'Test license (Araba)',
      licenseNumber: 'TBAIARbjjMClHKH00849',
    });
    expect(getL10nEsTbaiLicenseDict({ ...common, taxAgency: 'bizkaia' })).toEqual({
      licenseName: 'Test license (Bizkaia)',
      licenseNumber: 'TBAIBI00000000PRUEBA',
      licenseNif: 'A99800005',
      softwareName: 'SOFTWARE GARANTE TICKETBAI PRUEBA',
      softwareVersion: '1.0',
    });
  });

  test('an unknown agency in the test environment raises', () => {
    expect(() =>
      getL10nEsTbaiLicenseDict({
        isEnabled: true,
        isTestEnv: true,
        taxAgency: null,
        odooVersion: '20.0',
      }),
    ).toThrow();
  });
});
