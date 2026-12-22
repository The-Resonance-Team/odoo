import { describe, expect, test } from 'bun:test';

import {
  KE_DEFAULT_CU_PROXY_ADDRESS,
  KE_EXEMPTION_NUMBER_FIELD,
  KE_NEUTRALIZED_CU_PROXY_ADDRESS,
  keCommercialFields,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/res_partner.py:15-16,
// models/res_company.py:10-14 and data/neutralize.sql:1-3.

describe('partner and company values', () => {
  test('_commercial_fields appends the exemption number', () => {
    expect(keCommercialFields(['name', 'vat'])).toEqual(['name', 'vat', KE_EXEMPTION_NUMBER_FIELD]);
    expect(KE_EXEMPTION_NUMBER_FIELD).toBe('l10n_ke_exemption_number');
  });

  test('proxy address default and neutralized value', () => {
    expect(KE_DEFAULT_CU_PROXY_ADDRESS).toBe('http://localhost:8069');
    expect(KE_NEUTRALIZED_CU_PROXY_ADDRESS).toBe('');
  });
});
