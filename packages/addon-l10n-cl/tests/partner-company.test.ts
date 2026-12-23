import { describe, expect, test } from 'bun:test';

import {
  allAdditionalIdentifiersMetadata,
  CL_ADDITIONAL_IDENTIFIERS_METADATA,
  CL_TAXPAYER_TYPES,
  CL_TAXPAYER_TYPE_HELP,
  commercialFields,
  localizationUseDocuments,
  taxpayerType,
} from '@odoo/addon-l10n-cl';

describe('Chile taxpayer types (res_partner.py:11-23)', () => {
  test('the four SII taxpayer types in source order', () => {
    expect(CL_TAXPAYER_TYPES.map((type) => type.value)).toEqual(['1', '2', '3', '4']);
    expect(CL_TAXPAYER_TYPES.map((type) => type.label)).toEqual([
      'VAT Affected (1st Category)',
      'Fees Receipt Issuer (2nd category)',
      'End Consumer',
      'Foreigner',
    ]);
    expect(CL_TAXPAYER_TYPE_HELP.split('\n')).toHaveLength(4);
    expect(taxpayerType('3')?.label).toBe('End Consumer');
    expect(taxpayerType(null)).toBeUndefined();
    expect(taxpayerType('9')).toBeUndefined();
  });
});

describe('additional identifiers (partner_identifiers.py:8-18)', () => {
  test('CL_RUN validates with the RUT algorithm and applies to Chile', () => {
    const run = CL_ADDITIONAL_IDENTIFIERS_METADATA.CL_RUN;
    expect(run.label).toBe('RUN');
    expect(run.placeholder).toBe('12345678-5');
    expect(run.category).toBe('CN');
    expect(run.validation).toBe('rut');
    expect(run.countries).toEqual(['CL']);
  });

  test('the metadata merges over the base mapping with CL_RUN winning', () => {
    const merged = allAdditionalIdentifiersMetadata({
      CL_RUN: 'base value',
      OTHER: { label: 'Other' },
    });
    expect(merged.CL_RUN).toEqual(CL_ADDITIONAL_IDENTIFIERS_METADATA.CL_RUN);
    expect(merged.OTHER).toEqual({ label: 'Other' });
  });
});

describe('commercial fields (res_partner.py:31-32)', () => {
  test('appends the taxpayer type after the base fields', () => {
    expect(commercialFields([])).toEqual(['l10n_cl_sii_taxpayer_type']);
    expect(commercialFields(['name', 'vat'])).toEqual(['name', 'vat', 'l10n_cl_sii_taxpayer_type']);
    // The base list is not mutated.
    const base = ['name'];
    commercialFields(base);
    expect(base).toEqual(['name']);
  });
});

describe('localizationUseDocuments (res_company.py:12-15)', () => {
  test('chart template cl, fiscal country CL or the base result', () => {
    expect(localizationUseDocuments({ chartTemplate: 'cl', fiscalCountryCode: 'CL' })).toBe(true);
    expect(localizationUseDocuments({ chartTemplate: 'cl', fiscalCountryCode: null })).toBe(true);
    expect(localizationUseDocuments({ chartTemplate: null, fiscalCountryCode: 'CL' })).toBe(true);
    expect(localizationUseDocuments({ chartTemplate: 'us', fiscalCountryCode: 'US' })).toBe(false);
    expect(
      localizationUseDocuments({ chartTemplate: 'us', fiscalCountryCode: 'US', baseResult: true }),
    ).toBe(true);
  });
});
