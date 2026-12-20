import { describe, expect, test } from 'bun:test';

import {
  allAdditionalIdentifiersMetadata,
  CL_ADDITIONAL_IDENTIFIERS_METADATA,
  commercialFields,
  SII_TAXPAYER_TYPES,
  SII_TAXPAYER_TYPE_HELP,
  taxpayerTypeLabel,
} from '@odoo/addon-l10n-cl';

describe('res.partner extensions (l10n_cl/models/res_partner.py, tools/partner_identifiers.py)', () => {
  test('the taxpayer type selection keeps Odoo values and labels', () => {
    expect(SII_TAXPAYER_TYPES).toEqual([
      { value: '1', label: 'VAT Affected (1st Category)' },
      { value: '2', label: 'Fees Receipt Issuer (2nd category)' },
      { value: '3', label: 'End Consumer' },
      { value: '4', label: 'Foreigner' },
    ]);
    expect(taxpayerTypeLabel('3')).toBe('End Consumer');
    expect(taxpayerTypeLabel('9')).toBeUndefined();
    expect(SII_TAXPAYER_TYPE_HELP).toContain('4 - Foreigner');
  });

  test('CL_RUN metadata carries the RUN fields and the RUT validator', () => {
    const run = CL_ADDITIONAL_IDENTIFIERS_METADATA['CL_RUN'];
    expect(run?.label).toBe('RUN');
    expect(run?.help).toBe('Chilean national ID number.');
    expect(run?.placeholder).toBe('12345678-5');
    expect(run?.category).toBe('CN');
    expect(run?.countries).toEqual(['CL']);
    expect(run?.validationFunction('12345678-5')).toBe(true);
    expect(run?.validationFunction('12345678-4')).toBe(false);
  });

  test('_get_all_additional_identifiers_metadata merges over the base entries', () => {
    const base = { CL_RUN: { label: 'old' }, OTHER: { label: 'other' } };
    const merged = allAdditionalIdentifiersMetadata(base);
    expect(merged['CL_RUN']?.label).toBe('RUN');
    expect(merged['OTHER']).toEqual({ label: 'other' });
  });

  test('_commercial_fields appends the taxpayer type', () => {
    expect(commercialFields(['name', 'vat'])).toEqual(['name', 'vat', 'l10n_cl_sii_taxpayer_type']);
  });
});
