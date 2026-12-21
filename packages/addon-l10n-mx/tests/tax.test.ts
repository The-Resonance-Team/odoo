import { describe, expect, test } from 'bun:test';

import {
  MX_DEFAULT_TAX_FACTOR_TYPE,
  MX_SAT_TAX_TYPES,
  MX_TAX_FACTOR_TYPES,
  mxSatTaxType,
} from '@odoo/addon-l10n-mx';

describe('MX tax selections and defaults', () => {
  test('l10n_mx_factor_type keeps the Odoo selection and default', () => {
    expect(MX_TAX_FACTOR_TYPES).toEqual(['Tasa', 'Cuota', 'Exento']);
    expect(MX_DEFAULT_TAX_FACTOR_TYPE).toBe('Tasa');
  });

  test('l10n_mx_tax_type keeps the Odoo selection', () => {
    expect(MX_SAT_TAX_TYPES).toEqual(['isr', 'iva', 'ieps', 'local']);
  });

  test('_compute_l10n_mx_tax_type: IVA only for a Mexican tax country', () => {
    expect(mxSatTaxType('MX')).toBe('iva');
    expect(mxSatTaxType('US')).toBeNull();
    expect(mxSatTaxType(null)).toBeNull();
    expect(mxSatTaxType(undefined)).toBeNull();
  });
});
