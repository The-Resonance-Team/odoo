import { describe, expect, test } from 'bun:test';

import {
  CO_ADDITIONAL_IDENTIFIERS_METADATA,
  CO_DIAN_CODES,
  CO_FOREIGN_ID_DIAN_CODE,
  CO_FOREIGN_VAT_DIAN_CODE,
  CO_NIT_DIAN_CODE,
  coAdditionalIdentifiersMetadata,
  coDianIdentification,
  coPortalAdditionalIdentifiersWhitelist,
  type CoPreferredIdentifier,
} from '@odoo/addon-l10n-co';

describe('CO DIAN partner identification (l10n_co/models/res_partner.py)', () => {
  test('pins the DIAN codes (tools/partner_identifiers.py:6-20)', () => {
    expect(CO_NIT_DIAN_CODE).toBe('31');
    expect(CO_FOREIGN_VAT_DIAN_CODE).toBe('50');
    expect(CO_FOREIGN_ID_DIAN_CODE).toBe('42');
    expect(CO_DIAN_CODES).toEqual({
      CO_CC: '13',
      CO_CE: '22',
      CO_NIUP: '91',
      CO_PEP: '47',
      CO_PPT: '48',
      CO_RC: '11',
      CO_TE: '21',
      CO_TI: '12',
      PASSPORT: '41',
    });
  });

  test('pins the additional identifier metadata (tools/partner_identifiers.py:22-70)', () => {
    expect(Object.keys(CO_ADDITIONAL_IDENTIFIERS_METADATA).sort()).toEqual([
      'CO_CC',
      'CO_CE',
      'CO_NIUP',
      'CO_PEP',
      'CO_PPT',
      'CO_RC',
      'CO_TE',
      'CO_TI',
    ]);
    for (const metadata of Object.values(CO_ADDITIONAL_IDENTIFIERS_METADATA)) {
      expect(metadata.category).toBe('CN');
      expect(metadata.countries).toEqual(['CO']);
      expect(metadata.label.en_US).toBeTruthy();
      expect(metadata.help.en_US).toBeTruthy();
      expect(metadata.label.es_419).toBeTruthy();
      expect(metadata.help.es_419).toBeTruthy();
    }
    expect(CO_ADDITIONAL_IDENTIFIERS_METADATA.CO_CC?.label).toEqual({
      en_US: 'Cédula de ciudadanía',
      es_419: 'Cédula de ciudadanía',
    });
    expect(CO_ADDITIONAL_IDENTIFIERS_METADATA.CO_RC?.help).toEqual({
      en_US: 'Colombian civil registration document (Registro Civil).',
      es_419: 'Registro civil colombiano.',
    });
    expect(CO_ADDITIONAL_IDENTIFIERS_METADATA.PASSPORT).toBeUndefined();
  });

  test('merges like {**super(), **CO} so CO wins on a collision', () => {
    const merged = coAdditionalIdentifiersMetadata({
      CO_CC: { label: { en_US: 'base' }, help: { en_US: 'base' }, category: 'TIN', countries: [] },
      BASE_ONLY: { label: {}, help: {}, category: 'EN', countries: [] },
    });
    expect(merged.CO_CC).toEqual(CO_ADDITIONAL_IDENTIFIERS_METADATA.CO_CC);
    expect(merged.BASE_ONLY?.category).toBe('EN');
    expect(coAdditionalIdentifiersMetadata()).toEqual(CO_ADDITIONAL_IDENTIFIERS_METADATA);
  });

  const cases: readonly (readonly [string, CoPreferredIdentifier | null, string | null])[] = [
    ['no identifier', null, null],
    [
      'CO citizenship card',
      { key: 'CO_CC', value: '123', category: 'CN', countries: ['CO'] },
      '13',
    ],
    ['CO foreigner card', { key: 'CO_CE', value: '123', category: 'CN', countries: ['CO'] }, '22'],
    ['CO NIUP', { key: 'CO_NIUP', value: '123', category: 'CN', countries: ['CO'] }, '91'],
    ['CO PEP', { key: 'CO_PEP', value: '123', category: 'CN', countries: ['CO'] }, '47'],
    ['CO PPT', { key: 'CO_PPT', value: '123', category: 'CN', countries: ['CO'] }, '48'],
    ['CO civil registry', { key: 'CO_RC', value: '123', category: 'CN', countries: ['CO'] }, '11'],
    [
      'CO foreigner card TE',
      { key: 'CO_TE', value: '123', category: 'CN', countries: ['CO'] },
      '21',
    ],
    ['CO identity card', { key: 'CO_TI', value: '123', category: 'CN', countries: ['CO'] }, '12'],
    ['passport', { key: 'PASSPORT', value: 'X1', category: 'CN', countries: [] }, '41'],
    ['CO NIT', { key: 'CO_NIT', value: '900123', category: 'TIN', countries: ['CO'] }, '31'],
    ['CO VAT', { key: 'CO_VAT', value: '900123', category: 'VAT', countries: ['CO'] }, '31'],
    ['foreign VAT', { key: 'US_TIN', value: '12-345', category: 'TIN', countries: ['US'] }, '50'],
    ['foreign identification', { key: 'OTHER', value: 'D-1', category: 'CN', countries: [] }, '42'],
    ['no category', { key: 'OTHER', value: 'D-2' }, '42'],
    // A known key wins before the category branches are consulted.
    [
      'known key with odd metadata',
      { key: 'CO_CC', value: '9', category: 'TIN', countries: [] },
      '13',
    ],
  ];

  test('maps the preferred identifier to its DIAN code', () => {
    for (const [label, vals, code] of cases) {
      const result = coDianIdentification(vals);
      if (code === null) {
        expect({ label, result }).toEqual({ label, result: null });
      } else {
        if (vals === null) throw new Error(`${label}: a code without an identifier`);
        expect({ label, result }).toEqual({ label, result: { code, value: vals.value } });
      }
    }
  });

  test('a prototype key is not a DIAN code', () => {
    // CO_DIAN_CODES is a plain object, unlike Odoo's dict: inherited keys must not match.
    expect(coDianIdentification({ key: 'toString', value: 'v', category: 'CN' })).toEqual({
      code: '42',
      value: 'v',
    });
  });

  test('portal whitelist follows the company fiscal country and country', () => {
    const co = { accountFiscalCountryCode: 'CO' };
    expect(coPortalAdditionalIdentifiersWhitelist()).toEqual(new Set());
    expect(coPortalAdditionalIdentifiersWhitelist(new Set(['BASE']), null, null)).toEqual(
      new Set(['BASE']),
    );
    expect(
      coPortalAdditionalIdentifiersWhitelist(
        new Set(),
        { accountFiscalCountryCode: 'US' },
        { code: 'CO' },
      ),
    ).toEqual(new Set());
    expect(coPortalAdditionalIdentifiersWhitelist(new Set(), co, null)).toEqual(
      new Set(['PASSPORT']),
    );
    expect(coPortalAdditionalIdentifiersWhitelist(new Set(), co, { code: 'US' })).toEqual(
      new Set(['PASSPORT']),
    );
    expect(coPortalAdditionalIdentifiersWhitelist(new Set(['BASE']), co, { code: 'CO' })).toEqual(
      new Set(['BASE', 'PASSPORT', 'CO_CC', 'CO_CE']),
    );
  });

  test('the portal whitelist does not mutate its base set', () => {
    const base = new Set(['BASE']);
    const result = coPortalAdditionalIdentifiersWhitelist(
      base,
      { accountFiscalCountryCode: 'CO' },
      { code: 'CO' },
    );
    expect(base).toEqual(new Set(['BASE']));
    expect(result).not.toBe(base);
  });
});
